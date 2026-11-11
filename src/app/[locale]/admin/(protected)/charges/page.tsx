import { redirect } from "@/i18n/navigation";
import { isUnitScopedSpace } from "@/lib/auth/access";
import {
  getActiveSpace,
  getInvoicesForUnit,
  getPaymentInstructions,
  getPaymentMethods,
  getPaymentReports,
} from "@/lib/auth/dal";
import { ChargesView, type ChargeRow } from "./charges-view";
import type { Locale } from "@/i18n/routing";

export default async function ChargesPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const activeSpace = await getActiveSpace();

  // Charges belong to a unit, so only its owner or resident sees them here.
  if (!isUnitScopedSpace(activeSpace)) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const [ invoices, instructions, reports, methods ] = await Promise.all([
    getInvoicesForUnit(activeSpace.id),
    getPaymentInstructions(activeSpace.condominiumId),
    getPaymentReports(activeSpace.condominiumId),
    getPaymentMethods(activeSpace.condominiumId),
  ]);

  // The latest report per invoice, so the resident sees where each payment stands.
  const latestByInvoice = new Map<string, (typeof reports)[number]>();
  for (const report of [ ...reports ].sort((a, b) => a.reportedAt.localeCompare(b.reportedAt))) {
    latestByInvoice.set(report.invoiceId, report);
  }

  const rows: ChargeRow[] = invoices.map((invoice) => {
    const report = latestByInvoice.get(invoice.id);
    return {
      id: invoice.id,
      description: invoice.description,
      billingPeriod: invoice.billingPeriod,
      dueOn: invoice.dueOn,
      amount: invoice.amount,
      status: invoice.status,
      lastReportStatus: report?.status ?? null,
      lastReportRejection: report?.status === "rejected" ? report.rejectionReason : null,
    };
  });

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ChargesView charges={rows} instructions={instructions} methods={methods} />
    </div>
  );
}
