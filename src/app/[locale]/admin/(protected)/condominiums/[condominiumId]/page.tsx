import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  canAccessPlatform,
  getCondominium,
  getCondominiumSettings,
  getCondominiumSummary,
  getCountries,
  getPeopleDirectory,
  getTowers,
  getUnitsForTower,
  getInvoicesForUnit,
  getPaymentsForInvoice,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { Forbidden } from "@/components/ui/forbidden";
import { CondominiumDetailView, type TowerWithUnits, type InvoiceEntry, type AdminEntry } from "./condominium-detail-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; condominiumId: string }>;
}): Promise<Metadata> {
  const { locale, condominiumId } = await params;
  const t = await getTranslations({ locale, namespace: "CondominiumDetailPage" });
  const condominium = await getCondominium(condominiumId);

  return buildMetadata({
    locale,
    title: condominium ? t("title", { name: condominium.name }) : t("fallbackTitle"),
    description: t("description"),
    path: `/admin/condominiums/${condominiumId}`,
    noIndex: true,
  });
}

export default async function CondominiumDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; condominiumId: string }>;
}) {
  const { locale, condominiumId } = await params;

  if (!(await canAccessPlatform())) {
    return <Forbidden />;
  }

  const condominium = await getCondominium(condominiumId);
  if (!condominium) {
    redirect({ href: "/admin/condominiums", locale });
    return null;
  }

  const [ summary, adminEntries, towers, settings, countries ] = await Promise.all([
    getCondominiumSummary(condominiumId),
    getPeopleDirectory(condominiumId, "admin"),
    getTowers(condominiumId),
    getCondominiumSettings(condominiumId),
    getCountries(),
  ]);
  const countryIsoCode = countries.find((country) => country.id === condominium.countryId)?.isoCode;

  const admins: AdminEntry[] = Array.from(
    new Map(
      adminEntries.map((entry) => [
        entry.personId,
        {
          personId: entry.personId,
          name: `${entry.firstName} ${entry.lastName}`.trim(),
          email: entry.email,
          phone: entry.phone,
        },
      ])
    ).values()
  );

  const towersWithUnits: TowerWithUnits[] = await Promise.all(
    towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
  );

  const invoiceEntries: InvoiceEntry[] = (
    await Promise.all(
      towersWithUnits.flatMap(({ tower, units }) =>
        units.map(async (unit) => {
          const invoices = await getInvoicesForUnit(unit.id);
          const withPayments = await Promise.all(
            invoices.map(async (invoice) => ({
              invoice,
              payments: await getPaymentsForInvoice(invoice.id),
              unitLabel: `${tower.name} · ${unit.number}`,
            }))
          );
          return withPayments;
        })
      )
    )
  ).flat();

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <CondominiumDetailView
        condominium={condominium}
        summary={summary}
        admins={admins}
        towers={towersWithUnits}
        invoices={invoiceEntries}
        settings={settings}
        countryIsoCode={countryIsoCode}
      />
    </div>
  );
}
