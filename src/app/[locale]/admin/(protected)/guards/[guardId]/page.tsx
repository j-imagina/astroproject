import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getCurrentUser,
  getGuard,
  getGuardAssignments,
  getGuardClockEvents,
  getCondominiumSettings,
  getPerson,
  getPermissions,
  getShiftTemplates,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { GuardDetailView } from "./guard-detail-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; guardId: string }>;
}): Promise<Metadata> {
  const { locale, guardId } = await params;
  const t = await getTranslations({ locale, namespace: "GuardsPage" });
  const guard = await getGuard(guardId);
  const person = guard ? await getPerson(guard.personId) : null;

  return buildMetadata({
    locale,
    title: person ? `${person.firstName} ${person.lastName}`.trim() : t("title"),
    description: t("description"),
    path: `/admin/guards/${guardId}`,
    noIndex: true,
  });
}

export default async function GuardDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; guardId: string }>;
}) {
  const { locale, guardId } = await params;
  const activeSpace = await getActiveSpace();

  if (!activeSpace) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const guard = await getGuard(guardId);
  if (!guard) {
    redirect({ href: "/admin/guards", locale });
    return null;
  }

  const [ person, shiftTemplates, assignments, clockEvents, permissions, user, settings ] = await Promise.all([
    getPerson(guard.personId),
    getShiftTemplates(activeSpace.condominiumId),
    getGuardAssignments(guardId),
    getGuardClockEvents(guardId),
    getPermissions(),
    getCurrentUser(),
    getCondominiumSettings(activeSpace.condominiumId),
  ]);

  const isOwnRecord = Boolean(user?.person && user.person.id === guard.personId);

  // Clocking is recorded against the assignment covering today, when there is one.
  const today = new Date().toLocaleDateString("en-CA");
  const todayAssignment = assignments.find((a) => a.startsOn <= today && today <= a.endsOn);

  // Schedules and clock events share the guards module permissions.
  const guardPermissions = permissions.modules.guards;

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <GuardDetailView
        guard={guard}
        person={person}
        shiftTemplates={shiftTemplates}
        initialAssignments={assignments}
        initialClockEvents={clockEvents}
        todayAssignmentId={todayAssignment?.id}
        formatClock={settings?.formatClock ?? 12}
        canUpdateGuard={guardPermissions?.update ?? false}
        canCreateAssignment={guardPermissions?.create ?? false}
        canDeleteAssignment={guardPermissions?.delete ?? false}
        isOwnRecord={isOwnRecord}
      />
    </div>
  );
}
