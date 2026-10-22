import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getActiveSpace, getTowers, getUnitsForTower, getUnitOccupancyForTower, getTourCompleted } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { TowersView, type TowerWithStats } from "./towers-view";
import { STRUCTURE_TOUR_KEY } from "@/lib/tour-keys";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "StructurePage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/structure",
    noIndex: true,
  });
}

export default async function StructurePage({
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

  const towers = await getTowers(activeSpace.condominiumId);
  const tourCompleted = await getTourCompleted(STRUCTURE_TOUR_KEY);

  const towersWithStats: TowerWithStats[] = await Promise.all(
    towers.map(async (tower) => {
      const [ units, occupancy ] = await Promise.all([
        getUnitsForTower(tower.id),
        getUnitOccupancyForTower(tower.id),
      ]);
      const occupancyByUnitId = new Map(occupancy.map((row) => [ row.unitId, row ]));
      const occupiedCount = units.filter((unit) => !(occupancyByUnitId.get(unit.id)?.isVacant ?? true)).length;

      return {
        tower,
        unitCount: units.length,
        occupiedCount,
      };
    })
  );

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <TowersView
        condominiumId={activeSpace.condominiumId}
        initialTowers={towersWithStats}
        tourCompleted={tourCompleted}
      />
    </div>
  );
}
