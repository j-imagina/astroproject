"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { LocationMapModal } from "@/components/ui/location-map-modal";
import { locationMapLabels } from "@/lib/geo/location-map-labels";
import { useLocationPicker } from "@/lib/geo/use-location-picker";
import { coordinatesOf } from "@/lib/geo/coordinates";
import type { IconName } from "lucide-react/dynamic";
import { useRouter } from "@/i18n/navigation";
import { routing, LOCALE_LABELS, type Locale } from "@/i18n/routing";
import { Icon } from "@/components/ui/icon";
import { Switch } from "@/components/ui/switch";
import { SelectField } from "@/components/ui/select-field";
import { PageHeader } from "@/components/ui/page-header";
import { BuildingIllustration } from "@/components/ui/building-illustration";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { condominiumInfoSchema, type CondominiumInfoFormValues } from "@/lib/auth/validation";
import type { ApiErrorCode, Condominium, CondominiumSettings, CondominiumSummary } from "@/lib/auth/types";
import { CONDOMINIUM_MODULE_KEYS } from "@/lib/auth/types";
import { updateMyCondominiumAction, updateMyCondominiumSettingsAction, updateMyDisplaySettingsAction } from "./actions";
import { useSwitchLocale } from "../use-switch-locale";

type ModuleKey = (typeof CONDOMINIUM_MODULE_KEYS)[number];

const MODULE_ICONS: Record<ModuleKey, IconName> = {
  parkingEnabled: "square-parking",
  vehiclesEnabled: "car",
  vehicleAccessEnabled: "log-in",
  commonAreasEnabled: "trees",
  petsEnabled: "paw-print",
  visitorsEnabled: "contact-round",
  supportTicketsEnabled: "message-circle-more",
};

export function SettingsView({
  condominium: initialCondominium,
  countryName,
  countryIsoCode,
  initialSettings,
  summary,
}: {
  condominium: Condominium;
  /** Shown read-only: the country is set when the condominium is created and never changes. */
  countryName: string | null;
  /** Narrows the address search to the condominium's country. */
  countryIsoCode?: string;
  initialSettings: CondominiumSettings | null;
  summary: CondominiumSummary | null;
}) {
  const t = useTranslations("SettingsPage");
  const tOnboarding = useTranslations("AdminPage.onboarding");
  const router = useRouter();
  const locale = useLocale() as Locale;
  const switchLocale = useSwitchLocale();
  const picker = useLocationPicker(coordinatesOf(initialCondominium), locale);
  const [ condominium, setCondominium ] = useState(initialCondominium);
  const [ settings, setSettings ] = useState(initialSettings);
  const [ formError, setFormError ] = useState<ApiErrorCode | undefined>();
  const [ saved, setSaved ] = useState(false);
  const [ moduleError, setModuleError ] = useState<ApiErrorCode | undefined>();
  const [ pendingModule, setPendingModule ] = useState<ModuleKey | null>(null);
  const [ isSaving, startSaving ] = useTransition();
  const [ , startToggle ] = useTransition();
  const [ isSavingDisplay, startDisplay ] = useTransition();
  const [ displayError, setDisplayError ] = useState<ApiErrorCode | undefined>();

  // A missing settings row means every module is enabled (backend default).
  const moduleValue = (key: ModuleKey): boolean => settings?.[ key ] ?? true;

  const errorMessage = (code: ApiErrorCode) =>
    tOnboarding.has(`form.errors.${code}`) ? tOnboarding(`form.errors.${code}`) : tOnboarding("form.errors.INTERNAL_ERROR");

  const handleSave = (values: CondominiumInfoFormValues) => {
    setFormError(undefined);
    setSaved(false);
    startSaving(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      formData.set("location", values.location);
      if (picker.point) {
        formData.set("latitude", String(picker.point.latitude));
        formData.set("longitude", String(picker.point.longitude));
      }
      if (values.areaM2) formData.set("areaM2", String(values.areaM2));

      const result = await updateMyCondominiumAction(formData);
      if (result.error) {
        setFormError(result.error);
        return;
      }

      setCondominium(result.condominium);
      setSaved(true);
      router.refresh();
    });
  };

  const handleToggle = (key: ModuleKey, checked: boolean) => {
    setModuleError(undefined);
    setPendingModule(key);
    startToggle(async () => {
      const result = await updateMyCondominiumSettingsAction({ [ key ]: checked });
      setPendingModule(null);
      if (result.error || !result.settings) {
        setModuleError(result.error ?? "INTERNAL_ERROR");
        return;
      }
      setSettings(result.settings);
      // Re-render the layout so the sidebar/search drop (or bring back) the module.
      router.refresh();
    });
  };

  const clockFormat = settings?.formatClock ?? 12;

  const handleDisplay = (updates: { formatClock?: 12 | 24 }) => {
    setDisplayError(undefined);
    startDisplay(async () => {
      const result = await updateMyDisplaySettingsAction(updates);
      if (result.error || !result.settings) {
        setDisplayError(result.error ?? "INTERNAL_ERROR");
        return;
      }
      setSettings(result.settings);
      // Other pages read the clock format from the server, so refresh them too.
      router.refresh();
    });
  };

  const fields: DynamicFieldConfig<CondominiumInfoFormValues>[] = [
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

  return (
    <div>
      <PageHeader
        tourId="settings-header"
        icon={<Icon name="settings" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={
          summary
            ? [
                { icon: <Icon name="building" size={22} strokeWidth={1.75} />, value: summary.towerCount, label: t("stats.towers") },
                { icon: <Icon name="house" size={22} strokeWidth={1.75} />, value: summary.unitCount, label: t("stats.units") },
              ]
            : undefined
        }
      />

      <div className="mt-8 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* Condominium information */}
        <section className="dash-card rounded-[28px] p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-50 ring-4 ring-white">
              <BuildingIllustration className="h-16 w-24 max-w-none" />
            </span>
            <div className="min-w-0">
              <h2 className="font-heading text-xl font-bold text-brand-900">{t("info.title")}</h2>
              <p className="text-sm text-text-secondary">{t("info.description")}</p>
            </div>
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-element border border-border bg-surface-0 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Icon name="globe" size={18} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="text-sm text-text-secondary">{t("info.countryLabel")}</p>
              <p className="font-semibold text-brand-900">{countryName ?? "—"}</p>
              <p className="mt-1 text-xs text-text-secondary">{t("info.countryHint")}</p>
            </div>
          </div>

          <div className="mt-6">
            <DynamicForm
              key={`${condominium.name}|${condominium.location}|${condominium.areaM2 ?? ""}`}
              fields={fields}
              schema={condominiumInfoSchema}
              onSubmit={handleSave}
              translateError={(message) => tOnboarding(`form.validation.${message}`)}
              submitLabel={t("info.save")}
              submittingLabel={t("info.saving")}
              pending={isSaving}
              formError={formError ? errorMessage(formError) : undefined}
              defaultValues={{
                name: condominium.name,
                location: condominium.location,
                areaM2: condominium.areaM2 ? String(condominium.areaM2) : undefined,
              }}
            />
          </div>


      <LocationMapModal
        open={picker.mapOpen}
        onClose={picker.close}
        initialPoint={picker.candidate}
        focus={picker.focus}
        notFound={picker.notFound}
        labels={locationMapLabels((key) => tOnboarding(key))}
        onConfirm={picker.confirm}
      />

          <AnimatePresence>
            {saved && !isSaving && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-4 flex items-center gap-2 rounded-element bg-state-normal-bg px-4 py-3 text-sm font-medium text-state-normal-text"
              >
                <Icon name="circle-check" size={17} strokeWidth={2} />
                {t("info.saved")}
              </motion.p>
            )}
          </AnimatePresence>
        </section>

        {/* Presentation */}
        <section className="dash-card rounded-[28px] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Icon name="globe" size={20} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h2 className="font-heading text-xl font-bold text-brand-900">{t("display.title")}</h2>
              <p className="text-sm text-text-secondary">{t("display.description")}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-text-primary">{t("display.clockLabel")}</span>
              <div className="inline-flex w-fit rounded-pill border border-border bg-surface-0 p-1" role="group" aria-label={t("display.clockLabel")}>
                {([ 12, 24 ] as const).map((format) => (
                  <button
                    key={format}
                    type="button"
                    aria-pressed={clockFormat === format}
                    disabled={isSavingDisplay}
                    onClick={() => clockFormat !== format && handleDisplay({ formatClock: format })}
                    className={
                      "rounded-pill px-4 py-1.5 text-sm font-semibold transition-colors " +
                      (clockFormat === format ? "bg-brand-700 text-white" : "text-text-secondary hover:text-text-primary")
                    }
                  >
                    {format === 12 ? t("display.clock12") : t("display.clock24")}
                  </button>
                ))}
              </div>
              <p className="text-xs text-text-secondary">{t("display.clockHint")}</p>
            </div>

            <div className="flex flex-col gap-2">
              {/* Same value and action as the header switcher: the URL locale is the single source of truth. */}
              <SelectField
                variant="field"
                label={t("display.languageLabel")}
                value={locale}
                onChange={(value) => switchLocale(value as Locale)}
                options={routing.locales.map((option) => ({ value: option, label: LOCALE_LABELS[option] }))}
              />
              <p className="text-xs text-text-secondary">{t("display.languageHint")}</p>
            </div>

            {displayError && (
              <p className="rounded-element bg-bg-danger px-4 py-3 text-sm text-text-danger">
                {errorMessage(displayError)}
              </p>
            )}
          </div>
        </section>

        {/* Modules */}
        <section className="dash-card rounded-[28px] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary-50 text-secondary-700">
              <Icon name="layout-grid" size={20} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h2 className="font-heading text-xl font-bold text-brand-900">{t("modules.title")}</h2>
              <p className="text-sm text-text-secondary">{t("modules.description")}</p>
            </div>
          </div>

          <ul className="mt-6 flex flex-col gap-3">
            {CONDOMINIUM_MODULE_KEYS.map((key) => (
              <li
                key={key}
                className="flex items-center justify-between gap-3 rounded-[18px] border border-border/70 bg-surface-0 px-4 py-3.5 transition-colors duration-150 hover:bg-brand-50/40"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                    <Icon name={MODULE_ICONS[ key ]} size={18} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-brand-900">
                      {tOnboarding(`modulesForm.modules.${key}.label`)}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {tOnboarding(`modulesForm.modules.${key}.description`)}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={moduleValue(key)}
                  onChange={(checked) => handleToggle(key, checked)}
                  disabled={pendingModule === key}
                  label={tOnboarding(`modulesForm.modules.${key}.label`)}
                />
              </li>
            ))}
          </ul>

          {moduleError && (
            <p className="mt-4 rounded-element bg-bg-danger px-4 py-3 text-sm text-text-danger">
              {errorMessage(moduleError)}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
