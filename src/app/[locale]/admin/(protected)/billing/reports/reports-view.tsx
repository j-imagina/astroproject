"use client";

import { useMemo, useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageHeader } from "@/components/ui/page-header";
import {
  DataPanel,
  RowActionButton,
  StatusPill,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
  tableRowClass,
} from "@/components/ui/data-panel";
import { getContractFileUrlAction } from "../../contracts/actions";
import { approveReportAction, listReceiptsAction, rejectReportAction } from "./actions";
import { rejectReportSchema, type RejectReportFormValues } from "./validation";

export type ReportRow = {
  id: string;
  invoiceLabel: string;
  amount: number;
  reference: string;
  paymentMethod: string | null;
  reportedAt: string;
  status: "pending_review" | "approved" | "auto_approved" | "rejected";
  rejectionReason: string | null;
};

const STATUS_TONE = {
  pending_review: "attention",
  approved: "normal",
  auto_approved: "normal",
  rejected: "urgent",
} as const;

export function ReportsView({ reports }: { reports: ReportRow[] }) {
  const t = useTranslations("PaymentReportsPage");
  const format = useFormatter();
  const [ rows, setRows ] = useState<ReportRow[]>(reports);
  const [ rejecting, setRejecting ] = useState<ReportRow | null>(null);
  const [ rowError, setRowError ] = useState<{ id: string; code: string } | null>(null);
  const [ formError, setFormError ] = useState<string | undefined>();
  const [ isPending, startTransition ] = useTransition();

  /** Known codes get their own message; anything else falls back to the generic one. */
  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));
  const sorted = useMemo(
    () => [ ...rows ].sort((a, b) => Number(b.status === "pending_review") - Number(a.status === "pending_review") || b.reportedAt.localeCompare(a.reportedAt)),
    [ rows ]
  );

  const setStatus = (id: string, status: ReportRow["status"]) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));

  /** Opens the most recent receipt in a new tab. The tab opens first so browsers don't block it after the await. */
  const viewReceipt = (report: ReportRow) => {
    setRowError(null);
    const tab = window.open("", "_blank");
    startTransition(async () => {
      const list = await listReceiptsAction(report.id);
      const latest = list.files?.[list.files.length - 1];
      if (list.error || !latest) {
        tab?.close();
        setRowError({ id: report.id, code: list.error ?? "report_no_receipt" });
        return;
      }
      const link = await getContractFileUrlAction(latest.id);
      if (!link.url || !tab) {
        tab?.close();
        setRowError({ id: report.id, code: link.error ?? "INTERNAL_ERROR" });
        return;
      }
      tab.opener = null;
      tab.location.href = link.url;
    });
  };

  const approve = (report: ReportRow) => {
    setRowError(null);
    startTransition(async () => {
      const result = await approveReportAction(report.id);
      if (result.error) {
        setRowError({ id: report.id, code: result.error });
        return;
      }
      setStatus(report.id, "approved");
    });
  };

  const reject = (values: RejectReportFormValues) => {
    if (!rejecting) return;
    setFormError(undefined);
    startTransition(async () => {
      const result = await rejectReportAction(rejecting.id, values);
      if (result.error) {
        setFormError(errorText(result.error));
        return;
      }
      setStatus(rejecting.id, "rejected");
      setRejecting(null);
    });
  };

  const rejectFields: DynamicFieldConfig<RejectReportFormValues>[] = [
    {
      name: "reason",
      label: t("reject.reasonLabel"),
      placeholder: t("reject.reasonPlaceholder"),
      icon: <Icon name="message-circle-more" size={18} strokeWidth={1.75} />,
    },
    {
      name: "newDueDate",
      label: t("reject.dueDateLabel"),
      placeholder: t("reject.dueDatePlaceholder"),
      type: "date",
      icon: <Icon name="calendar-clock" size={18} strokeWidth={1.75} />,
    },
  ];

  return (
    <div>
      <PageHeader
        icon={<Icon name="receipt" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
      />

      <DataPanel>
        {sorted.length === 0 ? (
          <EmptyState icon={<Icon name="receipt" size={26} strokeWidth={1.5} />} title={t("empty")} surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.invoice")}</Th>
                <Th>{t("table.amount")}</Th>
                <Th>{t("table.reference")}</Th>
                <Th>{t("table.method")}</Th>
                <Th>{t("table.reportedAt")}</Th>
                <Th>{t("table.status")}</Th>
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((report) => {
                const pending = report.status === "pending_review";
                return (
                  <tr key={report.id} className={tableRowClass}>
                    <td className={tableCellClass}>
                      <span className="font-semibold text-brand-900">{report.invoiceLabel}</span>
                    </td>
                    <td className={tableCellClass}>{format.number(report.amount, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className={tableCellClass}>{report.reference}</td>
                    <td className={tableCellClass}>{report.paymentMethod ? t(`methods.${report.paymentMethod}`) : "—"}</td>
                    <td className={tableCellClass}>
                      {format.dateTime(new Date(report.reportedAt), { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill tone={STATUS_TONE[report.status]}>{t(`status.${report.status}`)}</StatusPill>
                      {report.status === "rejected" && report.rejectionReason && (
                        <p className="mt-1 max-w-xs text-xs text-text-secondary">{report.rejectionReason}</p>
                      )}
                    </td>
                    <td className={tableCellClass}>
                      <div className="flex flex-col items-start gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <RowActionButton icon="file-text" tone="brand" onClick={() => viewReceipt(report)} disabled={isPending}>
                            {t("actions.receipt")}
                          </RowActionButton>
                          {pending && (
                            <>
                              <RowActionButton icon="check" tone="brand" onClick={() => approve(report)} disabled={isPending}>
                                {t("actions.approve")}
                              </RowActionButton>
                              <RowActionButton
                                icon="x"
                                tone="brand"
                                onClick={() => {
                                  setFormError(undefined);
                                  setRejecting(report);
                                }}
                                disabled={isPending}
                              >
                                {t("actions.reject")}
                              </RowActionButton>
                            </>
                          )}
                        </div>
                        {rowError?.id === report.id && (
                          <p className="text-xs font-medium text-text-danger">{errorText(rowError.code)}</p>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}
      </DataPanel>

      <Modal
        open={rejecting !== null}
        onClose={() => setRejecting(null)}
        title={t("reject.title")}
        description={t("reject.description")}
        icon={<Icon name="x" size={20} strokeWidth={1.75} />}
      >
        {rejecting && (
          <DynamicForm
            key={rejecting.id}
            fields={rejectFields}
            schema={rejectReportSchema}
            onSubmit={reject}
            translateError={(message) => t(`validation.${message}`)}
            submitLabel={t("reject.submit")}
            submittingLabel={t("reject.submitting")}
            pending={isPending}
            formError={formError}
          />
        )}
      </Modal>
    </div>
  );
}
