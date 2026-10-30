import { isAdminSpace, isUnitScopedSpace, can } from "@/lib/auth/access";
import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { SUPPORT_TICKETS_TOUR_KEY } from "@/lib/tour-keys";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getCurrentUser,
  getSupportTicketsForPerson,
  getSupportTicketsForCondominium,
  getSupportMessages,
  getPermissions,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { SupportTicketsView } from "./support-tickets-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SupportTicketsPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/support-tickets",
    noIndex: true,
  });
}

export default async function SupportTicketsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const activeSpace = await getActiveSpace();

  if (!activeSpace) {
    redirect({ href: "/admin", locale });
    return null;
  }

  // Admin sees every PQRS filed in their condominium (their queue to act
  // on); a resident/owner only ever sees their own — RLS already enforces
  // this at the data layer, but scoping the fetch too avoids a pointless
  // condominium-wide fan-out for a role that could never see the rest of it.
  const isAdmin = isAdminSpace(activeSpace);
  const isSelfService = isUnitScopedSpace(activeSpace);

  const user = await getCurrentUser();

  const [ tickets, permissions ] = await Promise.all([
    isAdmin
      ? getSupportTicketsForCondominium(activeSpace.condominiumId)
      : isSelfService && user?.person
        ? getSupportTicketsForPerson(user.person.id)
        : Promise.resolve([]),
    getPermissions(),
  ]);

  
  // Message counts per ticket, shown as a notification-style badge in the
  // list — a lightweight stand-in for "unread" (there's no per-user read
  // tracking yet) that still surfaces which tickets actually have activity.
  const messagesByTicket = await Promise.all(tickets.map((ticket) => getSupportMessages(ticket.id)));
  const messageCounts = Object.fromEntries(
    tickets.map((ticket, index) => [ ticket.id, messagesByTicket[ index ].length ])
  );

  const tourCompleted = await getTourCompleted(SUPPORT_TICKETS_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={SUPPORT_TICKETS_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="SupportTicketsPage.tour"
        prefix="tickets"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "list", anchor: "list" },
          { key: "search", anchor: "search" },
          { key: "add", anchor: "header", when: isSelfService && (can(permissions, "support-tickets", "create")) },
        ]}
      />
      <SupportTicketsView
        initialTickets={tickets}
        messageCounts={messageCounts}
        canCreate={isSelfService && (can(permissions, "support-tickets", "create"))}
        defaultStatusFilter={isAdmin ? "open" : "all"}
      />
    </div>
  );
}
