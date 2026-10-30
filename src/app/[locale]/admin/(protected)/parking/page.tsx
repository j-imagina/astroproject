import { can } from "@/lib/auth/access";
import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { PARKING_TOUR_KEY } from "@/lib/tour-keys";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getPermissions,
  getParkingSpots,
  getTowers,
  getUnitsForTower,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { ParkingView, type TowerWithUnits } from "./parking-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ParkingPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/parking",
    noIndex: true,
  });
}

export default async function ParkingPage({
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

  const [ parkingSpots, permissions, towers ] = await Promise.all([
    getParkingSpots(activeSpace.condominiumId),
    getPermissions(),
    getTowers(activeSpace.condominiumId),
  ]);

  const towersWithUnits: TowerWithUnits[] = await Promise.all(
    towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
  );

  
  const tourCompleted = await getTourCompleted(PARKING_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={PARKING_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="ParkingPage.tour"
        prefix="parking"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "list", anchor: "list" },
          { key: "search", anchor: "search" },
          { key: "add", anchor: "header", when: can(permissions, "parking-spots", "create") },
          { key: "edit", anchor: "list", when: can(permissions, "parking-spots", "update") },
          { key: "delete", anchor: "list", when: can(permissions, "parking-spots", "delete") },
        ]}
      />
      <ParkingView
        initialParkingSpots={parkingSpots}
        towers={towersWithUnits}
        condominiumId={activeSpace.condominiumId}
        canCreate={can(permissions, "parking-spots", "create")}
        canUpdate={can(permissions, "parking-spots", "update")}
        canDelete={can(permissions, "parking-spots", "delete")}
      />
    </div>
  );
}
