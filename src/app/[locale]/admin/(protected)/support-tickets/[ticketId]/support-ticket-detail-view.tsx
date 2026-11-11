"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageHeader } from "@/components/ui/page-header";
import { DataPanel, StatusPill } from "@/components/ui/data-panel";
import { useTimeFormat } from "@/components/ui/display-preferences";
import { cn } from "@/lib/cn";
import { updateTicketStatusAction, createReplyAction, getRecentMessagesAction, listSupportMessageFilesAction, uploadSupportMessageFileAction, getSupportMessageFileUrlAction } from "../actions";
import { replySchema, type ReplyFormValues } from "../validation";
import type { Person, SupportMessage, SupportTicket, TicketStatus } from "@/lib/auth/types";
import type { FileItem } from "@/lib/auth/types";

// Every open ticket thread polls independently — at 100 concurrent viewers
// that's 100 requests per interval, so this errs slower than a "real" chat
// would (8s, not 1-2s), and each tick now asks for only new messages since
// the last one (see getRecentMessagesAction) instead of re-fetching the
// whole thread every time.
const MESSAGE_POLL_INTERVAL_MS = 8000;

const STATUS_TONE: Record<TicketStatus, "attention" | "info" | "normal" | "neutral"> = {
  open: "attention",
  in_progress: "info",
  resolved: "normal",
  closed: "neutral",
};

const TICKET_STATUSES: TicketStatus[] = [ "open", "in_progress", "resolved", "closed" ];

function personName(person: Person | null, fallback: string): string {
  if (!person) return fallback;
  return `${person.firstName} ${person.lastName}`.trim();
}

export function SupportTicketDetailView({
  ticket: initialTicket,
  initialMessages,
  submitter,
  currentPersonId,
  canUpdateStatus,
  canReply,
}: {
  ticket: SupportTicket;
  initialMessages: SupportMessage[];
  submitter: Person | null;
  /** Whoever is looking at this thread right now — their own messages render on the right, the other party's on the left, so a resident and an admin each see themselves on their own side (same convention as any messaging app). */
  currentPersonId?: string;
  canUpdateStatus: boolean;
  canReply: boolean;
}) {
  const t = useTranslations("SupportTicketsPage");
  const format = useFormatter();
  const { clockTime } = useTimeFormat();
  const [ ticket, setTicket ] = useState<SupportTicket>(initialTicket);
  const [ messages, setMessages ] = useState<SupportMessage[]>(initialMessages);
  const [ attachments, setAttachments ] = useState<Record<string, FileItem[]>>({});
  const [ replyError, setReplyError ] = useState<string | undefined>();
  // Bumped only after this user's own reply is sent, to remount (and so
  // clear) the reply field — deliberately NOT tied to messages.length,
  // since polling can also grow that array with the other party's replies
  // while this user is mid-draft, which must not wipe what they're typing.
  const [ replyResetKey, setReplyResetKey ] = useState(0);
  const [ isPending, startTransition ] = useTransition();

  // Watermark for polling: start from the newest message already on screen
  // (or now, if the thread's empty) so the first poll only asks for what's
  // actually new, not the whole thread again. Only ever needs computing
  // once, from the initial props, hence the empty dep array.
  const initialSince = useMemo(() => {
    if (initialMessages.length === 0) return new Date().toISOString();
    return initialMessages.reduce((max, m) => (m.createdAt > max ? m.createdAt : max), initialMessages[ 0 ].createdAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const lastFetchedAtRef = useRef<string>(initialSince);

  // Polls for new messages so a reply from the other party (resident or
  // admin) shows up while this thread is open, without a manual refresh.
  // Backed by GET /support-messages/recent?since= (one cheap indexed query)
  // rather than re-fetching the entire thread every tick — every open
  // thread polls independently, so keeping each tick lightweight matters at
  // scale. Runs on an interval rather than reacting to any state, so
  // there's no synchronous setState in the effect body itself — only
  // inside the async tick, once new data actually arrives. Skips the
  // request while the tab is backgrounded and catches up on refocus.
  useEffect(() => {
    const poll = async () => {
      if (document.visibilityState === "hidden") return;
      const since = lastFetchedAtRef.current;
      const newMessages = await getRecentMessagesAction(ticket.id, since);
      lastFetchedAtRef.current = new Date().toISOString();
      if (newMessages.length === 0) return;

      setMessages((prev) => {
        const existingIds = new Set(prev.map((message) => message.id));
        const toAdd = newMessages.filter((message) => !existingIds.has(message.id));
        return toAdd.length === 0 ? prev : [ ...prev, ...toAdd ];
      });
    };

    const interval = setInterval(poll, MESSAGE_POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") poll();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [ ticket.id ]);

  const handleStatusChange = (status: TicketStatus) => {
    if (status === ticket.status) return;
    startTransition(async () => {
      const result = await updateTicketStatusAction(ticket.id, status);
      if (result.error || !result.ticket) return;
      setTicket(result.ticket);
    });
  };

  const handleReply = (values: ReplyFormValues) => {
    setReplyError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("message", values.message);

      const result = await createReplyAction(ticket.id, formData);
      if (result.error || !result.message) {
        setReplyError(t(`replyForm.errors.${result.error ?? "INTERNAL_ERROR"}`));
        return;
      }

      setMessages((prev) => [ ...prev, result.message! ]);
      setAttachments((prev) => ({ ...prev, [result.message!.id]: [] }));
      setReplyResetKey((key) => key + 1);
    });
  };

  const loadAttachments = (messageId: string) => {
    if (attachments[messageId]) return;
    startTransition(async () => {
      const result = await listSupportMessageFilesAction(messageId);
      setAttachments((prev) => ({ ...prev, [messageId]: result.files ?? [] }));
    });
  };

  const attachToMessage = (messageId: string, file: File) => {
    startTransition(async () => {
      const form = new FormData();
      form.set("file", file);
      const result = await uploadSupportMessageFileAction(messageId, form);
      if (result.file) setAttachments((prev) => ({ ...prev, [messageId]: [ ...(prev[messageId] ?? []), result.file! ] }));
    });
  };

  const openAttachment = (file: FileItem) => {
    const tab = window.open("", "_blank");
    startTransition(async () => {
      const result = await getSupportMessageFileUrlAction(file.id);
      if (!tab || !result.url) { tab?.close(); return; }
      tab.opener = null;
      tab.location.href = result.url;
    });
  };

  const replyFields: DynamicFieldConfig<ReplyFormValues>[] = [
    {
      name: "message",
      label: t("replyForm.messageLabel"),
      placeholder: t("replyForm.messagePlaceholder"),
      type: "text",
      icon: <Icon name="send" size={18} strokeWidth={1.75} />,
    },
  ];

  const sortedMessages = [ ...messages ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return (
    <div>
      <PageHeader
        backHref="/admin/support-tickets"
        backLabel={t("backToTickets")}
        icon={<Icon name="message-square-warning" size={28} strokeWidth={1.75} />}
        title={ticket.subject}
        badge={
          <>
            <StatusPill tone="info">{t(`type.${ticket.ticketType}`)}</StatusPill>
            <StatusPill tone={STATUS_TONE[ ticket.status ]}>{t(`status.${ticket.status}`)}</StatusPill>
          </>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5">
              <Icon name="user" size={14} strokeWidth={1.75} className="text-brand-700" />
              {personName(submitter, t("unknownPerson"))}
            </span>
            <span className="flex items-center gap-1.5">
              <Icon name="calendar" size={14} strokeWidth={1.75} className="text-brand-700" />
              {format.dateTime(new Date(ticket.createdAt), { dateStyle: "medium" })}
            </span>
          </span>
        }
        stats={[
          { icon: <Icon name="messages-square" size={22} strokeWidth={1.75} />, value: messages.length, label: t("stats.messages") },
        ]}
        action={
          canUpdateStatus && (
            <div className="dash-card flex flex-wrap items-center gap-1 rounded-full p-1.5">
              {TICKET_STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => handleStatusChange(status)}
                  disabled={isPending}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm transition-colors disabled:opacity-60",
                    ticket.status === status
                      ? "bg-brand-50 font-semibold text-brand-900 ring-1 ring-brand-200/60"
                      : "font-medium text-text-secondary hover:text-brand-700"
                  )}
                >
                  {t(`status.${status}`)}
                </button>
              ))}
            </div>
          )
        }
      />

      <section className="dash-card mt-8 rounded-[22px] p-5">
        <p className="max-w-3xl text-sm leading-relaxed font-normal text-text-primary">{ticket.description}</p>
      </section>

      <DataPanel>
        <h2 className="font-heading text-lg font-bold text-brand-900">{t("thread")}</h2>

        <div className="mt-5 flex flex-col gap-2.5 rounded-element bg-surface-2/60 p-5">
          {sortedMessages.length === 0 ? (
            <EmptyState variant="inline" icon={<Icon name="inbox" size={22} strokeWidth={1.5} />} title={t("empty.messages")} />
          ) : (
            sortedMessages.map((message, index) => {
              // Relative to whoever's looking — the viewer's own messages
              // render on the right regardless of role, so a resident sees
              // themselves on the right with admin on the left, and an
              // admin sees themselves on the right with that resident on
              // the left. Same convention on both sides, just mirrored,
              // like any messaging app.
              const isMine = message.authorPersonId !== undefined && message.authorPersonId === currentPersonId;
              const isAdministration = message.authorType === "administration";
              const previous = sortedMessages[ index - 1 ];
              const isGrouped = previous !== undefined && previous.authorType === message.authorType;

              return (
                <div
                  key={message.id}
                  className={cn("flex items-end gap-2", isMine ? "flex-row-reverse" : "flex-row", isGrouped ? "mt-0" : "mt-2")}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                      isGrouped
                        ? "invisible"
                        : isMine
                          ? "btn-gradient text-white"
                          : "bg-surface-0 text-brand-700 ring-1 ring-border/60"
                    )}
                  >
                    <Icon name={isAdministration ? "shield-check" : "user"} size={14} strokeWidth={1.75} />
                  </span>
                  <div className={cn("flex max-w-[75%] flex-col", isMine ? "items-end" : "items-start")}>
                    {!isGrouped && (
                      <p className={cn("mb-1 px-1 text-xs font-medium text-text-secondary", isMine && "text-right")}>
                        {isAdministration ? t("administration") : personName(submitter, t("unknownPerson"))}
                      </p>
                    )}
                    <div
                      className={cn(
                        "rounded-2xl px-4 py-2.5 text-sm shadow-[0_1px_2px_rgba(43,43,41,0.06)]",
                        isMine
                          ? "rounded-br-sm bg-brand-700 text-white"
                          : "rounded-bl-sm bg-surface-0 text-text-primary ring-1 ring-border/60"
                      )}
                    >
                      {message.message}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => loadAttachments(message.id)} className="text-xs font-medium text-brand-700 hover:underline">{t("attachments.show")}</button>
                      {isMine && <label className="cursor-pointer text-xs font-medium text-brand-700 hover:underline">{t("attachments.add")}<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" disabled={isPending} onChange={(event) => { const file = event.target.files?.[0]; if (file) attachToMessage(message.id, file); event.target.value = ""; }} /></label>}
                      {attachments[message.id]?.map((file) => <button key={file.id} type="button" onClick={() => openAttachment(file)} className="text-xs text-brand-700 underline">{file.fileName ?? file.mimeType}</button>)}
                    </div>
                    <p className={cn("mt-1 px-1 text-[11px] font-normal text-text-secondary", isMine && "text-right")}>
                      {clockTime(new Date(message.createdAt))}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {canReply && (
          <div className="mt-5">
            <DynamicForm
              key={replyResetKey}
              fields={replyFields}
              schema={replySchema}
              onSubmit={handleReply}
              translateError={(message) => t(`replyForm.validation.${message}`)}
              submitLabel={t("replyForm.submit")}
              submittingLabel={t("replyForm.submitting")}
              pending={isPending}
              formError={replyError}
              className="flex items-end gap-3"
              submitButtonProps={{ className: "mt-0 w-auto shrink-0" }}
            />
          </div>
        )}
      </DataPanel>
    </div>
  );
}
