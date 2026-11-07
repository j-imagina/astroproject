import { can } from "@/lib/auth/access";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getTower,
  getUnit,
  getUnitTypes,
  getUnitOccupancyForTower,
  getVehicleCountForUnit,
  getHasParkingSpotForUnit,
  getResidentContractsForUnit,
  getOccupantsForContract,
  getOwnerUnitsForUnit,
  getOwner,
  getPerson,
  getInvoicesForUnit,
  getPaymentsForInvoice,
  getCommonAreas,
  getReservationsForPerson,
  getCondominium,
  getPermissions,
  getUnitLabels,
} from "@/lib/auth/dal";
import { getUnitLabelIds, listDocumentTypes } from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { UnitDetailView, type ResidentEntry, type OwnerEntry, type InvoiceWithPayments, type ReservationEntry } from "./unit-detail-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; towerId: string; unitId: string }>;
}): Promise<Metadata> {
  const { locale, towerId, unitId } = await params;
  const t = await getTranslations({ locale, namespace: "StructurePage" });
  const [ tower, unit ] = await Promise.all([ getTower(towerId), getUnit(unitId) ]);

  return buildMetadata({
    locale,
    title: unit && tower ? t("unitDetail.title", { number: unit.number, tower: tower.name }) : t("title"),
    description: t("unitDetail.description"),
    path: `/admin/structure/${towerId}/${unitId}`,
    noIndex: true,
  });
}

export default async function UnitDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; towerId: string; unitId: string }>;
}) {
  const { locale, towerId, unitId } = await params;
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

  const unit = await getUnit(unitId);
  if (!unit || unit.towerId !== towerId) {
    redirect({ href: `/admin/structure/${towerId}`, locale });
    return null;
  }

  const condominium = await getCondominium(tower.condominiumId);

  const [
    unitTypes,
    occupancy,
    vehicleCount,
    hasParkingSpot,
    residentContracts,
    ownerUnits,
    invoices,
    commonAreas,
    documentTypes,
    permissions,
    allLabels,
  ] = await Promise.all([
    getUnitTypes(tower.condominiumId),
    getUnitOccupancyForTower(towerId),
    getVehicleCountForUnit(unitId),
    getHasParkingSpotForUnit(unitId),
    getResidentContractsForUnit(unitId),
    getOwnerUnitsForUnit(unitId),
    getInvoicesForUnit(unitId),
    getCommonAreas(tower.condominiumId),
    listDocumentTypes(condominium?.countryId),
    getPermissions(),
    getUnitLabels(tower.condominiumId),
  ]);
  const session = await getSessionCookie();
  let assignedLabelIds: string[] = [];
  if (session) {
    try {
      assignedLabelIds = await getUnitLabelIds(session.accessToken, unitId);
    } catch {
      assignedLabelIds = [];
    }
  }
  const labels = allLabels.filter((label) => assignedLabelIds.includes(label.id));

  const unitType = unitTypes.find((type) => type.id === unit.unitTypeId);
  const isVacant = occupancy.find((row) => row.unitId === unitId)?.isVacant ?? true;

  const occupantsByContract = await Promise.all(
    residentContracts.map((contract) => getOccupantsForContract(contract.id))
  );

  const residents: ResidentEntry[] = (
    await Promise.all(
      residentContracts.flatMap((contract, i) =>
        occupantsByContract[ i ].map(async (occupant) => {
          const person = await getPerson(occupant.personId);
          return { contract, occupant, person };
        })
      )
    )
  );

  const realOwnerEntries = await Promise.all(
    ownerUnits.map(async (ownerUnit) => {
      const owner = await getOwner(ownerUnit.ownerId);
      return { ownerUnit, owner };
    })
  );

  const owners: OwnerEntry[] = await Promise.all(
    realOwnerEntries
      .filter(({ owner }) => owner && !owner.isPlaceholder)
      .map(async ({ ownerUnit, owner }) => {
        const person = owner ? await getPerson(owner.personId) : null;
        return { ownerUnit, person };
      })
  );

  const invoicesWithPayments: InvoiceWithPayments[] = await Promise.all(
    invoices.map(async (invoice) => ({
      invoice,
      payments: await getPaymentsForInvoice(invoice.id),
    }))
  );

  const residentPersonIds = residents.map((r) => r.occupant.personId);
  const ownerPersonIds = owners.map((o) => o.person?.id).filter((id): id is string => Boolean(id));
  const uniquePersonIds = Array.from(new Set([ ...residentPersonIds, ...ownerPersonIds ]));

  const reservationsByPerson = await Promise.all(
    uniquePersonIds.map((personId) => getReservationsForPerson(personId))
  );

  const commonAreasById = new Map(commonAreas.map((area) => [ area.id, area ]));

  const reservations: ReservationEntry[] = reservationsByPerson
    .flat()
    .map((reservation) => ({
      reservation,
      commonAreaName: commonAreasById.get(reservation.commonAreaId)?.name,
    }));

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <UnitDetailView
        tower={tower}
        unit={unit}
        unitTypeName={unitType?.name}
        unitTypes={unitTypes}
        isVacant={isVacant}
        vehicleCount={vehicleCount}
        hasParkingSpot={hasParkingSpot}
        residents={residents}
        owners={owners}
        invoices={invoicesWithPayments}
        reservations={reservations}
        documentTypes={documentTypes}
        canUpdate={can(permissions, "units", "update")}
        condominiumId={tower.condominiumId}
        allLabels={allLabels}
        initialLabels={labels}
      />
    </div>
  );
}
