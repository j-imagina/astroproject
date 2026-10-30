"use client";

import { useState, useTransition } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useLocale, useTranslations, useFormatter } from "next-intl";
import { LocationMapModal } from "@/components/ui/location-map-modal";
import { locationMapLabels } from "@/lib/geo/location-map-labels";
import { useLocationPicker } from "@/lib/geo/use-location-picker";
import { coordinatesOf } from "@/lib/geo/coordinates";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  Avatar,
  DataPanel,
  StatusPill,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
} from "@/components/ui/data-panel";
import { updateCondominiumAction, updateCondominiumSettingsAction } from "../actions";
import { condominiumInfoSchema, type CondominiumInfoFormValues } from "@/lib/auth/validation";
import { CONDOMINIUM_MODULE_KEYS } from "@/lib/auth/types";
import type { ApiErrorCode, Condominium, CondominiumSettings, CondominiumSummary, Invoice, Payment, Tower, Unit } from "@/lib/auth/types";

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


/** Small white summary card ("12 Vehículos", "$ 1.200.000 Total recaudado"). */
function SummaryCard({
  icon,
  label,
  value,
  valueClassName,
}: {
  icon: Parameters<typeof Icon>[ 0 ][ "name" ];
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="dash-card flex items-center gap-3.5 rounded-[22px] p-5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <Icon name={icon} size={20} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className={cn("truncate font-heading text-xl leading-tight font-bold text-brand-900", valueClassName)}>{value}</p>
        <p className="mt-0.5 truncate text-xs font-medium text-text-secondary">{label}</p>
      </div>
    </div>
  );
}

/** Rows inside the detail tabs are not clickable, so they skip the pointer cursor of `tableRowClass`. */
const staticRowClass = "border-b border-border/70 bg-surface-0 transition-colors last:border-b-0 hover:bg-brand-50/40";

export function CondominiumDetailView({
  condominium: initialCondominium,
  summary,
  admins,
  towers,
  invoices,
  settings: initialSettings,
  countryIsoCode,
}: {
  condominium: Condominium;
  summary: CondominiumSummary | null;
  admins: AdminEntry[];
  towers: TowerWithUnits[];
  invoices: InvoiceEntry[];
  settings: CondominiumSettings | null;
  /** Used to narrow the address search to the condominium's country. */
  countryIsoCode?: string;
}) {
  const t = useTranslations("CondominiumDetailPage");
  const tOnboarding = useTranslations("AdminPage.onboarding");
  const locale = useLocale();
  const picker = useLocationPicker(coordinatesOf(initialCondominium), locale);
  const format = useFormatter();
  const router = useRouter();
  const [ condominium, setCondominium ] = useState(initialCondominium);
  const [ editOpen, setEditOpen ] = useState(false);
  const [ editActive, setEditActive ] = useState(initialCondominium.isActive !== false);
  const [ editError, setEditError ] = useState<ApiErrorCode | undefined>();
  const [ isSaving, startSaving ] = useTransition();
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

  const openEdit = () => {
    setEditActive(condominium.isActive !== false);
    setEditError(undefined);
    setEditOpen(true);
  };

  const handleUpdateCondominium = (values: CondominiumInfoFormValues) => {
    setEditError(undefined);
    startSaving(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      formData.set("location", values.location);
      if (picker.point) {
        formData.set("latitude", String(picker.point.latitude));
        formData.set("longitude", String(picker.point.longitude));
      }
      if (values.areaM2) formData.set("areaM2", String(values.areaM2));
      formData.set("isActive", String(editActive));

      const result = await updateCondominiumAction(condominium.id, formData);
      if (result.error) {
        setEditError(result.error);
        return;
      }

      setCondominium(result.condominium);
      setEditOpen(false);
      router.refresh();
    });
  };

  const editFields: DynamicFieldConfig<CondominiumInfoFormValues>[] = [
    {
      name: "name",
      label: tOnboarding("form.nameLabel"),
      placeholder: tOnboarding("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="building-2" size={18} strokeWidth={1.75} />,
    },
    {
      name: "location",
      label: tOnboarding("form.locationLabel"),
      placeholder: tOnboarding("form.locationPlaceholder"),
      type: "text",
      icon: <Icon name="map-pin" size={18} strokeWidth={1.75} />,
      action: {
        label: tOnboarding("form.saveLocation"),
        icon: <Icon name="map-pin" size={18} strokeWidth={1.75} />,
        loading: picker.locating,
        onClick: (values) => picker.locate(values.location, countryIsoCode),
      },
    },
    {
      name: "areaM2",
      label: tOnboarding("form.areaLabel"),
      placeholder: tOnboarding("form.areaPlaceholder"),
      type: "number",
      icon: <Icon name="ruler" size={18} strokeWidth={1.75} />,
    },
  ];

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

  const isActive = condominium.isActive !== false;

  return (
    <div>
      <PageHeader
        backHref="/admin/condominiums"
        backLabel={t("backToCondominiums")}
        icon={<Icon name="building" size={28} strokeWidth={1.75} />}
        title={condominium.name}
        badge={<StatusPill tone={isActive ? "normal" : "urgent"}>{isActive ? t("active") : t("inactive")}</StatusPill>}
        description={
          <span className="flex flex-col gap-1">
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="flex items-center gap-1.5">
                <Icon name="map-pin" size={14} strokeWidth={2} className="text-brand-700" />
                {condominium.location}
              </span>
              {condominium.areaM2 && (
                <span className="flex items-center gap-1.5">
                  <Icon name="ruler" size={14} strokeWidth={2} className="text-brand-700" />
                  {t("areaLabel", { area: condominium.areaM2 })}
                </span>
              )}
              {condominium.createdAt && (
                <span className="flex items-center gap-1.5">
                  <Icon name="calendar" size={14} strokeWidth={2} className="text-brand-700" />
                  {t("createdOn", { date: formatDate(condominium.createdAt) })}
                </span>
              )}
            </span>
            <span className="flex items-center gap-1.5 font-medium text-brand-700">
              <Icon name="user-round" size={14} strokeWidth={2} />
              {t("responsibleLabel")}: {admins.length > 0 ? admins.map((admin) => admin.name || t("unknownName")).join(", ") : t("noResponsible")}
            </span>
          </span>
        }
        stats={[
          { icon: <Icon name="layers" size={22} strokeWidth={1.75} />, value: summary?.towerCount ?? "—", label: t("stats.towers") },
          { icon: <Icon name="door-closed" size={22} strokeWidth={1.75} />, value: summary?.unitCount ?? "—", label: t("stats.units") },
          { icon: <Icon name="users" size={22} strokeWidth={1.75} />, value: summary?.residentCount ?? "—", label: t("stats.residents") },
        ]}
        action={
          <PageActionButton icon={null} onClick={openEdit}>
            <Icon name="pencil" size={18} strokeWidth={2} />
            {t("editForm.button")}
          </PageActionButton>
        }
      />

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard icon="car" label={t("stats.vehicles")} value={String(summary?.vehicleCount ?? "—")} />
        <SummaryCard icon="paw-print" label={t("stats.pets")} value={String(summary?.petCount ?? "—")} />
        <SummaryCard icon="trees" label={t("stats.commonAreas")} value={String(summary?.commonAreaCount ?? "—")} />
        <SummaryCard icon="receipt" label={t("totalInvoiced")} value={formatCurrency(totalInvoiced)} />
        <SummaryCard
          icon="wallet"
          label={t("totalCollected")}
          value={formatCurrency(totalCollected)}
          valueClassName="text-state-normal-text"
        />
      </div>

      <DataPanel>
        <div className="flex flex-wrap gap-2">
          {SECTIONS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={cn(
                "relative flex items-center gap-2 rounded-full px-4 py-2.5 text-sm transition-colors",
                section === tab.key ? "font-semibold text-brand-900" : "font-medium text-text-secondary hover:bg-surface-1 hover:text-text-primary"
              )}
            >
              {section === tab.key && (
                <motion.span
                  layoutId="condominium-detail-tab-pill"
                  className="absolute inset-0 rounded-full bg-brand-50 ring-1 ring-brand-200/60"
                  transition={{ duration: 0.2, ease: [ 0.22, 1, 0.36, 1 ] }}
                />
              )}
              <span className="relative">{tab.label}</span>
              {tab.count > 0 && (
                <span
                  className={cn(
                    "relative flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
                    section === tab.key ? "btn-gradient text-white" : "bg-surface-1 text-text-secondary"
                  )}
                >
                  {tab.count}
                </span>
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
          >
            {section === "towers" && (
              towers.length === 0 ? (
                <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("empty.towers")} surface="element" />
              ) : (
                <TableShell>
                  <thead>
                    <tr className={tableHeadRowClass}>
                      <Th>{t("table.tower")}</Th>
                      <Th>{t("table.units")}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {towers.map(({ tower, units }) => (
                      <tr key={tower.id} className={staticRowClass}>
                        <td className={tableCellClass}>
                          <div className="flex items-center gap-4">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                              <Icon name="layers" size={18} strokeWidth={1.75} />
                            </span>
                            <span className="font-semibold text-brand-900">{tower.name}</span>
                          </div>
                        </td>
                        <td className={cn(tableCellClass, "text-text-primary")}>{t("unitsCount", { count: units.length })}</td>
                      </tr>
                    ))}
                  </tbody>
                </TableShell>
              )
            )}

            {section === "admins" && (
              admins.length === 0 ? (
                <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("empty.admins")} surface="element" />
              ) : (
                <TableShell>
                  <thead>
                    <tr className={tableHeadRowClass}>
                      <Th>{t("table.name")}</Th>
                      <Th>{t("table.contact")}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {admins.map((admin) => {
                      const name = admin.name || t("unknownName");
                      return (
                        <tr key={admin.personId} className={staticRowClass}>
                          <td className={tableCellClass}>
                            <div className="flex items-center gap-4">
                              <Avatar name={name} size={48} />
                              <span className="font-semibold text-brand-900">{name}</span>
                            </div>
                          </td>
                          <td className={tableCellClass}>
                            {admin.phone || admin.email ? (
                              <div className="flex flex-col gap-2 text-sm text-text-primary">
                                {admin.phone && (
                                  <span className="flex items-center gap-3">
                                    <Icon name="phone" size={17} strokeWidth={1.75} className="text-brand-700" />
                                    {admin.phone}
                                  </span>
                                )}
                                {admin.email && (
                                  <span className="flex items-center gap-3">
                                    <Icon name="mail" size={17} strokeWidth={1.75} className="text-brand-700" />
                                    <span className="truncate">{admin.email}</span>
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-text-secondary">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </TableShell>
              )
            )}

            {section === "invoices" && (
              invoices.length === 0 ? (
                <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("empty.invoices")} surface="element" />
              ) : (
                <TableShell>
                  <thead>
                    <tr className={tableHeadRowClass}>
                      <Th>{t("table.concept")}</Th>
                      <Th>{t("table.dueDate")}</Th>
                      <Th>{t("table.status")}</Th>
                      <Th align="right">{t("table.amount")}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {[ ...invoices ]
                      .sort((a, b) => new Date(b.invoice.dueOn).getTime() - new Date(a.invoice.dueOn).getTime())
                      .map(({ invoice, unitLabel }) => (
                        <tr key={invoice.id} className={staticRowClass}>
                          <td className={tableCellClass}>
                            <div className="flex items-center gap-4">
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                                <Icon name="receipt" size={18} strokeWidth={1.75} />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-brand-900">{invoice.description}</p>
                                <p className="mt-0.5 truncate text-sm font-normal text-text-secondary">{unitLabel}</p>
                              </div>
                            </div>
                          </td>
                          <td className={cn(tableCellClass, "whitespace-nowrap text-text-primary")}>{formatDate(invoice.dueOn)}</td>
                          <td className={tableCellClass}>
                            <StatusPill tone={INVOICE_STATUS_TONE[ invoice.status ]}>
                              {t(`invoiceStatus.${invoice.status}`)}
                            </StatusPill>
                          </td>
                          <td className={cn(tableCellClass, "text-right font-bold whitespace-nowrap text-brand-900")}>
                            {formatCurrency(invoice.amount)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </TableShell>
              )
            )}

            {section === "settings" && (
              <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
                {MODULE_TOGGLES.map(({ key, icon }) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-[18px] border border-border/70 bg-surface-0 px-4 py-3.5 transition-colors duration-150 hover:bg-brand-50/40"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                        <Icon name={icon} size={18} strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-brand-900">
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
      </DataPanel>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t("editForm.title")}
        description={t("editForm.description")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        {editOpen && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 rounded-[18px] border border-border/70 bg-surface-0 px-4 py-3.5">
              <div>
                <p className="text-sm font-semibold text-brand-900">{t("editForm.activeLabel")}</p>
                <p className="text-xs font-normal text-text-secondary">{t("editForm.activeDescription")}</p>
              </div>
              <Switch checked={editActive} onChange={setEditActive} label={t("editForm.activeLabel")} />
            </div>
            <DynamicForm
              key={condominium.id}
              fields={editFields}
              schema={condominiumInfoSchema}
              onSubmit={handleUpdateCondominium}
              translateError={(message) => tOnboarding(`form.validation.${message}`)}
              submitLabel={t("editForm.save")}
              submittingLabel={t("editForm.submitting")}
              pending={isSaving}
              formError={editError ? t(`editForm.errors.${editError}`) : undefined}
              defaultValues={{
                name: condominium.name,
                location: condominium.location,
                areaM2: condominium.areaM2 ? String(condominium.areaM2) : undefined,
              }}
            />
          </div>
        )}
      </Modal>

      <LocationMapModal
        open={picker.mapOpen}
        onClose={picker.close}
        initialPoint={picker.candidate}
        focus={picker.focus}
        notFound={picker.notFound}
        labels={locationMapLabels((key) => tOnboarding(key))}
        onConfirm={picker.confirm}
      />
    </div>
  );
}
