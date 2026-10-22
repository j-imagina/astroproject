import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getVehicle,
  getPerson,
  getParkingSpot,
  getUnit,
  getTower,
  getPeopleDirectory,
  getParkingSpots,
  getPermissions,
  getTowers,
  getUnitsForTower,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { VehicleDetailView, type TowerWithUnits } from "./vehicle-detail-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; vehicleId: string }>;
}): Promise<Metadata> {
  const { locale, vehicleId } = await params;
  const t = await getTranslations({ locale, namespace: "VehiclesPage" });
  const vehicle = await getVehicle(vehicleId);

  return buildMetadata({
    locale,
    title: vehicle ? vehicle.licensePlate : t("title"),
    description: t("description"),
    path: `/admin/vehicles/${vehicleId}`,
    noIndex: true,
  });
}

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; vehicleId: string }>;
}) {
  const { locale, vehicleId } = await params;
  const activeSpace = await getActiveSpace();

  if (!activeSpace) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const vehicle = await getVehicle(vehicleId);
  if (!vehicle) {
    redirect({ href: "/admin/vehicles", locale });
    return null;
  }

  const [ responsiblePerson, parkingSpot, unit, directory, parkingSpots, towers, permissions ] = await Promise.all([
    getPerson(vehicle.responsiblePersonId),
    vehicle.parkingSpotId ? getParkingSpot(vehicle.parkingSpotId) : Promise.resolve(null),
    vehicle.unitId ? getUnit(vehicle.unitId) : Promise.resolve(null),
    getPeopleDirectory(activeSpace.condominiumId),
    getParkingSpots(activeSpace.condominiumId),
    getTowers(activeSpace.condominiumId),
    getPermissions(),
  ]);

  const tower = unit ? await getTower(unit.towerId) : null;
  const unitLabel = unit ? `${tower?.name ?? "—"} · ${unit.number}` : undefined;

  const people = Array.from(
    new Map(
      directory.map((entry) => [
        entry.personId,
        { id: entry.personId, name: `${entry.firstName} ${entry.lastName}`.trim() },
      ])
    ).values()
  );

  const towersWithUnits: TowerWithUnits[] = await Promise.all(
    towers.map(async (t) => ({ tower: t, units: await getUnitsForTower(t.id) }))
  );

  const vehiclePermissions = permissions.modules.vehicles;

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <VehicleDetailView
        vehicle={vehicle}
        responsiblePersonName={`${responsiblePerson?.firstName ?? ""} ${responsiblePerson?.lastName ?? ""}`.trim()}
        responsiblePersonContact={[ responsiblePerson?.phone, responsiblePerson?.email ].filter(Boolean).join(" · ")}
        parkingSpotNumber={parkingSpot?.number}
        unitLabel={unitLabel}
        people={people}
        parkingSpots={parkingSpots}
        towers={towersWithUnits}
        canUpdate={vehiclePermissions?.update ?? false}
        canDelete={vehiclePermissions?.delete ?? false}
      />
    </div>
  );
}
