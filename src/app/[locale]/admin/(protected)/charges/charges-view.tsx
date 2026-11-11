"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageHeader } from "@/components/ui/page-header";
import { DataPanel, RowActionButton, StatusPill, TableShell, Th, tableCellClass, tableHeadRowClass, tableRowClass } from "@/components/ui/data-panel";
import type { InvoiceStatus, PaymentInstruction, PaymentMethodOption } from "@/lib/auth/types";
import { attachReceiptAction, checkoutAction, reportPaymentAction } from "./actions";
import { paymentReportSchema, type PaymentReportFormValues } from "./validation";

export type ChargeRow = {
  id: string;
  description: string;
  billingPeriod: string;
  dueOn: string;
  amount: number;
  status: InvoiceStatus;
  lastReportStatus: "pending_review" | "approved" | "auto_approved" | "rejected" | null;
  lastReportRejection: string | null;
};

const PAYABLE: InvoiceStatus[] = [ "pending", "overdue", "partial_payment" ];
const STATUS_TONE = { pending: "attention", paid: "normal", overdue: "urgent", partial_payment: "info", voided: "neutral" } as const;

export function ChargesView({
  charges,
  instructions,
  methods,
}: {
  charges: ChargeRow[];
  instructions: PaymentInstruction[];
  /** Verified online methods. Empty hides the online payment button. */
  methods: PaymentMethodOption[];
}) {
  const t = useTranslations("ChargesPage");
  const format = useFormatter();
  const [ reporting, setReporting ] = useState<ChargeRow | null>(null);
  // Step 1 creates the report; step 2 attaches its receipt.
  const [ reportId, setReportId ] = useState<string | null>(null);
  const [ formError, setFormError ] = useState<string | undefined>();
  const [ receiptError, setReceiptError ] = useState<string | undefined>();
  const [ done, setDone ] = useState(false);
  const [ payingOnline, setPayingOnline ] = useState<ChargeRow | null>(null);
  const [ onlineError, setOnlineError ] = useState<string | undefined>();
  const [ isPending, startTransition ] = useTransition();

  /** Known codes get their own message; anything else falls back to the generic one. */
  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));

  const close = () => {
    setReporting(null);
    setReportId(null);
    setFormError(undefined);
    setReceiptError(undefined);
    setDone(false);
  };

  const submitReport = (charge: ChargeRow, values: PaymentReportFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await reportPaymentAction(charge.id, values);
      if (result.error || !result.reportId) {
        setFormError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      setReportId(result.reportId);
    });
  };

  const attachReceipt = (file: File) => {
    if (!reportId) return;
    setReceiptError(undefined);
    startTransition(async () => {
      const form = new FormData();
      form.set("file", file);
      const result = await attachReceiptAction(reportId, form);
      if (result.error) {
        setReceiptError(errorText(result.error));
        return;
      }
      setDone(true);
    });
  };

  /** Starts the checkout and leaves for the payment page. A fresh key per click; a repeated click returns the same checkout. */
  const payOnline = (charge: ChargeRow, provider: string, method: string) => {
    setOnlineError(undefined);
    startTransition(async () => {
      const result = await checkoutAction(charge.id, provider, method, crypto.randomUUID());
      if (result.error || !result.checkoutUrl) {
        setOnlineError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      window.location.href = result.checkoutUrl;
    });
  };

  const reportFields: DynamicFieldConfig<PaymentReportFormValues>[] = [
    {
      name: "amount",
      label: t("form.amountLabel"),
      placeholder: t("form.amountPlaceholder"),
      type: "number",
      icon: <Icon name="banknote" size={18} strokeWidth={1.75} />,
    },
    {
      name: "reference",
      label: t("form.referenceLabel"),
      placeholder: t("form.referencePlaceholder"),
      icon: <Icon name="file-text" size={18} strokeWidth={1.75} />,
    },
    {
      name: "paymentMethod",
      label: t("form.methodLabel"),
      placeholder: t("form.methodPlaceholder"),
      type: "select",
      icon: <Icon name="wallet" size={18} strokeWidth={1.75} />,
      options: [
        { value: "", label: t("form.methodNone") },
        { value: "bank_transfer", label: t("methods.bank_transfer") },
        { value: "cash", label: t("methods.cash") },
        { value: "card", label: t("methods.card") },
        { value: "pse", label: t("methods.pse") },
      ],
    },
  ];

  return (
    <div>
      <PageHeader icon={<Icon name="receipt" size={28} strokeWidth={1.75} />} title={t("title")} description={t("description")} />

      {instructions.length > 0 && (
        <DataPanel>
          <h2 className="font-heading text-xl font-bold text-brand-900">{t("instructionsTitle")}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {instructions.map((account) => (
              <li key={account.id} className="flex flex-col gap-1 rounded-element border border-border bg-surface-0 p-4">
                <p className="font-semibold text-brand-900">{account.name}</p>
                <p className="text-sm text-text-primary">{account.holderName}</p>
                <p className="text-sm text-text-secondary">{t("accountEnding", { digits: account.maskedAccount })}</p>
                {account.instructions && <p className="text-xs text-text-secondary">{account.instructions}</p>}
              </li>
            ))}
          </ul>
        </DataPanel>
      )}

      <DataPanel>
        {charges.length === 0 ? (
          <EmptyState icon={<Icon name="receipt" size={26} strokeWidth={1.5} />} title={t("empty")} surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.charge")}</Th>
                <Th>{t("table.amount")}</Th>
                <Th>{t("table.due")}</Th>
                <Th>{t("table.status")}</Th>
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {charges.map((charge) => (
                <tr key={charge.id} className={tableRowClass}>
                  <td className={tableCellClass}>
                    <span className="font-semibold text-brand-900">{charge.description}</span>
                    <p className="text-xs text-text-secondary">{charge.billingPeriod}</p>
                  </td>
                  <td className={tableCellClass}>{format.number(charge.amount, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className={tableCellClass}>{format.dateTime(new Date(`${charge.dueOn}T00:00:00`), { dateStyle: "medium" })}</td>
                  <td className={tableCellClass}>
                    <StatusPill tone={STATUS_TONE[charge.status]}>{t(`status.${charge.status}`)}</StatusPill>
                    {charge.lastReportStatus && (
                      <p className="mt-1 text-xs text-text-secondary">{t(`reportStatus.${charge.lastReportStatus}`)}</p>
                    )}
                    {charge.lastReportRejection && (
                      <p className="mt-1 max-w-xs text-xs text-text-danger">{charge.lastReportRejection}</p>
                    )}
                  </td>
                  <td className={tableCellClass}>
                    {PAYABLE.includes(charge.status) && methods.length > 0 && (
                      <RowActionButton
                        icon="wallet"
                        tone="brand"
                        onClick={() => {
                          setOnlineError(undefined);
                          setPayingOnline(charge);
                        }}
                        disabled={isPending}
                      >
                        {t("actions.payOnline")}
                      </RowActionButton>
                    )}
                    {PAYABLE.includes(charge.status) && (
                      <RowActionButton
                        icon="receipt"
                        tone="brand"
                        onClick={() => {
                          close();
                          setReporting(charge);
                        }}
                        disabled={isPending}
                      >
                        {t("actions.report")}
                      </RowActionButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </DataPanel>

      <Modal
        open={payingOnline !== null}
        onClose={() => setPayingOnline(null)}
        title={t("online.title")}
        description={t("online.description")}
        icon={<Icon name="wallet" size={20} strokeWidth={1.75} />}
      >
        {payingOnline && (
          <div className="flex flex-col gap-3">
            {methods.flatMap((option) =>
              option.methods.map((method) => (
                <RowActionButton
                  key={`${option.provider}-${method}`}
                  icon="wallet"
                  tone="brand"
                  onClick={() => payOnline(payingOnline, option.provider, method)}
                  disabled={isPending}
                >
                  {t.has(`onlineMethods.${method}`) ? t(`onlineMethods.${method}`) : method}
                </RowActionButton>
              ))
            )}
            {onlineError && <p className="text-sm font-medium text-text-danger">{onlineError}</p>}
            <p className="text-xs text-text-secondary">{t("online.fallback")}</p>
          </div>
        )}
      </Modal>

      <Modal
        open={reporting !== null}
        onClose={close}
        title={t("report.title")}
        description={reportId ? t("report.receiptDescription") : t("report.description")}
        icon={<Icon name="receipt" size={20} strokeWidth={1.75} />}
      >
        {reporting && !reportId && (
          <DynamicForm
            key={reporting.id}
            fields={reportFields}
            schema={paymentReportSchema}
            onSubmit={(values) => submitReport(reporting, values)}
            translateError={(message) => t(`validation.${message}`)}
            submitLabel={t("report.submit")}
            submittingLabel={t("report.submitting")}
            pending={isPending}
            formError={formError}
            defaultValues={{ amount: String(reporting.amount), reference: "", paymentMethod: "" }}
          />
        )}

        {reporting && reportId && !done && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-text-secondary">{t("report.receiptHint")}</p>
            <label className="flex w-fit cursor-pointer items-center gap-2 rounded-element border border-border px-4 py-2 text-sm font-medium text-brand-700 hover:bg-surface-1">
              <Icon name="file-text" size={16} strokeWidth={1.75} />
              {t("report.attach")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="sr-only"
                disabled={isPending}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) attachReceipt(file);
                  event.target.value = "";
                }}
              />
            </label>
            {receiptError && <p className="text-sm font-medium text-text-danger">{receiptError}</p>}
            <button type="button" onClick={() => setDone(true)} className="self-start text-sm text-text-secondary hover:underline">
              {t("report.later")}
            </button>
          </div>
        )}

        {done && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-text-primary">{t("report.done")}</p>
            <RowActionButton icon="check" tone="brand" onClick={close} disabled={isPending}>
              {t("report.close")}
            </RowActionButton>
          </div>
        )}
      </Modal>
    </div>
  );
}
