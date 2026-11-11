"use server";

import { isAdminSpace, isUnitScopedSpace } from "@/lib/auth/access";
import {
  createSupportTicket as apiCreateSupportTicket,
  updateSupportTicketStatus as apiUpdateSupportTicketStatus,
  createSupportMessage as apiCreateSupportMessage,
  listSupportMessages as apiListSupportMessages,
  listRecentSupportMessages as apiListRecentSupportMessages,
  getSupportTicket as apiGetSupportTicket,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { getFileUrl, listFiles, uploadFile } from "@/lib/auth/api";
import { getActiveSpace, getCurrentUser } from "@/lib/auth/dal";
import {
  ApiClientError,
  type ApiErrorCode,
  type SupportTicket,
  type SupportMessage,
  type FileItem,
  type MessageAuthorType,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import { createTicketSchema, replySchema } from "./validation";

export type CreateTicketResult = { error?: ApiErrorCode; ticket?: SupportTicket; fields?: string[] };

/**
 * A PQRS is always filed by the caller about their own unit — the author and
 * unit are never taken from the client, only ever derived from the session,
 * so a ticket can't be filed on someone else's behalf from here. Only
 * resident/owner spaces can file one; admin/guard have no unit to attach it
 * to (and staff logging a PQRS on a resident's behalf isn't a flow this
 * form supports yet).
 */
export async function createTicketAction(formData: FormData): Promise<CreateTicketResult> {
  const parsed = createTicketSchema.safeParse({
    ticketType: formData.get("ticketType"),
    subject: formData.get("subject"),
    description: formData.get("description"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  const [ activeSpace, user ] = await Promise.all([ getActiveSpace(), getCurrentUser() ]);
  if (!activeSpace || !user?.person) {
    return { error: "UNAUTHORIZED" };
  }

  if (!isUnitScopedSpace(activeSpace)) {
    return { error: "FORBIDDEN" };
  }

  try {
    const ticket = await apiCreateSupportTicket(session.accessToken, {
      personId: user.person.id,
      unitId: activeSpace.id,
      ...parsed.data,
    });
    return { ticket };
  } catch (err) {
    if (err instanceof ApiClientError) {
      const fields =
        err.code === "VALIDATION_ERROR"
          ? Object.keys((err.details as ValidationErrorDetails | undefined)?.fieldErrors ?? {})
          : undefined;
      return { error: err.code, fields };
    }
    return { error: "INTERNAL_ERROR" };
  }
}

export type UpdateTicketStatusResult = { error?: ApiErrorCode; ticket?: SupportTicket };

export async function updateTicketStatusAction(
  ticketId: string,
  status: SupportTicket[ "status" ]
): Promise<UpdateTicketStatusResult> {
  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const ticket = await apiUpdateSupportTicketStatus(session.accessToken, ticketId, status);
    return { ticket };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}

export type CreateReplyResult = { error?: ApiErrorCode; message?: SupportMessage; fields?: string[] };

function resolveAuthorType(role: string): MessageAuthorType | null {
  if (role === "resident") return "resident";
  if (role === "owner") return "owner";
  if (role === "admin") return "administration";
  return null;
}

/** authorType/authorPersonId come from the session's own role, never the client, so a reply can't be posted as someone else. */
export async function createReplyAction(ticketId: string, formData: FormData): Promise<CreateReplyResult> {
  const parsed = replySchema.safeParse({ message: formData.get("message") });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  const [ activeSpace, user ] = await Promise.all([ getActiveSpace(), getCurrentUser() ]);
  if (!activeSpace) {
    return { error: "UNAUTHORIZED" };
  }

  const authorType = resolveAuthorType(activeSpace.role);
  if (!authorType) {
    return { error: "FORBIDDEN" };
  }

  try {
    const message = await apiCreateSupportMessage(session.accessToken, {
      ticketId,
      authorPersonId: user?.person?.id,
      authorType,
      message: parsed.data.message,
    });
    return { message };
  } catch (err) {
    if (err instanceof ApiClientError) {
      const fields =
        err.code === "VALIDATION_ERROR"
          ? Object.keys((err.details as ValidationErrorDetails | undefined)?.fieldErrors ?? {})
          : undefined;
      return { error: err.code, fields };
    }
    return { error: "INTERNAL_ERROR" };
  }
}

export async function listSupportMessageFilesAction(messageId: string): Promise<{ files?: FileItem[]; error?: ApiErrorCode }> {
  const activeSpace = await getActiveSpace();
  const session = await getSessionCookie();
  if (!activeSpace || !session) return { error: "UNAUTHORIZED" };
  try {
    return { files: await listFiles(session.accessToken, activeSpace.condominiumId, "support_messages", messageId) };
  } catch (err) {
    return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
  }
}

export async function uploadSupportMessageFileAction(messageId: string, formData: FormData): Promise<{ file?: FileItem; error?: ApiErrorCode }> {
  const file = formData.get("file");
  const activeSpace = await getActiveSpace();
  const session = await getSessionCookie();
  if (!activeSpace || !session) return { error: "UNAUTHORIZED" };
  if (!(file instanceof File) || file.size === 0) return { error: "VALIDATION_ERROR" };
  try {
    return { file: await uploadFile(session.accessToken, activeSpace.condominiumId, { entityTable: "support_messages", entityId: messageId, file }) };
  } catch (err) {
    return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
  }
}

export async function getSupportMessageFileUrlAction(fileId: string): Promise<{ url?: string; error?: ApiErrorCode }> {
  const activeSpace = await getActiveSpace();
  const session = await getSessionCookie();
  if (!activeSpace || !session) return { error: "UNAUTHORIZED" };
  try {
    return { url: (await getFileUrl(session.accessToken, activeSpace.condominiumId, fileId)).url };
  } catch (err) {
    return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
  }
}

/** Full thread — only for the initial load. Polling uses getRecentMessagesAction below instead. */
export async function getMessagesAction(ticketId: string): Promise<SupportMessage[]> {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListSupportMessages(session.accessToken, ticketId);
  } catch {
    return [];
  }
}

/**
 * Polled from the ticket detail view so a reply from the other party shows
 * up without a page refresh — asks for messages since the last poll instead
 * of re-fetching (and the browser re-diffing) the entire thread every tick.
 * Backed by the same GET /support-messages/recent?since= endpoint the
 * notification bell uses; filtered down to this one ticket here since that
 * endpoint itself is RLS-scoped rather than ticket-scoped.
 */
export async function getRecentMessagesAction(ticketId: string, since: string): Promise<SupportMessage[]> {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    const recent = await apiListRecentSupportMessages(session.accessToken, since);
    return recent.filter((message) => message.ticketId === ticketId);
  } catch {
    return [];
  }
}

export type MessageNotification = {
  id: string;
  ticketId: string;
  subject: string;
  message: string;
  createdAt: string;
};

/**
 * Polled from the topbar bell so a new reply shows up without a refresh,
 * anywhere in the app — not just while a ticket thread happens to be open.
 *
 * Backed by GET /support-messages/recent?since=, which does the RLS-scoped
 * "what am I allowed to see" filtering in one query server-side — no
 * per-ticket fan-out here. The caller passes the last time it polled (or,
 * on first mount, a lookback window) as `since`; ticket subjects are then
 * fetched only for the handful of tickets that actually have new activity,
 * not every open ticket.
 */
export async function getMessageNotificationsAction(since: string): Promise<MessageNotification[]> {
  const activeSpace = await getActiveSpace();
  const user = await getCurrentUser();
  if (!activeSpace || !user?.person) return [];

  const isAdmin = isAdminSpace(activeSpace);
  const isSelfService = isUnitScopedSpace(activeSpace);
  if (!isAdmin && !isSelfService) return [];

  const session = await getSessionCookie();
  if (!session) return [];

  const personId = user.person.id;

  let recentMessages;
  try {
    recentMessages = await apiListRecentSupportMessages(session.accessToken, since);
  } catch {
    return [];
  }

  const relevant = recentMessages.filter((message) => message.authorPersonId !== personId);
  if (relevant.length === 0) return [];

  const ticketIds = Array.from(new Set(relevant.map((message) => message.ticketId)));
  const tickets = await Promise.all(
    ticketIds.map((ticketId) => apiGetSupportTicket(session.accessToken, ticketId).catch(() => null))
  );
  const subjectByTicketId = new Map(
    tickets.filter((ticket) => ticket !== null).map((ticket) => [ ticket.id, ticket.subject ])
  );

  return relevant
    .map((message) => ({
      id: message.id,
      ticketId: message.ticketId,
      subject: subjectByTicketId.get(message.ticketId) ?? "",
      message: message.message,
      createdAt: message.createdAt,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
