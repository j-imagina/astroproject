import { redirect } from "@/i18n/navigation";
import { isAdminSpace } from "@/lib/auth/access";
import {
  getActiveSpace,
  getCondominiumContracts,
  getTowers,
  getUnitsForTower,
} from "@/lib/auth/dal";
import { ContractsView, type ContractRow } from "./contracts-view";
import type { Locale } from "@/i18n/routing";

export default async function ContractsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const activeSpace = await getActiveSpace();

  // Contracts hold who owns and lives in each unit, so only the condominium's administrator sees them.
  if (!isAdminSpace(activeSpace)) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const condominiumId = activeSpace.condominiumId;
  const towers = await getTowers(condominiumId);
  const unitsByTower = await Promise.all(
    towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
  );
  const units = unitsByTower.flatMap(({ tower, units: towerUnits }) =>
    towerUnits.map((unit) => ({ id: unit.id, label: `${tower.name} · ${unit.number}` }))
  );

  const rows = await getCondominiumContracts(condominiumId);
  const contracts: ContractRow[] = rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    unitId: row.unitId,
    unitLabel: row.towerName ? `${row.towerName} · ${row.unitNumber}` : row.unitNumber,
    startDate: row.startDate,
    endDate: row.endDate,
    active: row.active,
    personName: row.personName,
  }));

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ContractsView units={units} contracts={contracts} />
    </div>
  );
}
