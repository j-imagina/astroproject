"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { LocationMapModal } from "@/components/ui/location-map-modal";
import { locationMapLabels } from "@/lib/geo/location-map-labels";
import { useLocationPicker } from "@/lib/geo/use-location-picker";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { BuildingIllustration } from "@/components/ui/building-illustration";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { TourOverlay, type TourStep } from "@/components/ui/tour";
import { useModuleTour } from "@/components/ui/use-module-tour";
import { createCondominiumAction } from "@/lib/auth/actions";
import { createCondominiumSchema, type CreateCondominiumFormValues } from "@/lib/auth/validation";
import { CONDOMINIUM_MODULE_KEYS, type ApiErrorCode, type Country } from "@/lib/auth/types";
import { WELCOME_TOUR_KEY } from "@/lib/tour-keys";
import type { Locale } from "@/i18n/routing";

type ModuleKey = (typeof CONDOMINIUM_MODULE_KEYS)[number];

type ModalStep =
  | { name: "details" }
  | { name: "modules"; details: CreateCondominiumFormValues };

export function WelcomeOnboarding({
  locale,
  firstName,
  tourCompleted,
  countries,
}: {
  locale: Locale;
  firstName?: string;
  tourCompleted: boolean;
  countries: Country[];
}) {
  const t = useTranslations("AdminPage.onboarding");
  const tTour = useTranslations("Tour");
  const router = useRouter();
  const [ open, setOpen ] = useState(false);
  const [ modalStep, setModalStep ] = useState<ModalStep>({ name: "details" });
  const [ modules, setModules ] = useState<Record<ModuleKey, boolean>>({
    petsEnabled: false,
    vehiclesEnabled: true,
    vehicleAccessEnabled: false,
    parkingEnabled: true,
    commonAreasEnabled: false,
    supportTicketsEnabled: true,
    visitorsEnabled: false,
  });
  const [ formError, setFormError ] = useState<ApiErrorCode | undefined>();
  const [ isPending, startTransition ] = useTransition();
  const tour = useModuleTour(WELCOME_TOUR_KEY, tourCompleted);
  const picker = useLocationPicker(null, locale);

  const tourSteps: TourStep[] = [
    { title: t("tour.intro.title"), description: t("tour.intro.description") },
    {
      target: "[data-tour='welcome-create-cta']",
      title: t("tour.cta.title"),
      description: t("tour.cta.description"),
    },
  ];

  const handleDetailsSubmit = (values: CreateCondominiumFormValues) => {
    setFormError(undefined);
    setModalStep({ name: "modules", details: values });
  };

  const handleFinalSubmit = () => {
    if (modalStep.name !== "modules") return;
    const { details } = modalStep;

    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", details.name);
      formData.set("countryId", details.countryId);
      formData.set("location", details.location);
      if (picker.point) {
        formData.set("latitude", String(picker.point.latitude));
        formData.set("longitude", String(picker.point.longitude));
      }
      if (details.areaM2) formData.set("areaM2", String(details.areaM2));
      for (const key of CONDOMINIUM_MODULE_KEYS) {
        formData.set(key, String(modules[ key ]));
      }

      const result = await createCondominiumAction(locale, formData);
      if (result?.error) {
        setFormError(result.error);
        return;
      }

      setOpen(false);
      setModalStep({ name: "details" });
      // Let the modal's exit animation finish before the RSC tree swaps out
      // this whole component for the normal dashboard — refreshing while the
      // portal is still mounted mid-animation is what triggers the hydration
      // mismatch warning.
      setTimeout(() => router.refresh(), 220);
    });
  };

  const fields: DynamicFieldConfig<CreateCondominiumFormValues>[] = [
    {
      name: "name",
      label: t("form.nameLabel"),
      placeholder: t("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="building-2" size={18} strokeWidth={1.75} />,
    },
    {
      name: "countryId",
      label: t("form.countryLabel"),
      placeholder: t("form.countryPlaceholder"),
      type: "select",
      icon: <Icon name="globe" size={18} strokeWidth={1.75} />,
      options: countries.map((country) => ({ value: country.id, label: country.name })),
    },
    {
      name: "location",
      label: t("form.locationLabel"),
      placeholder: t("form.locationPlaceholder"),
      type: "text",
      icon: <Icon name="map-pin" size={18} strokeWidth={1.75} />,
      action: {
        label: t("form.saveLocation"),
        icon: <Icon name="map-pin" size={18} strokeWidth={1.75} />,
        loading: picker.locating,
        onClick: (values) =>
          picker.locate(values.location, countries.find((country) => country.id === values.countryId)?.isoCode),
      },
    },
    {
      name: "areaM2",
      label: t("form.areaLabel"),
      placeholder: t("form.areaPlaceholder"),
      type: "number",
      icon: <Icon name="ruler" size={18} strokeWidth={1.75} />,
    },
  ];

  const MODULE_TOGGLES: { key: ModuleKey; icon: Parameters<typeof Icon>[ 0 ][ "name" ] }[] = [
    { key: "parkingEnabled", icon: "square-parking" },
    { key: "vehiclesEnabled", icon: "car" },
    { key: "vehicleAccessEnabled", icon: "log-in" },
    { key: "commonAreasEnabled", icon: "calendar-check" },
    { key: "petsEnabled", icon: "paw-print" },
    { key: "visitorsEnabled", icon: "user-round" },
    { key: "supportTicketsEnabled", icon: "message-square-warning" },
  ];

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-2 pt-4 pb-2 sm:px-3">
      <div className="glass-panel flex w-full max-w-2xl flex-col items-center rounded-[28px] px-6 py-12 text-center sm:px-12">
        <BuildingIllustration className="h-32 w-52 drop-shadow-[0_12px_20px_rgba(46,94,112,0.18)]" />
        <span className="btn-gradient -mt-7 flex h-[60px] w-[60px] items-center justify-center rounded-full text-white ring-4 ring-surface-0">
          <Icon name="party-popper" size={28} strokeWidth={1.75} />
        </span>
        <h1 className="mt-5 font-heading text-3xl leading-tight font-bold tracking-tight text-brand-900 sm:text-[34px]">
          {t("title", { name: firstName ? `, ${firstName}` : "" })}
        </h1>
        <p className="mt-2 max-w-md text-sm font-normal text-text-secondary">{t("description")}</p>

        <button
          type="button"
          data-tour="welcome-create-cta"
          onClick={() => setOpen(true)}
          className="btn-gradient mt-8 flex h-14 items-center justify-center gap-2.5 rounded-full px-7 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5"
        >
          <Icon name="plus" size={20} strokeWidth={2} />
          {t("cta")}
        </button>
      </div>

      {tour.open && (
        <TourOverlay
          steps={tourSteps}
          onComplete={() => {
            void tour.finish().then(() => setOpen(true));
          }}
          onDismiss={() => void tour.finish()}
          labels={{
            next: tTour("next"),
            back: tTour("back"),
            done: tTour("done"),
            skip: tTour("skip"),
            stepOf: (current, total) => tTour("stepOf", { current, total }),
          }}
        />
      )}

      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
          setModalStep({ name: "details" });
        }}
        title={modalStep.name === "details" ? t("form.title") : t("modulesForm.title")}
        description={modalStep.name === "details" ? t("form.description") : t("modulesForm.description")}
        icon={<Icon name="building-2" size={20} strokeWidth={1.75} />}
      >
        <AnimatePresence mode="wait">
          {modalStep.name === "details" ? (
            <motion.div
              key="details"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.18 }}
            >
              <DynamicForm
                fields={fields}
                schema={createCondominiumSchema}
                onSubmit={handleDetailsSubmit}
                translateError={(message) => t(`form.validation.${message}`)}
                submitLabel={t("form.next")}
              />
            </motion.div>
          ) : (
            <motion.div
              key="modules"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.18 }}
            >
              <div className="flex flex-col gap-1">
                {MODULE_TOGGLES.map(({ key, icon }) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-element px-2 py-2.5 transition-colors duration-150 hover:bg-brand-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                        <Icon name={icon} size={16} strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-brand-900">
                          {t(`modulesForm.modules.${key}.label`)}
                        </p>
                        <p className="text-xs font-normal text-text-secondary">
                          {t(`modulesForm.modules.${key}.description`)}
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={modules[ key ]}
                      onChange={(checked) => setModules((prev) => ({ ...prev, [ key ]: checked }))}
                      label={t(`modulesForm.modules.${key}.label`)}
                    />
                  </div>
                ))}
              </div>

              {formError && (
                <p className="mt-3 text-sm font-medium text-state-urgent-text">
                  {t(`form.errors.${formError}`)}
                </p>
              )}

              <div className="mt-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setModalStep({ name: "details" })}
                  className="rounded-pill px-4 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-1"
                >
                  {t("modulesForm.back")}
                </button>
                <button
                  type="button"
                  onClick={handleFinalSubmit}
                  disabled={isPending}
                  className="btn-gradient flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60"
                >
                  {isPending && <Icon name="loader-2" size={15} strokeWidth={2} className="animate-spin" />}
                  {isPending ? t("form.submitting") : t("form.submit")}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Modal>

      <LocationMapModal
        open={picker.mapOpen}
        onClose={picker.close}
        initialPoint={picker.candidate}
        focus={picker.focus}
        notFound={picker.notFound}
        labels={locationMapLabels((key) => t(key))}
        onConfirm={picker.confirm}
      />
    </div>
  );
}
