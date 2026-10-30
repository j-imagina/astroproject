import { can } from "@/lib/auth/access";
import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { SCHEDULES_TOUR_KEY } from "@/lib/tour-keys";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getGuards,
  getGuardAssignments,
  getPerson,
  getPermissions,
  getShiftTemplates,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { SchedulesView, type GuardOption } from "./schedules-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SchedulesPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/schedules",
    noIndex: true,
  });
}

export default async function SchedulesPage({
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

  const t = await getTranslations({ locale, namespace: "SchedulesPage" });
  const [ guards, shiftTemplates, permissions ] = await Promise.all([
    getGuards(activeSpace.condominiumId),
    getShiftTemplates(activeSpace.condominiumId),
    getPermissions(),
  ]);

  const guardOptions: GuardOption[] = await Promise.all(
    guards.map(async (guard) => {
      const person = await getPerson(guard.personId);
      const name = person ? `${person.firstName} ${person.lastName}`.trim() : guard.id;
      return { id: guard.id, name };
    })
  );

  // The assignments endpoint filters by guard, so gather them per guard.
  const assignments = (await Promise.all(guards.map((guard) => getGuardAssignments(guard.id)))).flat();

  // Schedules are managed alongside the guards they're assigned to, so they
  // share the guards module permissions.
  
  const tourCompleted = await getTourCompleted(SCHEDULES_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={SCHEDULES_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="SchedulesPage.tour"
        prefix="schedules"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "list", anchor: "list" },
          { key: "add", anchor: "header", when: can(permissions, "guards", "create") },
          { key: "assign", anchor: "header", when: can(permissions, "guards", "create") },
          { key: "edit", anchor: "list", when: can(permissions, "guards", "update") },
          { key: "delete", anchor: "list", when: can(permissions, "guards", "delete") },
        ]}
      />
      <SchedulesView
        condominiumId={activeSpace.condominiumId}
        initialShiftTemplates={shiftTemplates}
        initialAssignments={assignments}
        guards={guardOptions}
        starterNames={{
          morning: t("defaults.morning"),
          afternoon: t("defaults.afternoon"),
          night: t("defaults.night"),
        }}
        canCreate={can(permissions, "guards", "create")}
        canUpdate={can(permissions, "guards", "update")}
        canDelete={can(permissions, "guards", "delete")}
      />
    </div>
  );
}
