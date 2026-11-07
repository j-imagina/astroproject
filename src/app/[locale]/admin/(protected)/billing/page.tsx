import { isAdminSpace } from "@/lib/auth/access";
import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { BILLING_TOUR_KEY } from "@/lib/tour-keys";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getInvoicePage,
  getInvoiceSummary,
  getInvoiceTypes,
  getTowers,
  getUnitsForTower,
} from "@/lib/auth/dal";
import type { InvoiceStatus } from "@/lib/auth/types";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { getUnitLabels, getUnitTypes } from "@/lib/auth/dal";
import { BillingView, type UnitOption } from "./billing-view";
import { INVOICE_STATUSES } from "./constants";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "BillingPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/billing",
    noIndex: true,
  });
}

function asStatus(value: string | undefined): InvoiceStatus | undefined {
  return INVOICE_STATUSES.find((status) => status === value);
}

export default async function BillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    unitId?: string;
    status?: string;
    page?: string;
    q?: string;
    invoiceTypeId?: string;
    dueOnFrom?: string;
    dueOnTo?: string;
    billingPeriodFrom?: string;
    billingPeriodTo?: string;
  }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const activeSpace = await getActiveSpace();

  // Billing is an admin tool: owners and residents see their charges on their unit pages.
  if (!isAdminSpace(activeSpace)) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const page = Math.max(1, Number(query.page) || 1);
  const unitId = query.unitId || undefined;
  const status = asStatus(query.status);

  const [ towers, invoiceTypes ] = await Promise.all([
    getTowers(activeSpace.condominiumId),
    getInvoiceTypes(activeSpace.condominiumId),
  ]);

  const unitsByTower = await Promise.all(
    towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
  );
  const units: UnitOption[] = unitsByTower.flatMap(({ tower, units: towerUnits }) =>
    towerUnits.map((unit) => ({ id: unit.id, label: `${tower.name} · ${unit.number}` }))
  );

  // The API filters by condominium, so only this condominium's invoices come back.
  const filters = {
    q: query.q?.trim() || undefined,
    invoiceTypeId: query.invoiceTypeId || undefined,
    dueOnFrom: query.dueOnFrom || undefined,
    dueOnTo: query.dueOnTo || undefined,
    billingPeriodFrom: query.billingPeriodFrom || undefined,
    billingPeriodTo: query.billingPeriodTo || undefined,
  };
  const [ invoicePage, invoiceSummary ] = await Promise.all([
    getInvoicePage(activeSpace.condominiumId, page, unitId, status, filters),
    getInvoiceSummary(activeSpace.condominiumId, {
      billingPeriodFrom: filters.billingPeriodFrom,
      billingPeriodTo: filters.billingPeriodTo,
    }),
  ]);

  const [ unitTypes, labels ] = await Promise.all([
    getUnitTypes(activeSpace.condominiumId),
    getUnitLabels(activeSpace.condominiumId),
  ]);

  // System labels show their translated name, keyed by code; manual ones show what the admin wrote.
  const tLabels = await getTranslations({ locale, namespace: "UnitLabelNames" });
  const labelName = (label: { code: string | null; name: string }) =>
    label.code && tLabels.has(label.code) ? tLabels(label.code) : label.name;

  const tourCompleted = await getTourCompleted(BILLING_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={BILLING_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="BillingPage.tour"
        prefix="billing"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "list", anchor: "list" },
          { key: "add", anchor: "header", when: true },
        ]}
      />
      <BillingView
        invoices={invoicePage.items}
        total={invoicePage.total}
        page={page}
        pageSize={invoicePage.pageSize}
        units={units}
        invoiceTypes={invoiceTypes}
        unitId={unitId}
        status={status}
        query={filters.q}
        invoiceTypeId={filters.invoiceTypeId}
        dueOnFrom={filters.dueOnFrom}
        dueOnTo={filters.dueOnTo}
        billingPeriodFrom={filters.billingPeriodFrom}
        billingPeriodTo={filters.billingPeriodTo}
        summary={invoiceSummary}
        canManage
        towers={towers.map((tower) => ({ id: tower.id, name: tower.name }))}
        unitTypes={unitTypes.map((type) => ({ id: type.id, name: type.name }))}
        labels={labels.map((label) => ({ id: label.id, name: labelName(label) }))}
      />
    </div>
  );
}
