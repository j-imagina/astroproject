import { isUnitScopedSpace, can } from "@/lib/auth/access";
import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { PETS_TOUR_KEY } from "@/lib/tour-keys";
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
import { PetsView, type PersonOption, type TowerWithUnits } from "./pets-view";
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
  const isUnitScoped = isUnitScopedSpace(activeSpace);
  const lockedUnitId = isUnitScoped ? activeSpace.id : undefined;

  // A pet's responsible person is an owner or a resident, never a guard or admin.
  const [ owners, residents, petTypes, pets, permissions ] = await Promise.all([
    getPeopleDirectory(activeSpace.condominiumId, "owner"),
    getPeopleDirectory(activeSpace.condominiumId, "resident"),
    getPetTypes(activeSpace.condominiumId),
    lockedUnitId ? getPetsForUnit(lockedUnitId) : getPetsForCondominium(activeSpace.condominiumId),
    getPermissions(),
  ]);

  
  const relevantDirectory = [ ...owners, ...residents ].filter(
    (entry) => !lockedUnitId || entry.unitId === lockedUnitId
  );

  // One option per person, even when they own or rent several units. The label
  // leads with the name, so people with the same name can still be told apart.
  const peopleById = new Map<string, { name: string; units: string[] }>();
  for (const entry of relevantDirectory) {
    const current = peopleById.get(entry.personId) ?? {
      name: `${entry.firstName} ${entry.lastName}`.trim(),
      units: [],
    };
    if (entry.unitNumber) {
      const unitLabel = entry.towerName ? `${entry.towerName} · ${entry.unitNumber}` : entry.unitNumber;
      if (!current.units.includes(unitLabel)) current.units.push(unitLabel);
    }
    peopleById.set(entry.personId, current);
  }

  const people: PersonOption[] = Array.from(peopleById, ([ id, { name, units } ]) => ({
    id,
    name,
    label: units.length > 0 ? `${name} (${units.join(", ")})` : name,
  })).sort((a, b) => a.name.localeCompare(b.name));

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

  const tourCompleted = await getTourCompleted(PETS_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={PETS_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="PetsPage.tour"
        prefix="pets"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "list", anchor: "list" },
          { key: "search", anchor: "search" },
          { key: "add", anchor: "header", when: can(permissions, "pets", "create") },
          { key: "edit", anchor: "list", when: can(permissions, "pets", "update") },
          { key: "delete", anchor: "list", when: can(permissions, "pets", "delete") },
          { key: "types", when: !lockedUnitId },
        ]}
      />
      <PetsView
        initialPets={pets}
        petTypes={petTypes}
        people={people}
        towers={towersWithUnits}
        lockedUnitId={lockedUnitId}
        lockedUnitLabel={lockedUnitLabel}
        canCreate={can(permissions, "pets", "create")}
        canUpdate={can(permissions, "pets", "update")}
        canDelete={can(permissions, "pets", "delete")}
      />
    </div>
  );
}
