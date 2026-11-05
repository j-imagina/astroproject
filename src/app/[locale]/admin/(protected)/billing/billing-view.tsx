"use client";

import { Fragment, useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  DataPanel,
  RowActionButton,
  StatusPill,
  TableShell,
  TablePagination,
  Th,
  tableCellClass,
  tableHeadRowClass,
} from "@/components/ui/data-panel";
import type { Invoice, InvoiceStatus, InvoiceType, Payment } from "@/lib/auth/types";
import { INVOICE_STATUSES } from "./constants";
import {
  batchInvoiceSchema,
  invoiceSchema,
  paymentSchema,
  PAYMENT_METHODS,
  type BatchInvoiceFormValues,
  type InvoiceFormValues,
  type PaymentFormValues,
} from "./validation";
import {
  batchInvoiceAction,
  createInvoiceAction,
  registerPaymentAction,
  voidInvoiceAction,
  listPaymentsAction,
  type BillingErrorCode,
} from "./actions";

export type UnitOption = { id: string; label: string };

/** Invoices that can still take a payment or be voided. */
const OPEN_STATUSES: InvoiceStatus[] = [ "pending", "overdue", "partial_payment" ];

const STATUS_TONE: Record<InvoiceStatus, "normal" | "attention" | "urgent" | "info" | "neutral"> = {
  pending: "attention",
  overdue: "urgent",
  partial_payment: "info",
  paid: "normal",
  voided: "neutral",
};

export function BillingView({
  invoices,
  total,
  page,
  pageSize,
  units,
  invoiceTypes,
  unitId,
  status,
  canManage,
  towers,
  unitTypes,
  labels,
}: {
  invoices: Invoice[];
  total: number;
  page: number;
  pageSize: number;
  units: UnitOption[];
  invoiceTypes: InvoiceType[];
  unitId?: string;
  status?: InvoiceStatus;
  canManage: boolean;
  towers: { id: string; name: string }[];
  unitTypes: { id: string; name: string }[];
  labels: { id: string; name: string }[];
}) {
  const t = useTranslations("BillingPage");
  const tInvoiceTypes = useTranslations("InvoiceTypeNames");
  /** Seeded types show their translated name, keyed by code; the rest show the name the admin wrote. */
  const invoiceTypeLabel = (type: InvoiceType) =>
    type.code && tInvoiceTypes.has(type.code) ? tInvoiceTypes(type.code) : type.name;
  const format = useFormatter();
  const router = useRouter();
  const [ invoiceOpen, setInvoiceOpen ] = useState(false);
  const [ batchOpen, setBatchOpen ] = useState(false);
  const [ batchNotice, setBatchNotice ] = useState<string | undefined>();
  const [ paying, setPaying ] = useState<Invoice | null>(null);
  const [ formError, setFormError ] = useState<BillingErrorCode | undefined>();
  const [ actionError, setActionError ] = useState<BillingErrorCode | undefined>();
  const [ expanded, setExpanded ] = useState<Record<string, Payment[] | "loading">>({});
  const [ isPending, startTransition ] = useTransition();

  const unitLabel = new Map(units.map((u) => [ u.id, u.label ]));
  const typeName = new Map(invoiceTypes.map((type) => [ type.id, invoiceTypeLabel(type) ]));
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const errorText = (code: BillingErrorCode) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));

  const formatMoney = (value: number) => format.number(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatDate = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { dateStyle: "medium" });
  const formatMonth = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { year: "numeric", month: "long" });

  /** Filters live in the URL, so reloads and page changes keep them. */
  const navigate = (next: { unitId?: string; status?: string; page?: number }) => {
    const query = new URLSearchParams();
    const nextUnit = "unitId" in next ? next.unitId : unitId;
    const nextStatus = "status" in next ? next.status : status;
    const nextPage = next.page ?? 1;
    if (nextUnit) query.set("unitId", nextUnit);
    if (nextStatus) query.set("status", nextStatus);
    if (nextPage > 1) query.set("page", String(nextPage));
    const qs = query.toString();
    router.push(qs ? `/admin/billing?${qs}` : "/admin/billing");
  };

  const handleCreateInvoice = (values: InvoiceFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("unitId", values.unitId);
      formData.set("invoiceTypeId", values.invoiceTypeId);
      formData.set("description", values.description);
      formData.set("billingPeriod", values.billingPeriod);
      formData.set("amount", values.amount);
      formData.set("dueOn", values.dueOn);

      const result = await createInvoiceAction(formData);
      if (result.error || !result.invoice) {
        setFormError(result.error ?? "INTERNAL_ERROR");
        return;
      }
      setInvoiceOpen(false);
      router.refresh();
    });
  };

  /** Preview first, so the admin sees the count before anything is created. */
  const handleBatch = (values: BatchInvoiceFormValues) => {
    setBatchNotice(undefined);
    startTransition(async () => {
      const formData = new FormData();
      for (const [ key, value ] of Object.entries(values)) formData.set(key, value);

      const preview = await batchInvoiceAction(formData, "preview");
      if (preview.error || !preview.summary) {
        setBatchNotice(errorText(preview.error ?? "INTERNAL_ERROR"));
        return;
      }
      const skippedCount = (summary: { skipped: Record<string, number> }) =>
        Object.values(summary.skipped).reduce((sum, count) => sum + count, 0);
      const planned = preview.summary;
      if (!window.confirm(t("batch.confirm", { count: planned.wouldCreate, skipped: skippedCount(planned) }))) return;

      const result = await batchInvoiceAction(formData, "create");
      if (result.error || !result.summary) {
        setBatchNotice(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      setBatchOpen(false);
      setBatchNotice(
        t("batch.done", {
          created: result.summary.created,
          skipped: skippedCount(result.summary),
          failed: result.summary.failed.length,
        })
      );
      router.refresh();
    });
  };

  const handleRegisterPayment = (values: PaymentFormValues) => {
    if (!paying) return;
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("amount", values.amount);
      formData.set("paidAt", values.paidAt);
      formData.set("paymentMethod", values.paymentMethod);
      if (values.reference) formData.set("reference", values.reference);

      const result = await registerPaymentAction(paying.id, formData);
      if (result.error || !result.payment) {
        setFormError(result.error ?? "INTERNAL_ERROR");
        return;
      }
      // Drop the cached payments so an open row shows the new one.
      setExpanded((prev) => {
        const next = { ...prev };
        delete next[paying.id];
        return next;
      });
      setPaying(null);
      router.refresh();
    });
  };

  const handleVoid = (invoice: Invoice) => {
    if (!window.confirm(t("actions.confirmVoid"))) return;
    setActionError(undefined);
    startTransition(async () => {
      const result = await voidInvoiceAction(invoice.id);
      if (result.error) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  };

  const toggleExpanded = (invoice: Invoice) => {
    if (expanded[invoice.id]) {
      setExpanded((prev) => {
        const next = { ...prev };
        delete next[invoice.id];
        return next;
      });
      return;
    }

    setExpanded((prev) => ({ ...prev, [invoice.id]: "loading" }));
    startTransition(async () => {
      const result = await listPaymentsAction(invoice.id);
      setExpanded((prev) => ({ ...prev, [invoice.id]: result.payments ?? [] }));
    });
  };

  // One select for the target: all units, or one tower, unit type or label.
  const batchFields: DynamicFieldConfig<BatchInvoiceFormValues>[] = [
    {
      name: "target",
      label: t("batch.targetLabel"),
      placeholder: t("batch.targetPlaceholder"),
      type: "select",
      icon: <Icon name="building-2" size={18} strokeWidth={1.75} />,
      options: [
        { value: "all", label: t("batch.allUnits") },
        ...towers.map((tower) => ({ value: `tower:${tower.id}`, label: `${t("batch.tower")} · ${tower.name}` })),
        ...unitTypes.map((type) => ({ value: `unitType:${type.id}`, label: `${t("batch.unitType")} · ${type.name}` })),
        ...labels.map((label) => ({ value: `label:${label.id}`, label: `${t("batch.label")} · ${label.name}` })),
      ],
    },
    {
      name: "invoiceTypeId",
      label: t("invoiceForm.typeLabel"),
      placeholder: t("invoiceForm.typePlaceholder"),
      type: "select",
      icon: <Icon name="receipt" size={18} strokeWidth={1.75} />,
      options: invoiceTypes.filter((type) => type.isActive).map((type) => ({ value: type.id, label: invoiceTypeLabel(type) })),
    },
    {
      name: "description",
      label: t("invoiceForm.descriptionLabel"),
      placeholder: t("invoiceForm.descriptionPlaceholder"),
      icon: <Icon name="file-text" size={18} strokeWidth={1.75} />,
    },
    {
      name: "billingPeriod",
      label: t("invoiceForm.periodLabel"),
      placeholder: t("invoiceForm.periodPlaceholder"),
      type: "date",
      icon: <Icon name="calendar" size={18} strokeWidth={1.75} />,
    },
    {
      name: "amount",
      label: t("invoiceForm.amountLabel"),
      placeholder: t("invoiceForm.amountPlaceholder"),
      type: "number",
      icon: <Icon name="banknote" size={18} strokeWidth={1.75} />,
    },
    {
      name: "dueOn",
      label: t("invoiceForm.dueLabel"),
      placeholder: t("invoiceForm.duePlaceholder"),
      type: "date",
      icon: <Icon name="calendar-clock" size={18} strokeWidth={1.75} />,
    },
  ];

  const invoiceFields: DynamicFieldConfig<InvoiceFormValues>[] = [
    {
      name: "unitId",
      label: t("invoiceForm.unitLabel"),
      placeholder: t("invoiceForm.unitPlaceholder"),
      type: "select",
      icon: <Icon name="house" size={18} strokeWidth={1.75} />,
      options: units.map((u) => ({ value: u.id, label: u.label })),
    },
    {
      name: "invoiceTypeId",
      label: t("invoiceForm.typeLabel"),
      placeholder: t("invoiceForm.typePlaceholder"),
      type: "select",
      icon: <Icon name="receipt" size={18} strokeWidth={1.75} />,
      options: invoiceTypes.filter((type) => type.isActive).map((type) => ({ value: type.id, label: invoiceTypeLabel(type) })),
    },
    {
      name: "description",
      label: t("invoiceForm.descriptionLabel"),
      placeholder: t("invoiceForm.descriptionPlaceholder"),
      icon: <Icon name="file-text" size={18} strokeWidth={1.75} />,
    },
    {
      name: "billingPeriod",
      label: t("invoiceForm.periodLabel"),
      placeholder: t("invoiceForm.periodPlaceholder"),
      type: "date",
      icon: <Icon name="calendar" size={18} strokeWidth={1.75} />,
    },
    {
      name: "amount",
      label: t("invoiceForm.amountLabel"),
      placeholder: t("invoiceForm.amountPlaceholder"),
      type: "number",
      icon: <Icon name="banknote" size={18} strokeWidth={1.75} />,
    },
    {
      name: "dueOn",
      label: t("invoiceForm.dueLabel"),
      placeholder: t("invoiceForm.duePlaceholder"),
      type: "date",
      icon: <Icon name="calendar-clock" size={18} strokeWidth={1.75} />,
    },
  ];

  const paymentFields: DynamicFieldConfig<PaymentFormValues>[] = [
    {
      name: "amount",
      label: t("paymentForm.amountLabel"),
      placeholder: t("paymentForm.amountPlaceholder"),
      type: "number",
      icon: <Icon name="banknote" size={18} strokeWidth={1.75} />,
    },
    {
      name: "paidAt",
      label: t("paymentForm.dateLabel"),
      placeholder: t("paymentForm.datePlaceholder"),
      type: "date",
      icon: <Icon name="calendar" size={18} strokeWidth={1.75} />,
    },
    {
      name: "paymentMethod",
      label: t("paymentForm.methodLabel"),
      placeholder: t("paymentForm.methodPlaceholder"),
      type: "select",
      icon: <Icon name="wallet" size={18} strokeWidth={1.75} />,
      options: PAYMENT_METHODS.map((method) => ({ value: method, label: t(`method.${method}`) })),
    },
    {
      name: "reference",
      label: t("paymentForm.referenceLabel"),
      placeholder: t("paymentForm.referencePlaceholder"),
      icon: <Icon name="hash" size={18} strokeWidth={1.75} />,
    },
  ];

  const pendingOnPage = invoices.filter((i) => i.status === "pending" || i.status === "partial_payment");
  const overdueOnPage = invoices.filter((i) => i.status === "overdue");
  const showingEmpty = invoices.length === 0;
  const hasFilters = Boolean(unitId || status);

  return (
    <div>
      <PageHeader
        tourId="billing-header"
        icon={<Icon name="receipt" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { dot: "attention", value: pendingOnPage.length, label: t("stats.pending") },
          { dot: "urgent", value: overdueOnPage.length, label: t("stats.overdue") },
        ]}
        action={
          canManage && (
            <div className="flex flex-wrap gap-2">
              <PageActionButton onClick={() => setInvoiceOpen(true)} disabled={units.length === 0 || invoiceTypes.length === 0}>
                {t("addInvoice")}
              </PageActionButton>
              <PageActionButton onClick={() => setBatchOpen(true)} disabled={invoiceTypes.length === 0}>
                {t("batch.button")}
              </PageActionButton>
            </div>
          )
        }
      />

      {batchNotice && (
        <p className="mb-4 rounded-pill bg-brand-50 px-4 py-2 text-xs font-medium text-brand-700">{batchNotice}</p>
      )}

      {actionError && (
        <p className="mb-4 rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">
          {errorText(actionError)}
        </p>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <SelectField
          variant="filter"
          label={t("filters.unit")}
          value={unitId ?? ""}
          onChange={(value) => navigate({ unitId: value || undefined })}
          options={[ { value: "", label: t("filters.allUnits") }, ...units.map((unit) => ({ value: unit.id, label: unit.label })) ]}
        />
        <SelectField
          variant="filter"
          label={t("filters.status")}
          value={status ?? ""}
          onChange={(value) => navigate({ status: value || undefined })}
          options={[
            { value: "", label: t("filters.allStatuses") },
            ...INVOICE_STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
          ]}
        />
      </div>

      <DataPanel tourId="billing-list">
        {showingEmpty ? (
          <EmptyState
            icon={<Icon name="inbox" size={26} strokeWidth={1.5} />}
            title={hasFilters ? t("empty.filteredTitle") : t("empty.title")}
            description={hasFilters ? t("empty.filteredDescription") : t("empty.description")}
            surface="element"
          />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.unit")}</Th>
                <Th>{t("table.concept")}</Th>
                <Th>{t("table.period")}</Th>
                <Th>{t("table.amount")}</Th>
                <Th>{t("table.dueOn")}</Th>
                <Th>{t("table.status")}</Th>
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => {
                const isOpen = OPEN_STATUSES.includes(invoice.status);
                const payments = expanded[invoice.id];
                return (
                  <Fragment key={invoice.id}>
                    <tr className="border-b border-border/70 bg-surface-0 transition-colors hover:bg-brand-50/40">
                      <td className={tableCellClass}>
                        <span className="font-semibold whitespace-nowrap text-brand-900">
                          {unitLabel.get(invoice.unitId) ?? t("unknownUnit")}
                        </span>
                      </td>
                      <td className={tableCellClass}>
                        <span className="block text-text-primary">{invoice.description}</span>
                        <span className="text-xs text-text-secondary">{typeName.get(invoice.invoiceTypeId) ?? ""}</span>
                      </td>
                      <td className={tableCellClass}>
                        <span className="whitespace-nowrap text-text-primary capitalize">
                          {formatMonth(invoice.billingPeriod)}
                        </span>
                      </td>
                      <td className={tableCellClass}>
                        <span className="font-semibold whitespace-nowrap text-text-primary">{formatMoney(invoice.amount)}</span>
                      </td>
                      <td className={tableCellClass}>
                        <span className="whitespace-nowrap text-text-primary">{formatDate(invoice.dueOn)}</span>
                      </td>
                      <td className={tableCellClass}>
                        <StatusPill tone={STATUS_TONE[invoice.status]}>{t(`status.${invoice.status}`)}</StatusPill>
                      </td>
                      <td className={tableCellClass}>
                        <div className="flex flex-wrap items-center gap-2">
                          <RowActionButton
                            icon={payments ? "chevron-up" : "chevron-down"}
                            onClick={() => toggleExpanded(invoice)}
                            disabled={isPending && payments === "loading"}
                          >
                            {payments ? t("actions.hidePayments") : t("actions.viewPayments")}
                          </RowActionButton>
                          {canManage && isOpen && (
                            <RowActionButton icon="wallet" tone="brand" onClick={() => { setFormError(undefined); setPaying(invoice); }}>
                              {t("actions.registerPayment")}
                            </RowActionButton>
                          )}
                          {canManage && isOpen && (
                            <RowActionButton icon="ban" tone="danger" onClick={() => handleVoid(invoice)} disabled={isPending}>
                              {t("actions.void")}
                            </RowActionButton>
                          )}
                        </div>
                      </td>
                    </tr>
                    {payments && (
                      <tr className="border-b border-border/70 bg-surface-1/60">
                        <td colSpan={7} className="px-5 py-3">
                          {payments === "loading" ? (
                            <span className="text-sm text-text-secondary">{t("actions.loadingPayments")}</span>
                          ) : payments.length === 0 ? (
                            <span className="text-sm text-text-secondary">{t("actions.noPayments")}</span>
                          ) : (
                            <ul className="flex flex-col gap-2">
                              {payments.map((payment) => (
                                <li key={payment.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-primary">
                                  <span className="font-semibold">{formatMoney(payment.amount)}</span>
                                  <span className="text-text-secondary">
                                    {payment.paidAt ? formatDate(payment.paidAt.slice(0, 10)) : ""}
                                  </span>
                                  <span className="text-text-secondary">
                                    {payment.paymentMethod ? t(`method.${payment.paymentMethod}`) : ""}
                                  </span>
                                  {payment.reference && <span className="text-text-secondary">· {payment.reference}</span>}
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </TableShell>
        )}

        {!showingEmpty && (
          <TablePagination
            summary={t("table.showing", { count: invoices.length, total })}
            page={page}
            pageCount={pageCount}
            onPageChange={(next) => navigate({ page: next })}
            previousLabel={t("table.previousPage")}
            nextLabel={t("table.nextPage")}
          />
        )}
      </DataPanel>

      <Modal
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        title={t("batch.title")}
        description={t("batch.description")}
        icon={<Icon name="receipt" size={20} strokeWidth={1.75} />}
      >
        {batchOpen && (
          <DynamicForm
            fields={batchFields}
            schema={batchInvoiceSchema}
            onSubmit={handleBatch}
            translateError={(message) => t(`invoiceForm.validation.${message}`)}
            submitLabel={t("batch.submit")}
            submittingLabel={t("batch.submitting")}
            pending={isPending}
          />
        )}
      </Modal>

      <Modal
        open={invoiceOpen}
        onClose={() => setInvoiceOpen(false)}
        title={t("addInvoice")}
        description={t("invoiceForm.description")}
        icon={<Icon name="receipt" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={invoiceFields}
          schema={invoiceSchema}
          onSubmit={handleCreateInvoice}
          translateError={(message) => t(`invoiceForm.validation.${message}`)}
          submitLabel={t("invoiceForm.submit")}
          submittingLabel={t("invoiceForm.submitting")}
          pending={isPending}
          formError={formError ? errorText(formError) : undefined}
        />
      </Modal>

      <Modal
        open={paying !== null}
        onClose={() => setPaying(null)}
        title={t("actions.registerPayment")}
        description={paying ? `${unitLabel.get(paying.unitId) ?? ""} · ${paying.description}` : undefined}
        icon={<Icon name="wallet" size={20} strokeWidth={1.75} />}
      >
        {paying && (
          <DynamicForm
            key={paying.id}
            fields={paymentFields}
            schema={paymentSchema}
            onSubmit={handleRegisterPayment}
            translateError={(message) => t(`paymentForm.validation.${message}`)}
            submitLabel={t("paymentForm.submit")}
            submittingLabel={t("paymentForm.submitting")}
            pending={isPending}
            formError={formError ? errorText(formError) : undefined}
          />
        )}
      </Modal>
    </div>
  );
}
