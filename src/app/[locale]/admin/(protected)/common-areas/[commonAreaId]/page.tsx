import { can } from "@/lib/auth/access";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getCommonArea,
  getReservationsForCommonArea,
  getPeopleDirectory,
  getPermissions,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { CommonAreaDetailView, type PersonOption } from "./common-area-detail-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; commonAreaId: string }>;
}): Promise<Metadata> {
  const { locale, commonAreaId } = await params;
  const t = await getTranslations({ locale, namespace: "CommonAreasPage" });
  const area = await getCommonArea(commonAreaId);

  return buildMetadata({
    locale,
    title: area ? area.name : t("title"),
    description: t("description"),
    path: `/admin/common-areas/${commonAreaId}`,
    noIndex: true,
  });
}

export default async function CommonAreaDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; commonAreaId: string }>;
}) {
  const { locale, commonAreaId } = await params;
  const activeSpace = await getActiveSpace();

  if (!activeSpace) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const area = await getCommonArea(commonAreaId);
  if (!area) {
    redirect({ href: "/admin/common-areas", locale });
    return null;
  }

  const [ reservations, directory, permissions ] = await Promise.all([
    getReservationsForCommonArea(commonAreaId),
    getPeopleDirectory(activeSpace.condominiumId),
    getPermissions(),
  ]);

  const people: PersonOption[] = Array.from(
    new Map(
      directory.map((entry) => [
        entry.personId,
        { id: entry.personId, name: `${entry.firstName} ${entry.lastName}`.trim() },
      ])
    ).values()
  );

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <CommonAreaDetailView
        area={area}
        initialReservations={reservations}
        people={people}
        canUpdateArea={can(permissions, "common-areas", "update")}
        canCreateReservation={can(permissions, "reservations", "create")}
        canUpdateReservation={can(permissions, "reservations", "update")}
      />
    </div>
  );
}
