import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getPerson,
  getPeopleDirectory,
  getInvoicesForUnit,
  getPaymentsForInvoice,
  getCommonAreas,
  getReservationsForPerson,
} from "@/lib/auth/dal";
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

  const ownedUnitIds = Array.from(
    new Set(entries.filter((entry) => entry.role === "owner" && entry.unitId).map((entry) => entry.unitId!))
  );

  const invoicesByUnit = await Promise.all(ownedUnitIds.map((unitId) => getInvoicesForUnit(unitId)));

  const invoicesWithPayments: InvoiceWithPayments[] = await Promise.all(
    invoicesByUnit.flat().map(async (invoice) => ({
      invoice,
      payments: await getPaymentsForInvoice(invoice.id),
    }))
  );

  const reservations = await getReservationsForPerson(personId);
  const commonAreasById = new Map(commonAreas.map((area) => [ area.id, area ]));

  const reservationEntries: ReservationEntry[] = reservations.map((reservation) => ({
    reservation,
    commonAreaName: commonAreasById.get(reservation.commonAreaId)?.name,
  }));

  return (
    <div className="flex-1 px-6 py-8 lg:px-10">
      <PersonDetailView
        person={person}
        entries={entries}
        invoices={invoicesWithPayments}
        reservations={reservationEntries}
      />
    </div>
  );
}
