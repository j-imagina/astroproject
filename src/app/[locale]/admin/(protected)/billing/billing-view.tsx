"use client";

import { Fragment, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations, useFormatter } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { IconName } from "lucide-react/dynamic";
import { AreaChart, MiniBars, type ChartTone } from "../dashboard-charts";
import { Icon } from "@/components/ui/icon";
import { SelectField } from "@/components/ui/select-field";
import { DateRangeField } from "@/components/ui/date-range-field";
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
  SearchInput,
  Th,
  tableCellClass,
  tableHeadRowClass,
} from "@/components/ui/data-panel";
import type { Invoice, InvoiceStatus, InvoiceSummary, InvoiceType, Payment } from "@/lib/auth/types";
import { INVOICE_STATUSES } from "./constants";
import {
  batchInvoiceSchema,
  paymentSchema,
  PAYMENT_METHODS,
  type BatchInvoiceFormValues,
  type PaymentFormValues,
} from "./validation";
import {
  batchInvoiceAction,
  registerPaymentAction,
  voidInvoiceAction,
  listPaymentsAction,
  listPaymentFilesAction,
  uploadPaymentFileAction,
  getBillingFileUrlAction,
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

function SummaryCard({
  icon,
  label,
  value,
  detail,
  tone = "brand",
  fill = 0.8,
}: {
  icon: IconName;
  label: string;
  value: string;
  detail: string;
  tone?: ChartTone;
  fill?: number;
}) {
  const palette = tone === "brand" ? "bg-brand-50 text-brand-700" : "bg-secondary-50 text-secondary-700";

  return (
    <motion.article initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }} className="dash-card flex items-start gap-4 rounded-[22px] p-5 transition-shadow duration-200 hover:shadow-elevated">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${palette}`}><Icon name={icon} size={22} strokeWidth={1.75} /></span>
      <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium text-brand-900">{label}</p><div className="mt-1 flex items-end justify-between gap-2"><div className="min-w-0"><p className="truncate font-heading text-[28px] leading-none font-bold text-brand-900">{value}</p><p className="mt-2 truncate text-xs text-text-secondary">{detail}</p></div><MiniBars tone={tone} fill={fill} /></div></div>
    </motion.article>
  );
}

export function BillingView({
  invoices,
  total,
  page,
  pageSize,
  units,
  invoiceTypes,
  unitId,
  status,
  query,
  invoiceTypeId,
  dueOnFrom,
  dueOnTo,
  billingPeriodFrom,
  billingPeriodTo,
  summary,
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
  query?: string;
  invoiceTypeId?: string;
  dueOnFrom?: string;
  dueOnTo?: string;
  billingPeriodFrom?: string;
  billingPeriodTo?: string;
  summary: InvoiceSummary;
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
  const [ batchOpen, setBatchOpen ] = useState(false);
  const [ batchNotice, setBatchNotice ] = useState<string | undefined>();
  const [ paying, setPaying ] = useState<Invoice | null>(null);
  const [ formError, setFormError ] = useState<BillingErrorCode | undefined>();
  const [ actionError, setActionError ] = useState<BillingErrorCode | undefined>();
  const [ expanded, setExpanded ] = useState<Record<string, Payment[] | "loading">>({});
  const [ paymentFiles, setPaymentFiles ] = useState<Record<string, { loading?: boolean; files: import("@/lib/auth/types").FileItem[]; error?: string }>>({});
  const [ isPending, startTransition ] = useTransition();
  const [ moreFiltersOpen, setMoreFiltersOpen ] = useState(false);
  const [ searchState, setSearchState ] = useState({ query: query ?? "", value: query ?? "" });
  if (searchState.query !== (query ?? "")) setSearchState({ query: query ?? "", value: query ?? "" });
  const search = searchState.value;
  const setSearch = (value: string) => setSearchState({ query: query ?? "", value });

  const unitLabel = new Map(units.map((u) => [ u.id, u.label ]));
  const typeName = new Map(invoiceTypes.map((type) => [ type.id, invoiceTypeLabel(type) ]));
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const errorText = (code: BillingErrorCode) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));

  const formatMoney = (value: number) => format.number(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatCurrency = (value: number) => format.number(value, { style: "currency", currency: "COP", maximumFractionDigits: 0 });
  const formatDate = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { dateStyle: "medium" });
  const formatMonth = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { year: "numeric", month: "long" });

  /** Filters live in the URL, so reloads and page changes keep them. */
  const navigate = (next: {
    unitId?: string;
    status?: string;
    page?: number;
    q?: string;
    invoiceTypeId?: string;
    dueOnFrom?: string;
    dueOnTo?: string;
    billingPeriodFrom?: string;
    billingPeriodTo?: string;
  }) => {
    const query = new URLSearchParams();
    const nextUnit = "unitId" in next ? next.unitId : unitId;
    const nextStatus = "status" in next ? next.status : status;
    const nextQuery = "q" in next ? next.q : search;
    const nextType = "invoiceTypeId" in next ? next.invoiceTypeId : invoiceTypeId;
    const nextDueFrom = "dueOnFrom" in next ? next.dueOnFrom : dueOnFrom;
    const nextDueTo = "dueOnTo" in next ? next.dueOnTo : dueOnTo;
    const nextPeriodFrom = "billingPeriodFrom" in next ? next.billingPeriodFrom : billingPeriodFrom;
    const nextPeriodTo = "billingPeriodTo" in next ? next.billingPeriodTo : billingPeriodTo;
    const nextPage = next.page ?? 1;
    if (nextUnit) query.set("unitId", nextUnit);
    if (nextStatus) query.set("status", nextStatus);
    if (nextQuery?.trim()) query.set("q", nextQuery.trim());
    if (nextType) query.set("invoiceTypeId", nextType);
    if (nextDueFrom) query.set("dueOnFrom", nextDueFrom);
    if (nextDueTo) query.set("dueOnTo", nextDueTo);
    if (nextPeriodFrom) query.set("billingPeriodFrom", nextPeriodFrom);
    if (nextPeriodTo) query.set("billingPeriodTo", nextPeriodTo);
    if (nextPage > 1) query.set("page", String(nextPage));
    const qs = query.toString();
    router.push(qs ? `/admin/billing?${qs}` : "/admin/billing");
  };

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigate({ q: search });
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

  const loadPaymentFiles = (paymentId: string) => {
    if (paymentFiles[paymentId]) return;
    setPaymentFiles((prev) => ({ ...prev, [paymentId]: { files: [], loading: true } }));
    startTransition(async () => {
      const result = await listPaymentFilesAction(paymentId);
      setPaymentFiles((prev) => ({ ...prev, [paymentId]: { files: result.files ?? [], error: result.error } }));
    });
  };

  const attachPaymentFile = (paymentId: string, file: File) => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("file", file);
      const result = await uploadPaymentFileAction(paymentId, formData);
      if (!result.file) {
        setPaymentFiles((prev) => ({ ...prev, [paymentId]: { ...prev[paymentId], files: prev[paymentId]?.files ?? [], error: result.error } }));
        return;
      }
      setPaymentFiles((prev) => ({ ...prev, [paymentId]: { files: [ ...(prev[paymentId]?.files ?? []), result.file! ] } }));
    });
  };

  const openBillingFile = (fileId: string) => {
    const tab = window.open("", "_blank");
    startTransition(async () => {
      const result = await getBillingFileUrlAction(fileId);
      if (!result.url || !tab) { tab?.close(); setActionError(result.error ?? "INTERNAL_ERROR"); return; }
      tab.opener = null;
      tab.location.href = result.url;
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

  const pendingCount = summary.byStatus.filter((row) => row.status === "pending" || row.status === "partial_payment").reduce((sum, row) => sum + row.count, 0);
  const overdueCount = summary.byStatus.find((row) => row.status === "overdue")?.count ?? 0;
  const pendingAmount = summary.byStatus.filter((row) => row.status === "pending" || row.status === "partial_payment").reduce((sum, row) => sum + row.amount, 0);
  const overdueAmount = summary.byStatus.find((row) => row.status === "overdue")?.amount ?? 0;
  const outstandingTotal = Math.max(0, summary.totals.invoiced - summary.totals.collected);
  const collectedRatio = summary.totals.invoiced ? summary.totals.collected / summary.totals.invoiced : 0;
  const overdueRatio = summary.totals.count ? overdueCount / summary.totals.count : 0;
  const pendingRatio = summary.totals.count ? pendingCount / summary.totals.count : 0;
  const collectedPercent = Math.round(collectedRatio * 100);
  const showingEmpty = invoices.length === 0;
  const hasFilters = Boolean(unitId || status || query || invoiceTypeId || dueOnFrom || dueOnTo || billingPeriodFrom || billingPeriodTo);

  return (
    <div>
      <PageHeader
        tourId="billing-header"
        icon={<Icon name="receipt" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        action={
          canManage && (
            <div className="flex flex-wrap gap-2">
              <PageActionButton className="h-12 px-5" onClick={() => router.push("/admin/billing/new")} disabled={units.length === 0 || invoiceTypes.length === 0}>
                {t("addInvoice")}
              </PageActionButton>
              <PageActionButton className="h-12 px-5" onClick={() => setBatchOpen(true)} disabled={invoiceTypes.length === 0}>
                {t("batch.button")}
              </PageActionButton>
            </div>
          )
        }
      />

      <section aria-label={t("analytics.title")} className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard icon="database" label={t("analytics.invoiced")} value={formatCurrency(summary.totals.invoiced)} detail={t("analytics.invoiceCount", { count: summary.totals.count })} />
        <SummaryCard icon="wallet" label={t("analytics.collected")} value={formatCurrency(summary.totals.collected)} detail={t("analytics.collectedHint")} fill={collectedRatio} />
        <SummaryCard icon="triangle-alert" label={t("stats.overdue")} value={formatCurrency(overdueAmount)} detail={t("analytics.invoiceCount", { count: overdueCount })} tone="secondary" fill={overdueRatio} />
        <SummaryCard icon="calendar-clock" label={t("stats.pending")} value={formatCurrency(pendingAmount)} detail={t("analytics.invoiceCount", { count: pendingCount })} tone="secondary" fill={pendingRatio} />
      </section>

      <section aria-label={t("analytics.chartsTitle")} className="mt-4 grid gap-4 lg:grid-cols-2">
        <motion.div initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="dash-card flex flex-col rounded-[22px] p-5">
          <div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700"><Icon name="circle-dollar-sign" size={19} strokeWidth={1.75} /></span><h2 className="font-sans text-[15px] font-semibold text-brand-900">{t("analytics.collected")}</h2></div>
          <p className="mt-4 font-heading text-[26px] leading-none font-bold text-brand-900">{formatCurrency(summary.totals.collected)}</p>
          <p className="mt-2 text-xs text-text-secondary"><span className="mr-1 inline-flex items-center gap-0.5 font-semibold text-state-normal-text"><Icon name="arrow-up" size={12} strokeWidth={2.25} />{collectedPercent}%</span>{t("analytics.collectedOfInvoiced", { amount: formatCurrency(summary.totals.invoiced) })}</p>
          <div className="mt-auto pt-3"><AreaChart values={summary.monthly.map((row) => row.collected)} tone="brand" /></div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: 0.06 }} className="dash-card flex flex-col rounded-[22px] p-5">
          <div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary-50 text-secondary-700"><Icon name="receipt-text" size={19} strokeWidth={1.75} /></span><h2 className="font-sans text-[15px] font-semibold text-brand-900">{t("analytics.outstanding")}</h2></div>
          <p className="mt-4 font-heading text-[26px] leading-none font-bold text-brand-900">{formatCurrency(outstandingTotal)}</p>
          <p className="mt-2 text-xs text-text-secondary"><span className={`mr-1 inline-flex items-center gap-0.5 font-semibold ${overdueCount > 0 ? "text-state-attention-text" : "text-state-normal-text"}`}><Icon name={overdueCount > 0 ? "circle-alert" : "check"} size={12} strokeWidth={2.25} /></span>{t("analytics.outstandingHint")}</p>
          <div className="mt-auto pt-3"><AreaChart values={summary.monthly.map((row) => Math.max(0, row.invoiced - row.collected))} tone="secondary" /></div>
        </motion.div>
      </section>

      {batchNotice && (
        <p className="mb-4 rounded-pill bg-brand-50 px-4 py-2 text-xs font-medium text-brand-700">{batchNotice}</p>
      )}

      {actionError && (
        <p className="mb-4 rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">
          {errorText(actionError)}
        </p>
      )}

      <DataPanel tourId="billing-list" className="mt-4">
        <div className="flex flex-col gap-4 border-b border-border/70 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => navigate({ status: undefined })} aria-pressed={!status} className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${!status ? "btn-gradient text-white" : "bg-surface-1 text-text-secondary hover:bg-brand-50 hover:text-brand-700"}`}>
              {t("filters.allStatuses")}{!status && <span className="ml-1.5 opacity-80">({total})</span>}
            </button>
          {INVOICE_STATUSES.map((value) => (
              <button key={value} type="button" onClick={() => navigate({ status: value })} aria-pressed={status === value} className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${status === value ? "bg-brand-50 text-brand-800 ring-1 ring-brand-200" : "bg-surface-1 text-text-secondary hover:bg-brand-50 hover:text-brand-700"}`}>
                {t(`status.${value}`)}
              </button>
            ))}
          </div>
          <form onSubmit={handleSearch} className="grid items-end gap-2.5 lg:grid-cols-[minmax(220px,1.45fr)_minmax(230px,1.2fr)_minmax(170px,0.85fr)_minmax(170px,0.85fr)_auto]">
            <div className="flex min-w-0 items-end gap-2">
              <SearchInput value={search} onChange={setSearch} placeholder={t("filters.searchPlaceholder")} className="min-w-0 flex-1 sm:w-full" />
              <button type="submit" aria-label={t("filters.search")} className="btn-gradient flex h-11 w-11 shrink-0 items-center justify-center rounded-element text-white transition hover:-translate-y-0.5"><Icon name="search" size={17} /></button>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-medium text-text-secondary">{t("filters.billingPeriod")}</span>
              <div className="flex items-center gap-1.5">
                <input aria-label={t("filters.billingPeriodFrom")} type="month" value={billingPeriodFrom ?? ""} onChange={(event) => navigate({ billingPeriodFrom: event.target.value || undefined })} className="h-11 min-w-0 flex-1 rounded-element border border-border bg-surface-0 px-2 text-xs text-text-primary outline-none focus:border-brand-500 focus:shadow-focus" />
                <span className="text-xs text-text-secondary">–</span>
                <input aria-label={t("filters.billingPeriodTo")} type="month" value={billingPeriodTo ?? ""} onChange={(event) => navigate({ billingPeriodTo: event.target.value || undefined })} className="h-11 min-w-0 flex-1 rounded-element border border-border bg-surface-0 px-2 text-xs text-text-primary outline-none focus:border-brand-500 focus:shadow-focus" />
              </div>
            </div>
            <SelectField
              variant="filter"
              label={t("filters.unit")}
              value={unitId ?? ""}
              onChange={(value) => navigate({ unitId: value || undefined })}
              options={[ { value: "", label: t("filters.allUnits") }, ...units.map((unit) => ({ value: unit.id, label: unit.label })) ]}
            />
            <SelectField
              variant="filter"
              label={t("filters.concept")}
              value={invoiceTypeId ?? ""}
              onChange={(value) => navigate({ invoiceTypeId: value || undefined })}
              options={[ { value: "", label: t("filters.allConcepts") }, ...invoiceTypes.map((type) => ({ value: type.id, label: invoiceTypeLabel(type) })) ]}
            />
            <div className="flex items-center gap-2">
              <button type="button" aria-expanded={moreFiltersOpen} onClick={() => setMoreFiltersOpen((open) => !open)} className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors ${moreFiltersOpen ? "border-brand-300 bg-brand-50 text-brand-800" : "border-border bg-surface-0 text-text-primary hover:border-brand-300"}`}><Icon name="list-filter" size={16} />{t("filters.more")}</button>
              {(query || invoiceTypeId || dueOnFrom || dueOnTo || billingPeriodFrom || billingPeriodTo || unitId || status) && <button type="button" aria-label={t("filters.clear")} onClick={() => { setSearch(""); navigate({ q: "", status: "", unitId: "", invoiceTypeId: "", dueOnFrom: "", dueOnTo: "", billingPeriodFrom: "", billingPeriodTo: "" }); }} className="flex h-11 w-11 items-center justify-center rounded-full text-text-secondary transition hover:bg-surface-1"><Icon name="x" size={16} /></button>}
            </div>
            <AnimatePresence initial={false}>
              {moreFiltersOpen && (
                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }} className="lg:col-span-5">
                  <div className="pt-1 lg:w-80">
                    <DateRangeField label={t("filters.dueDateRange")} icon={<Icon name="calendar-range" size={17} />} placeholder={t("filters.selectDateRange")} value={{ start: dueOnFrom, end: dueOnTo }} onChange={(range) => navigate({ dueOnFrom: range.start, dueOnTo: range.end })} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </div>

        {showingEmpty ? (
          <EmptyState
            icon={<Icon name="inbox" size={26} strokeWidth={1.5} />}
            title={hasFilters ? t("empty.filteredTitle") : t("empty.title")}
            description={hasFilters ? t("empty.filteredDescription") : t("empty.description")}
            surface="element"
          />
        ) : (
          <TableShell className="mt-4">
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
                      <td className={`${tableCellClass} px-4 py-4`}>
                        <span className="font-semibold whitespace-nowrap text-brand-900">
                          {unitLabel.get(invoice.unitId) ?? t("unknownUnit")}
                        </span>
                      </td>
                      <td className={`${tableCellClass} px-4 py-4`}>
                        <span className="block text-text-primary">{invoice.description}</span>
                        <span className="text-xs text-text-secondary">{typeName.get(invoice.invoiceTypeId) ?? ""}</span>
                      </td>
                      <td className={`${tableCellClass} px-4 py-4`}>
                        <span className="whitespace-nowrap text-text-primary capitalize">
                          {formatMonth(invoice.billingPeriod)}
                        </span>
                      </td>
                      <td className={`${tableCellClass} px-4 py-4`}>
                        <span className="font-semibold whitespace-nowrap text-text-primary">{formatMoney(invoice.amount)}</span>
                      </td>
                      <td className={`${tableCellClass} px-4 py-4`}>
                        <span className="whitespace-nowrap text-text-primary">{formatDate(invoice.dueOn)}</span>
                      </td>
                      <td className={`${tableCellClass} px-4 py-4`}>
                        <StatusPill tone={STATUS_TONE[invoice.status]}>{t(`status.${invoice.status}`)}</StatusPill>
                      </td>
                      <td className={`${tableCellClass} px-4 py-4`}>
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
                                  <button type="button" onClick={() => loadPaymentFiles(payment.id)} className="font-medium text-brand-700 hover:underline">{t("actions.receiptFiles")}</button>
                                  <label className="cursor-pointer rounded-full border border-border px-3 py-1 text-xs font-medium text-brand-700 hover:bg-surface-0">
                                    {t("actions.attachReceipt")}
                                    <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" disabled={isPending} onChange={(event) => { const file = event.target.files?.[0]; if (file) attachPaymentFile(payment.id, file); event.target.value = ""; }} />
                                  </label>
                                  {paymentFiles[payment.id]?.loading && <span className="text-xs text-text-secondary">{t("actions.loadingFiles")}</span>}
                                  {paymentFiles[payment.id]?.error && <span className="text-xs text-text-danger">{t.has(`errors.${paymentFiles[payment.id].error}`) ? t(`errors.${paymentFiles[payment.id].error}`) : t("errors.INTERNAL_ERROR")}</span>}
                                  {paymentFiles[payment.id]?.files.map((file) => <button key={file.id} type="button" onClick={() => openBillingFile(file.id)} className="text-xs font-medium text-brand-700 underline">{file.fileName ?? file.mimeType}</button>)}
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
