import { redirect } from "@/i18n/navigation";
import { listFiles } from "@/lib/auth/api";
import { isAdminSpace } from "@/lib/auth/access";
import {
  getActiveSpace,
  getOccupantsForContract,
  getOwner,
  getOwnerContractById,
  getPeopleDirectory,
  getResidentContractById,
  getTower,
  getUnit,
} from "@/lib/auth/dal";
import { getSessionCookie } from "@/lib/auth/session";
import type { ContractRow } from "../contracts-view";
import { ContractDetailView } from "./contract-detail-view";
import type { Locale } from "@/i18n/routing";

export default async function ContractDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale; contractId: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { locale, contractId } = await params;
  const { kind } = await searchParams;
  const activeSpace = await getActiveSpace();

  // Contracts hold who owns and lives in each unit, so only the condominium's administrator sees them.
  if (!isAdminSpace(activeSpace)) {
    redirect({ href: "/admin", locale });
    return null;
  }
  if (kind !== "owner" && kind !== "resident") {
    redirect({ href: "/admin/contracts", locale });
    return null;
  }

  const today = new Date().toISOString().slice(0, 10);
  const condominiumId = activeSpace.condominiumId;
  const directory = await getPeopleDirectory(condominiumId);
  const names = new Map(directory.map((entry) => [ entry.personId, `${entry.firstName} ${entry.lastName}`.trim() ]));
  let responsibleName: string | null = null;

  let contract: ContractRow | null = null;
  let occupants: { name: string; isPrimary: boolean; isMinor: boolean }[] = [];
  if (kind === "owner") {
    const link = await getOwnerContractById(contractId);
    if (link) {
      const owner = await getOwner(link.ownerId);
      responsibleName = owner ? (names.get(owner.personId) ?? null) : null;
      contract = {
        id: link.id,
        kind,
        unitId: link.unitId,
        unitLabel: "",
        startDate: link.acquiredOn ?? "",
        endDate: link.soldOn ?? null,
        active: !link.soldOn,
      };
    }
  } else {
    const lease = await getResidentContractById(contractId);
    if (lease) {
      contract = {
        id: lease.id,
        kind,
        unitId: lease.unitId,
        unitLabel: "",
        startDate: lease.startDate,
        endDate: lease.actualEndDate ?? lease.endDate ?? null,
        active: !lease.actualEndDate && (!lease.endDate || lease.endDate >= today),
        autoRenew: lease.autoRenew,
        renewalTermMonths: lease.renewalTermMonths ?? null,
        lastRenewedAt: lease.lastRenewedAt ?? null,
      };
      const rows = await getOccupantsForContract(contractId);
      occupants = rows.map((row) => ({
        name: names.get(row.personId) ?? "—",
        isPrimary: row.isPrimary,
        isMinor: row.isMinor,
      }));
      responsibleName = occupants.find((o) => o.isPrimary)?.name ?? null;
    }
  }
  if (!contract) {
    redirect({ href: "/admin/contracts", locale });
    return null;
  }

  const unit = await getUnit(contract.unitId);
  const tower = unit ? await getTower(unit.towerId) : null;
  contract.unitLabel = unit ? (tower ? `${tower.name} · ${unit.number}` : unit.number) : "—";

  // File name format from the API team: name-start-date-end-date-tower-unit, e.g. juan-perez-01-diciembre-2026-30-noviembre-2027-1b-202.
  const slug = (text: string) =>
    text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const MONTHS = [ "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre" ];
  const datePart = (iso: string) => {
    const [ year, month, day ] = iso.split("-");
    return `${day}-${MONTHS[Number(month) - 1]}-${year}`;
  };
  const documentPrefix = [
    responsibleName ? slug(responsibleName) : null,
    contract.startDate ? datePart(contract.startDate) : null,
    contract.endDate ? datePart(contract.endDate) : null,
    slug(tower?.name ?? ""),
    slug(unit?.number ?? ""),
  ].filter(Boolean).join("-");

  const session = await getSessionCookie();
  const files = session
    ? await listFiles(session.accessToken, condominiumId, kind === "owner" ? "owner_contracts" : "resident_contracts", contractId).catch(() => [])
    : [];

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ContractDetailView contract={contract} occupants={occupants} initialFiles={files} documentPrefix={documentPrefix} />
    </div>
  );
}
