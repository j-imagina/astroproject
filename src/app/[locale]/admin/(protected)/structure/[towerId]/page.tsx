import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getTower,
  getUnitsForTower,
  getUnitOccupancyForTower,
  getVehicleCountForUnit,
  getResidentCountForUnit,
  getHasParkingSpotForUnit,
  getUnitTypes,
  getTourCompleted,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { UnitsView, type UnitWithDetails } from "./units-view";
import { UNITS_TOUR_KEY } from "@/lib/tour-keys";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; towerId: string }>;
}): Promise<Metadata> {
  const { locale, towerId } = await params;
  const t = await getTranslations({ locale, namespace: "StructurePage" });
  const tower = await getTower(towerId);

  return buildMetadata({
    locale,
    title: tower ? t("towerLabel", { number: tower.name }) : t("title"),
    description: t("unitsDescription"),
    path: `/admin/structure/${towerId}`,
    noIndex: true,
  });
}

export default async function TowerPage({
  params,
}: {
  params: Promise<{ locale: Locale; towerId: string }>;
}) {
  const { locale, towerId } = await params;
  const activeSpace = await getActiveSpace();

  if (!activeSpace) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const tower = await getTower(towerId);

  if (!tower) {
    redirect({ href: "/admin/structure", locale });
    return null;
  }

  const [ units, occupancy, unitTypes, tourCompleted ] = await Promise.all([
    getUnitsForTower(towerId),
    getUnitOccupancyForTower(towerId),
    getUnitTypes(tower.condominiumId),
    getTourCompleted(UNITS_TOUR_KEY),
  ]);

  const [ vehicleCounts, residentCounts, parkingFlags ] = await Promise.all([
    Promise.all(units.map((unit) => getVehicleCountForUnit(unit.id))),
    Promise.all(units.map((unit) => getResidentCountForUnit(unit.id))),
    Promise.all(units.map((unit) => getHasParkingSpotForUnit(unit.id))),
  ]);

  const occupancyByUnitId = new Map(occupancy.map((row) => [ row.unitId, row ]));

  const unitsWithDetails: UnitWithDetails[] = units.map((unit, index) => ({
    unit,
    isVacant: occupancyByUnitId.get(unit.id)?.isVacant ?? true,
    vehicleCount: vehicleCounts[ index ],
    residentCount: residentCounts[ index ],
    hasParkingSpot: parkingFlags[ index ],
  }));

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <UnitsView tower={tower} units={unitsWithDetails} unitTypes={unitTypes} tourCompleted={tourCompleted} />
    </div>
  );
}
