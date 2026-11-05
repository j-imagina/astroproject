import { redirect } from "@/i18n/navigation";
import { isAdminSpace } from "@/lib/auth/access";
import { getActiveSpace, getTowers, getUnitLabels, getUnitsForTower } from "@/lib/auth/dal";
import { LabelsView } from "./labels-view";
import type { Locale } from "@/i18n/routing";

export default async function UnitLabelsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const activeSpace = await getActiveSpace();

  // Labels feed billing and unit targeting, so only the condominium's administrator manages them.
  if (!isAdminSpace(activeSpace)) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const condominiumId = activeSpace.condominiumId;
  const [ labels, towers ] = await Promise.all([getUnitLabels(condominiumId), getTowers(condominiumId)]);
  const unitsByTower = await Promise.all(
    towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
  );
  const units = unitsByTower.flatMap(({ tower, units: towerUnits }) =>
    towerUnits.map((unit) => ({ id: unit.id, label: `${tower.name} · ${unit.number}` }))
  );

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <LabelsView
        condominiumId={condominiumId}
        initialLabels={labels}
        units={units}
      />
    </div>
  );
}
