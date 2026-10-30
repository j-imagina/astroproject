import { isAdminSpace, isUnitScopedSpace, can } from "@/lib/auth/access";
import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { RESERVATIONS_TOUR_KEY } from "@/lib/tour-keys";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getCurrentUser,
  getReservationsForPerson,
  getReservationsForCondominium,
  getCommonAreas,
  getPeopleDirectory,
  getPermissions,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { ReservationsView, type ReservationEntry } from "./reservations-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ReservationsPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/reservations",
    noIndex: true,
  });
}

export default async function ReservationsPage({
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

  // Admin manages every reservation in the condominium; a resident/owner
  // only ever books and tracks their own — this isn't just narrower data,
  // it's a different screen (a personal history vs. a condo-wide queue),
  // so the view itself branches on role, not just what it's handed.
  const isAdmin = isAdminSpace(activeSpace);
  const isSelfService = isUnitScopedSpace(activeSpace);

  const user = await getCurrentUser();

  const [ reservations, areas, directory, permissions ] = await Promise.all([
    isAdmin
      ? getReservationsForCondominium(activeSpace.condominiumId)
      : isSelfService && user?.person
        ? getReservationsForPerson(user.person.id)
        : Promise.resolve([]),
    getCommonAreas(activeSpace.condominiumId),
    getPeopleDirectory(activeSpace.condominiumId),
    getPermissions(),
  ]);

  const areaNamesById = new Map(areas.map((area) => [ area.id, area.name ]));
  const personNamesById = new Map(
    directory.map((entry) => [ entry.personId, `${entry.firstName} ${entry.lastName}`.trim() ])
  );

  const entries: ReservationEntry[] = reservations.map((reservation) => ({
    reservation,
    areaId: reservation.commonAreaId,
    areaName: areaNamesById.get(reservation.commonAreaId),
    personName: personNamesById.get(reservation.personId),
  }));

  const people = Array.from(
    new Map(
      directory.map((entry) => [ entry.personId, { id: entry.personId, name: `${entry.firstName} ${entry.lastName}`.trim() } ])
    ).values()
  );

  
  const tourCompleted = await getTourCompleted(RESERVATIONS_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={RESERVATIONS_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="ReservationsPage.tour"
        prefix="reservations"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "list", anchor: "list" },
          { key: "search", anchor: "search" },
          { key: "add", anchor: "header", when: can(permissions, "reservations", "create") },
        ]}
      />
      <ReservationsView
        initialEntries={entries}
        areas={areas.map((area) => ({ id: area.id, name: area.name }))}
        people={people}
        isAdmin={isAdmin}
        canCreate={can(permissions, "reservations", "create")}
      />
    </div>
  );
}
