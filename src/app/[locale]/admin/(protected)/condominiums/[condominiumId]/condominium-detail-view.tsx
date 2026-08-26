"use client";

import { useState, useTransition } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { updateCondominiumSettingsAction } from "../actions";
import { CONDOMINIUM_MODULE_KEYS } from "@/lib/auth/types";
import type { Condominium, CondominiumSettings, CondominiumSummary, Invoice, Payment, Tower, Unit } from "@/lib/auth/types";

export type TowerWithUnits = { tower: Tower; units: Unit[] };
export type AdminEntry = { personId: string; name: string; email?: string; phone?: string };
export type InvoiceEntry = { invoice: Invoice; payments: Payment[]; unitLabel: string };
type ModuleKey = (typeof CONDOMINIUM_MODULE_KEYS)[number];

const MODULE_TOGGLES: { key: ModuleKey; icon: Parameters<typeof Icon>[ 0 ][ "name" ] }[] = [
  { key: "parkingEnabled", icon: "square-parking" },
  { key: "vehiclesEnabled", icon: "car" },
  { key: "vehicleAccessEnabled", icon: "log-in" },
  { key: "commonAreasEnabled", icon: "calendar-check" },
  { key: "petsEnabled", icon: "paw-print" },
  { key: "visitorsEnabled", icon: "user-round" },
  { key: "supportTicketsEnabled", icon: "message-square-warning" },
];

const INVOICE_STATUS_TONE: Record<Invoice["status"], "normal" | "attention" | "urgent" | "neutral"> = {
  paid: "normal",
  pending: "attention",
  partial_payment: "attention",
  overdue: "urgent",
  voided: "neutral",
};

type SectionKey = "towers" | "admins" | "invoices" | "settings";

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Icon name="inbox" size={22} strokeWidth={1.5} className="text-text-secondary" />
      <p className="text-sm font-medium text-text-secondary">{message}</p>
    </div>
  );
}

function StatPill({
  icon,
  label,
  value,
}: {
  icon: Parameters<typeof Icon>[ 0 ][ "name" ];
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-element px-2 py-2">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
        <Icon name={icon} size={16} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold text-brand-700">{value}</p>
        <p className="truncate text-[11px] font-medium text-text-secondary">{label}</p>
      </div>
    </div>
  );
}

export function CondominiumDetailView({
  condominium,
  summary,
  admins,
  towers,
  invoices,
  settings: initialSettings,
}: {
  condominium: Condominium;
  summary: CondominiumSummary | null;
  admins: AdminEntry[];
  towers: TowerWithUnits[];
  invoices: InvoiceEntry[];
  settings: CondominiumSettings | null;
}) {
  const t = useTranslations("CondominiumDetailPage");
  const format = useFormatter();
  const [ section, setSection ] = useState<SectionKey>("invoices");
  const [ settings, setSettings ] = useState(initialSettings);
  const [ pendingModule, setPendingModule ] = useState<ModuleKey | null>(null);
  const [ , startTransition ] = useTransition();

  // Missing settings row on the backend means every module defaults to
  // enabled (see CondominiumSettings) — mirror that default here so the
  // toggles still render correctly for a condominium that never got a
  // settings row written.
  const moduleValue = (key: ModuleKey): boolean => settings?.[ key ] ?? true;

  const handleToggleModule = (key: ModuleKey, checked: boolean) => {
    setPendingModule(key);
    startTransition(async () => {
      const result = await updateCondominiumSettingsAction(condominium.id, { [ key ]: checked });
      setPendingModule(null);
      if (result.error || !result.settings) return;
      setSettings(result.settings);
    });
  };

  const formatDate = (value?: string) =>
    value ? format.dateTime(new Date(value), { dateStyle: "medium" }) : "—";

  const formatCurrency = (value: number) =>
    format.number(value, { style: "currency", currency: "COP", maximumFractionDigits: 0 });

  const totalInvoiced = invoices.reduce((sum, { invoice }) => sum + invoice.amount, 0);
  const totalCollected = invoices.reduce(
    (sum, { payments }) => sum + payments.reduce((paid, payment) => paid + payment.amount, 0),
    0
  );

  const SECTIONS: { key: SectionKey; label: string; count: number }[] = [
    { key: "invoices", label: t("tabs.invoices"), count: invoices.length },
    { key: "towers", label: t("tabs.towers"), count: towers.length },
    { key: "admins", label: t("tabs.admins"), count: admins.length },
    { key: "settings", label: t("tabs.settings"), count: 0 },
  ];

  return (
    <div>
      <Link
        href="/admin/condominiums"
        className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("backToCondominiums")}
      </Link>

      <div className="mt-4 flex items-center gap-4 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-4 ring-brand-500/10">
          <Icon name="building" size={26} strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate font-heading text-2xl font-bold text-text-primary">{condominium.name}</h1>
            <Badge tone={condominium.isActive === false ? "urgent" : "normal"}>
              {condominium.isActive === false ? t("inactive") : t("active")}
            </Badge>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-text-secondary">
            <span className="flex items-center gap-1">
              <Icon name="map-pin" size={13} strokeWidth={2} />
              {condominium.location}
            </span>
            {condominium.areaM2 && (
              <span className="flex items-center gap-1">
                <Icon name="ruler" size={13} strokeWidth={2} />
                {t("areaLabel", { area: condominium.areaM2 })}
              </span>
            )}
            {condominium.createdAt && (
              <span className="flex items-center gap-1">
                <Icon name="calendar" size={13} strokeWidth={2} />
                {t("createdOn", { date: formatDate(condominium.createdAt) })}
              </span>
            )}
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-brand-700">
            <Icon name="user-round" size={13} strokeWidth={2} />
            {t("responsibleLabel")}: {admins.length > 0 ? admins.map((admin) => admin.name || t("unknownName")).join(", ") : t("noResponsible")}
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <StatPill icon="layers" label={t("stats.towers")} value={String(summary?.towerCount ?? "—")} />
          <StatPill icon="door-closed" label={t("stats.units")} value={String(summary?.unitCount ?? "—")} />
          <StatPill icon="users" label={t("stats.residents")} value={String(summary?.residentCount ?? "—")} />
          <StatPill icon="car" label={t("stats.vehicles")} value={String(summary?.vehicleCount ?? "—")} />
          <StatPill icon="paw-print" label={t("stats.pets")} value={String(summary?.petCount ?? "—")} />
          <StatPill icon="trees" label={t("stats.commonAreas")} value={String(summary?.commonAreaCount ?? "—")} />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <p className="text-xs font-medium tracking-wide text-text-secondary uppercase">{t("totalInvoiced")}</p>
          <p className="mt-1 font-heading text-xl font-bold text-text-primary">{formatCurrency(totalInvoiced)}</p>
        </div>
        <div className="rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <p className="text-xs font-medium tracking-wide text-text-secondary uppercase">{t("totalCollected")}</p>
          <p className="mt-1 font-heading text-xl font-bold text-state-normal-text">{formatCurrency(totalCollected)}</p>
        </div>
      </div>

      <div className="mt-6 rounded-card bg-surface-0 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex flex-wrap gap-1.5 border-b border-border/60 px-5 pt-4">
          {SECTIONS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={cn(
                "relative flex items-center gap-2 px-3 py-2.5 text-sm font-medium transition-colors",
                section === tab.key ? "text-brand-700" : "text-text-secondary hover:text-text-primary"
              )}
            >
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-pill px-1 text-[10px] font-bold",
                    section === tab.key ? "bg-brand-500 text-white" : "bg-surface-1 text-text-secondary"
                  )}
                >
                  {tab.count}
                </span>
              )}
              {section === tab.key && (
                <motion.span
                  layoutId="condominium-detail-tab-underline"
                  className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand-500"
                  transition={{ duration: 0.2, ease: [ 0.22, 1, 0.36, 1 ] }}
                />
              )}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="p-5"
          >
            {section === "towers" && (
              towers.length === 0 ? (
                <EmptyState message={t("empty.towers")} />
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {towers.map(({ tower, units }) => (
                    <li key={tower.id}>
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                            <Icon name="layers" size={16} strokeWidth={1.75} />
                          </span>
                          <p className="text-sm font-medium text-text-primary">{tower.name}</p>
                        </div>
                        <p className="text-xs font-medium text-text-secondary">
                          {t("unitsCount", { count: units.length })}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            )}

            {section === "admins" && (
              admins.length === 0 ? (
                <EmptyState message={t("empty.admins")} />
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {admins.map((admin) => (
                    <li key={admin.personId}>
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                            <Icon name="user-round" size={16} strokeWidth={1.75} />
                          </span>
                          <p className="text-sm font-medium text-text-primary">{admin.name || t("unknownName")}</p>
                        </div>
                        <p className="text-xs font-normal text-text-secondary">
                          {[ admin.phone, admin.email ].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            )}

            {section === "invoices" && (
              invoices.length === 0 ? (
                <EmptyState message={t("empty.invoices")} />
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {[ ...invoices ]
                    .sort((a, b) => new Date(b.invoice.dueOn).getTime() - new Date(a.invoice.dueOn).getTime())
                    .map(({ invoice, unitLabel }) => (
                      <li key={invoice.id} className="rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-text-primary">{invoice.description}</p>
                            <p className="text-xs font-normal text-text-secondary">
                              {unitLabel} · {t("dueOn", { date: formatDate(invoice.dueOn) })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge tone={INVOICE_STATUS_TONE[ invoice.status ]}>
                              {t(`invoiceStatus.${invoice.status}`)}
                            </Badge>
                            <span className="text-sm font-bold text-text-primary">
                              {formatCurrency(invoice.amount)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                </ul>
              )
            )}

            {section === "settings" && (
              <div className="flex flex-col gap-1">
                {MODULE_TOGGLES.map(({ key, icon }) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-element px-2 py-2.5 transition-colors duration-150 hover:bg-surface-1"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                        <Icon name={icon} size={16} strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-text-primary">
                          {t(`settingsTab.modules.${key}.label`)}
                        </p>
                        <p className="text-xs font-normal text-text-secondary">
                          {t(`settingsTab.modules.${key}.description`)}
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={moduleValue(key)}
                      onChange={(checked) => handleToggleModule(key, checked)}
                      disabled={pendingModule === key}
                      label={t(`settingsTab.modules.${key}.label`)}
                    />
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
