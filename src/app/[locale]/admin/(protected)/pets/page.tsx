import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getPeopleDirectory,
  getPermissions,
  getPetTypes,
  getPetsForCondominium,
  getPetsForUnit,
  getTower,
  getTowers,
  getUnit,
  getUnitsForTower,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { PetsView, type TowerWithUnits } from "./pets-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PetsPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/pets",
    noIndex: true,
  });
}

export default async function PetsPage({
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

  // Residents/owners are confined to their own unit — the whole
  // condominium's roster isn't theirs to browse, and RLS on `people` only
  // ever returns rows they're actually allowed to see (themselves today;
  // co-occupants once the backend grants same-unit visibility).
  const isUnitScoped = activeSpace.role === "resident" || activeSpace.role === "owner";
  const lockedUnitId = isUnitScoped ? activeSpace.id : undefined;

  const [ directory, petTypes, pets, permissions ] = await Promise.all([
    getPeopleDirectory(activeSpace.condominiumId),
    getPetTypes(activeSpace.condominiumId),
    lockedUnitId ? getPetsForUnit(lockedUnitId) : getPetsForCondominium(activeSpace.condominiumId),
    getPermissions(),
  ]);

  const petPermissions = permissions.modules.pets;

  const relevantDirectory = lockedUnitId
    ? directory.filter((entry) => entry.unitId === lockedUnitId)
    : directory;

  const people = Array.from(
    new Map(
      relevantDirectory.map((entry) => [
        entry.personId,
        { id: entry.personId, name: `${entry.firstName} ${entry.lastName}`.trim() },
      ])
    ).values()
  );

  let towersWithUnits: TowerWithUnits[] = [];
  let lockedUnitLabel: string | undefined;

  if (lockedUnitId) {
    const unit = await getUnit(lockedUnitId);
    if (unit) {
      const tower = await getTower(unit.towerId);
      lockedUnitLabel = tower ? `${tower.name} · ${unit.number}` : unit.number;
    }
  } else {
    const towers = await getTowers(activeSpace.condominiumId);
    towersWithUnits = await Promise.all(
      towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
    );
  }

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <PetsView
        initialPets={pets}
        petTypes={petTypes}
        people={people}
        towers={towersWithUnits}
        lockedUnitId={lockedUnitId}
        lockedUnitLabel={lockedUnitLabel}
        canCreate={petPermissions?.create ?? false}
        canUpdate={petPermissions?.update ?? false}
        canDelete={petPermissions?.delete ?? false}
      />
    </div>
  );
}
