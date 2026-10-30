import { can } from "@/lib/auth/access";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getCurrentUser,
  getSupportTicket,
  getSupportMessages,
  getPerson,
  getPermissions,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { SupportTicketDetailView } from "./support-ticket-detail-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; ticketId: string }>;
}): Promise<Metadata> {
  const { locale, ticketId } = await params;
  const t = await getTranslations({ locale, namespace: "SupportTicketsPage" });
  const ticket = await getSupportTicket(ticketId);

  return buildMetadata({
    locale,
    title: ticket ? ticket.subject : t("title"),
    description: t("description"),
    path: `/admin/support-tickets/${ticketId}`,
    noIndex: true,
  });
}

export default async function SupportTicketDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; ticketId: string }>;
}) {
  const { locale, ticketId } = await params;
  const activeSpace = await getActiveSpace();

  if (!activeSpace) {
    redirect({ href: "/admin", locale });
    return null;
  }

  // RLS scopes GET /support-tickets/:id to the ticket's own author or that
  // condominium's admin — anyone else (including a resident/owner poking at
  // another unit's ticket id) gets a fetch failure, which getSupportTicket
  // turns into null here, and this redirects the same way a truly missing
  // ticket would.
  const ticket = await getSupportTicket(ticketId);
  if (!ticket) {
    redirect({ href: "/admin/support-tickets", locale });
    return null;
  }

  const [ messages, submitter, user, permissions ] = await Promise.all([
    getSupportMessages(ticketId),
    getPerson(ticket.personId),
    getCurrentUser(),
    getPermissions(),
  ]);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <SupportTicketDetailView
        ticket={ticket}
        initialMessages={messages}
        submitter={submitter}
        currentPersonId={user?.person?.id}
        canUpdateStatus={can(permissions, "support-tickets", "update")}
        canReply={can(permissions, "support-messages", "create")}
      />
    </div>
  );
}
