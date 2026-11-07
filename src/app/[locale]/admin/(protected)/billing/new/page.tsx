import { redirect } from "@/i18n/navigation";
import { isAdminSpace } from "@/lib/auth/access";
import { getActiveSpace, getInvoiceTypes, getTowers, getUnitsForTower } from "@/lib/auth/dal";
import { NewInvoiceView } from "./new-invoice-view";
import type { Locale } from "@/i18n/routing";

export default async function NewInvoicePage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const activeSpace = await getActiveSpace();

  // Billing is an admin tool, the same as the billing list.
  if (!isAdminSpace(activeSpace)) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const condominiumId = activeSpace.condominiumId;
  const [ towers, invoiceTypes ] = await Promise.all([getTowers(condominiumId), getInvoiceTypes(condominiumId)]);
  const unitsByTower = await Promise.all(
    towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
  );
  const units = unitsByTower.flatMap(({ tower, units: towerUnits }) =>
    towerUnits.map((unit) => ({ id: unit.id, label: `${tower.name} · ${unit.number}` }))
  );

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <NewInvoiceView units={units} invoiceTypes={invoiceTypes} />
    </div>
  );
}
