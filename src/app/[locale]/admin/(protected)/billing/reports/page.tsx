import { redirect } from "@/i18n/navigation";
import { isAdminSpace } from "@/lib/auth/access";
import { getActiveSpace, getInvoiceById, getPaymentReports, getTower, getUnit } from "@/lib/auth/dal";
import { ReportsView, type ReportRow } from "./reports-view";
import type { Locale } from "@/i18n/routing";

export default async function PaymentReportsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const activeSpace = await getActiveSpace();

  // Reports move money, so only the condominium's administrator reviews them.
  if (!isAdminSpace(activeSpace)) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const reports = await getPaymentReports(activeSpace.condominiumId);
  const invoices = await Promise.all([ ...new Set(reports.map((r) => r.invoiceId)) ].map((id) => getInvoiceById(id)));
  const invoiceById = new Map(invoices.filter((i) => i !== null).map((i) => [ i.id, i ]));

  // Label each report by its unit and the invoice it pays, e.g. "Torre A · 101 · Administración marzo".
  const unitById = new Map<string, string>();
  for (const unitId of new Set([ ...invoiceById.values() ].map((i) => i.unitId))) {
    const unit = await getUnit(unitId);
    const tower = unit ? await getTower(unit.towerId) : null;
    if (unit) unitById.set(unitId, tower ? `${tower.name} · ${unit.number}` : unit.number);
  }

  const rows: ReportRow[] = reports.map((report) => {
    const invoice = invoiceById.get(report.invoiceId);
    const unit = invoice ? unitById.get(invoice.unitId) : undefined;
    return {
      id: report.id,
      invoiceLabel: [ unit, invoice?.description ].filter(Boolean).join(" · ") || "—",
      amount: report.amount,
      reference: report.reference,
      paymentMethod: report.paymentMethod,
      reportedAt: report.reportedAt,
      status: report.status,
      rejectionReason: report.rejectionReason,
    };
  });

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ReportsView reports={rows} />
    </div>
  );
}
