import { can } from "@/lib/auth/access";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getPerson,
  getPeopleDirectory,
  getPermissions,
  getInvoicesForUnit,
  getPaymentsForInvoice,
  getCommonAreas,
  getReservationsForPerson,
  getPetTypes,
  getPetsForPerson,
  getCondominium,
  getGuards,
} from "@/lib/auth/dal";
import { listDocumentTypes } from "@/lib/auth/api";
import { buildMetadata } from "@/lib/seo/build-metadata";
import {
  PersonDetailView,
  type InvoiceWithPayments,
  type ReservationEntry,
} from "./person-detail-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; personId: string }>;
}): Promise<Metadata> {
  const { locale, personId } = await params;
  const t = await getTranslations({ locale, namespace: "PersonsPage" });
  const person = await getPerson(personId);

  return buildMetadata({
    locale,
    title: person ? t("detail.title", { name: `${person.firstName} ${person.lastName}`.trim() }) : t("title"),
    description: t("detail.description"),
    path: `/admin/persons/${personId}`,
    noIndex: true,
  });
}

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; personId: string }>;
}) {
  const { locale, personId } = await params;
  const activeSpace = await getActiveSpace();

  if (!activeSpace) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const [ person, allEntries, commonAreas ] = await Promise.all([
    getPerson(personId),
    getPeopleDirectory(activeSpace.condominiumId),
    getCommonAreas(activeSpace.condominiumId),
  ]);

  const entries = allEntries.filter((entry) => entry.personId === personId);

  if (!person || entries.length === 0) {
    console.error("PersonDetailPage redirect debug:", {
      personId,
      personFound: Boolean(person),
      allEntriesCount: allEntries.length,
      samplePersonIds: allEntries.slice(0, 3).map((e) => e.personId),
      matchingEntries: entries.length,
    });
    redirect({ href: "/admin/persons", locale });
    return null;
  }

  // Guards are condominium staff, not residents — they don't own units, pay
  // invoices, reserve common areas, or register pets, so that data is
  // skipped entirely and a link to their Guards-section record is shown
  // instead (see guards/[guardId]/guard-detail-view.tsx).
  const isGuard = entries.some((entry) => entry.role === "guard");

  const ownedUnitIds = Array.from(
    new Set(entries.filter((entry) => entry.role === "owner" && entry.unitId).map((entry) => entry.unitId!))
  );

  const [ invoicesByUnit, reservations, petTypes, pets, permissions, condominium, guards ] = await Promise.all([
    isGuard ? Promise.resolve([]) : Promise.all(ownedUnitIds.map((unitId) => getInvoicesForUnit(unitId))),
    isGuard ? Promise.resolve([]) : getReservationsForPerson(personId),
    isGuard ? Promise.resolve([]) : getPetTypes(activeSpace.condominiumId),
    isGuard ? Promise.resolve([]) : getPetsForPerson(personId),
    getPermissions(),
    getCondominium(activeSpace.condominiumId),
    isGuard ? getGuards(activeSpace.condominiumId) : Promise.resolve([]),
  ]);

  const invoicesWithPayments: InvoiceWithPayments[] = await Promise.all(
    invoicesByUnit.flat().map(async (invoice) => ({
      invoice,
      payments: await getPaymentsForInvoice(invoice.id),
    }))
  );

  const commonAreasById = new Map(commonAreas.map((area) => [ area.id, area ]));

  const reservationEntries: ReservationEntry[] = reservations.map((reservation) => ({
    reservation,
    commonAreaName: commonAreasById.get(reservation.commonAreaId)?.name,
  }));

  const documentTypes = await listDocumentTypes(condominium?.countryId);
  const guardId = guards.find((guard) => guard.personId === personId)?.id;

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <PersonDetailView
        person={person}
        entries={entries}
        invoices={invoicesWithPayments}
        reservations={reservationEntries}
        pets={pets}
        petTypes={petTypes}
        canCreatePets={can(permissions, "pets", "create")}
        canDeletePets={can(permissions, "pets", "delete")}
        documentTypes={documentTypes}
        canUpdatePerson={can(permissions, "people", "update")}
        isGuard={isGuard}
        guardId={guardId}
      />
    </div>
  );
}
