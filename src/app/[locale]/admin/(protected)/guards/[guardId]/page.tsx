import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getActiveSpace, getCurrentUser, getGuard, getPerson, getGuardShifts, getPermissions } from "@/lib/auth/dal";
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

  const [ person, shifts, permissions, user ] = await Promise.all([
    getPerson(guard.personId),
    getGuardShifts(guardId),
    getPermissions(),
    getCurrentUser(),
  ]);

  const isOwnRecord = Boolean(user?.person && user.person.id === guard.personId);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <GuardDetailView
        guard={guard}
        person={person}
        initialShifts={shifts}
        canUpdateGuard={permissions.modules.guards?.update ?? false}
        canCreateShift={permissions.modules[ "guard-shifts" ]?.create ?? false}
        canUpdateShift={permissions.modules[ "guard-shifts" ]?.update ?? false}
        canDeleteShift={permissions.modules[ "guard-shifts" ]?.delete ?? false}
        isOwnRecord={isOwnRecord}
      />
    </div>
  );
}
