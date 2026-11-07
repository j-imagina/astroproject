import { redirect } from "@/i18n/navigation";
import { isAdminSpace } from "@/lib/auth/access";
import {
  getActiveSpace,
  getOwnerUnitsForUnit,
  getResidentContractsForUnit,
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

  const towers = await getTowers(activeSpace.condominiumId);
  const unitsByTower = await Promise.all(
    towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
  );
  const units = unitsByTower.flatMap(({ tower, units: towerUnits }) =>
    towerUnits.map((unit) => ({ id: unit.id, label: `${tower.name} · ${unit.number}` }))
  );

  const today = new Date().toISOString().slice(0, 10);
  const contracts: ContractRow[] = [];
  for (const unit of units) {
    const [ ownerUnits, residentContracts ] = await Promise.all([
      getOwnerUnitsForUnit(unit.id),
      getResidentContractsForUnit(unit.id),
    ]);
    for (const link of ownerUnits) {
      contracts.push({
        id: link.id,
        kind: "owner",
        unitId: unit.id,
        unitLabel: unit.label,
        startDate: link.acquiredOn ?? "",
        endDate: link.soldOn ?? null,
        active: !link.soldOn,
      });
    }
    for (const lease of residentContracts) {
      contracts.push({
        id: lease.id,
        kind: "resident",
        unitId: unit.id,
        unitLabel: unit.label,
        startDate: lease.startDate,
        endDate: lease.actualEndDate ?? lease.endDate ?? null,
        active: !lease.actualEndDate && (!lease.endDate || lease.endDate >= today),
        autoRenew: lease.autoRenew,
        renewalTermMonths: lease.renewalTermMonths ?? null,
        lastRenewedAt: lease.lastRenewedAt ?? null,
      });
    }
  }

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ContractsView units={units} contracts={contracts} />
    </div>
  );
}
