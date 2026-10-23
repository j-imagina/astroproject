import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getPeopleDirectory,
  getPermissions,
  getParkingSpots,
  getVehiclesForCondominium,
  getTowers,
  getUnitsForTower,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { VehiclesView, type TowerWithUnits } from "./vehicles-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "VehiclesPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/vehicles",
    noIndex: true,
  });
}

/**
 * Unlike pets, vehicles are staff-managed — the admin or the gate guard
 * registers a resident's vehicle, not the resident themselves (that's how
 * it works in practice: someone at the front desk checks the car in).
 * So there's no "confined to my own unit" self-service path here — the
 * page always shows the full condominium, and the "Add vehicle" action
 * is simply hidden for anyone whose role doesn't have create permission.
 */
export default async function VehiclesPage({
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

  const [ directory, parkingSpots, vehicles, permissions, towers ] = await Promise.all([
    getPeopleDirectory(activeSpace.condominiumId),
    getParkingSpots(activeSpace.condominiumId),
    getVehiclesForCondominium(activeSpace.condominiumId),
    getPermissions(),
    getTowers(activeSpace.condominiumId),
  ]);

  const people = Array.from(
    new Map(
      directory.map((entry) => [
        entry.personId,
        { id: entry.personId, name: `${entry.firstName} ${entry.lastName}`.trim() },
      ])
    ).values()
  );

  const towersWithUnits: TowerWithUnits[] = await Promise.all(
    towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
  );

  const vehiclePermissions = permissions.modules.vehicles;

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <VehiclesView
        condominiumId={activeSpace.condominiumId}
        initialVehicles={vehicles}
        parkingSpots={parkingSpots}
        people={people}
        towers={towersWithUnits}
        canCreate={vehiclePermissions?.create ?? false}
        canUpdate={vehiclePermissions?.update ?? false}
        canDelete={vehiclePermissions?.delete ?? false}
      />
    </div>
  );
}
