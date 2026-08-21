"use client";

import { useMemo, useState, useTransition } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { createUnitAction } from "../actions";
import { createUnitSchema, type CreateUnitFormValues } from "../validation";
import { UnitsTour } from "./units-tour";
import type { ApiErrorCode, Tower, Unit, UnitType } from "@/lib/auth/types";

export type UnitWithDetails = {
  unit: Unit;
  isVacant: boolean;
  vehicleCount: number;
  residentCount: number;
  hasParkingSpot: boolean;
};

export function UnitsView({
  tower,
  units,
  unitTypes,
  tourCompleted,
}: {
  tower: Tower;
  units: UnitWithDetails[];
  unitTypes: UnitType[];
  tourCompleted: boolean;
}) {
  const t = useTranslations("StructurePage");
  const router = useRouter();
  const [ unitList, setUnitList ] = useState<UnitWithDetails[]>(units);
  const [ query, setQuery ] = useState("");
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ formError, setFormError ] = useState<ApiErrorCode | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const normalizedQuery = query.trim().toLowerCase();
  const visibleUnits = normalizedQuery
    ? unitList.filter(({ unit }) => unit.number.toLowerCase().includes(normalizedQuery))
    : unitList;

  const hasFloorCount = Boolean(tower.floorCount && tower.floorCount > 0);

  const handleExportCsv = () => {
    const header = [
      t("unitForm.numberLabel"),
      t("unitForm.floorLabel"),
      t("stats.residents"),
      t("stats.parking"),
      t("stats.vehicles"),
    ];
    const rows = unitList.map(({ unit, residentCount, hasParkingSpot, vehicleCount }) => [
      unit.number,
      String(unit.floor),
      String(residentCount),
      hasParkingSpot ? t("stats.yes") : t("stats.no"),
      String(vehicleCount),
    ]);
    const csv = [ header, ...rows ]
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([ `﻿${csv}` ], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${t("towerLabel", { number: tower.name })}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const unitSchema = useMemo(() => createUnitSchema(tower.floorCount), [ tower.floorCount ]);

  const handleCreateUnit = (values: CreateUnitFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("number", values.number);
      formData.set("floor", String(values.floor));
      formData.set("unitTypeId", values.unitTypeId);
      if (values.areaM2) formData.set("areaM2", String(values.areaM2));

      const result = await createUnitAction(tower.id, tower.floorCount, formData);
      if (result.error) {
        setFormError(result.error);
        return;
      }

      setUnitList((prev) => [
        ...prev,
        {
          unit: result.unit,
          isVacant: true,
          vehicleCount: 0,
          residentCount: 0,
          hasParkingSpot: false,
        },
      ]);
      setCreateOpen(false);
    });
  };

  const fields: DynamicFieldConfig<CreateUnitFormValues>[] = [
    {
      name: "number",
      label: t("unitForm.numberLabel"),
      placeholder: t("unitForm.numberPlaceholder"),
      type: "text",
      icon: <Icon name="door-closed" size={18} strokeWidth={1.75} />,
    },
    hasFloorCount
      ? {
          name: "floor",
          label: t("unitForm.floorLabel"),
          placeholder: t("unitForm.floorPlaceholder"),
          type: "floor-grid",
          icon: <Icon name="layers" size={18} strokeWidth={1.75} />,
          maxFloor: tower.floorCount,
        }
      : {
          name: "floor",
          label: t("unitForm.floorLabel"),
          placeholder: t("unitForm.floorPlaceholder"),
          type: "number",
          icon: <Icon name="layers" size={18} strokeWidth={1.75} />,
        },
    {
      name: "unitTypeId",
      label: t("unitForm.unitTypeLabel"),
      placeholder: t("unitForm.unitTypePlaceholder"),
      type: "select",
      icon: <Icon name="tag" size={18} strokeWidth={1.75} />,
      options: unitTypes.map((unitType) => ({ value: unitType.id, label: unitType.name })),
    },
    {
      name: "areaM2",
      label: t("unitForm.areaLabel"),
      placeholder: t("unitForm.areaPlaceholder"),
      type: "number",
      icon: <Icon name="ruler" size={18} strokeWidth={1.75} />,
    },
  ];

  return (
    <div>
      <Link
        href="/admin/structure"
        className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("backToStructure")}
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">
            {t("towerLabel", { number: tower.name })}
          </h1>
          <p className="mt-1 text-sm font-normal text-text-secondary">{t("unitsDescription")}</p>
        </div>
        <UnitsTour initiallyCompleted={tourCompleted} />

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-56" data-tour="units-search">
            <Icon
              name="search"
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("unitSearchPlaceholder")}
              aria-label={t("unitSearchPlaceholder")}
              className="w-full rounded-pill border border-border bg-surface-0 py-2 pl-9 pr-3 text-sm text-text-primary outline-none transition-colors placeholder:text-text-secondary focus:border-brand-500"
            />
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-pill border border-secondary-500/30 bg-surface-0 px-3.5 py-2 text-sm font-medium text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:border-secondary-500"
          >
            <Icon name="download" size={15} strokeWidth={1.75} />
            {t("exportCsv")}
          </button>
          <button
            type="button"
            data-tour="units-add"
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 rounded-pill bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
          >
            <Icon name="plus" size={16} strokeWidth={1.75} />
            {t("addUnit")}
          </button>
        </div>
      </div>

      {unitList.length === 0 ? (
        <div
          className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60"
          data-tour="units-grid"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="door-closed" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">
            {t("emptyUnits.title")}
          </p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">
            {t("emptyUnits.description")}
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-2 flex items-center gap-2 rounded-pill bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
          >
            <Icon name="plus" size={16} strokeWidth={1.75} />
            {t("emptyUnits.addFirst")}
          </button>
        </div>
      ) : visibleUnits.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-1 text-text-secondary">
            <Icon name="search-x" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("unitNoResults.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">
            {t("unitNoResults.description", { query })}
          </p>
        </div>
      ) : (
        <div
          className="mt-6 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60"
          data-tour="units-grid"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleUnits.map(({ unit, isVacant, vehicleCount, residentCount, hasParkingSpot }, index) => {
              return (
                <motion.div
                  key={unit.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.3, delay: 0.03 * index, ease: [ 0.22, 1, 0.36, 1 ] }}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/admin/structure/${tower.id}/${unit.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") router.push(`/admin/structure/${tower.id}/${unit.id}`);
                  }}
                  className="group relative cursor-pointer overflow-hidden rounded-card border border-border/70 bg-surface-0 shadow-[0_2px_10px_rgba(43,43,41,0.05)] transition-all duration-200 hover:border-brand-500/30 hover:shadow-[0_16px_32px_rgba(80,147,172,0.14)]"
                >
                  <div className="flex flex-col gap-3.5 p-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-0 text-brand-700 ring-1 ring-border/60 transition-transform duration-200 group-hover:scale-105">
                        {isVacant ? (
                          <Icon name="door-open" size={19} strokeWidth={1.75} />
                        ) : (
                          <Icon name="door-closed" size={19} strokeWidth={1.75} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-heading text-lg font-bold text-text-primary">
                          {t("unitLabel", { number: unit.number })}
                        </p>
                        <p className="flex items-center gap-1 truncate text-xs font-medium text-text-secondary">
                          <Icon name="layers" size={12} strokeWidth={2} />
                          {t("floorLabel", { floor: unit.floor })}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1 border-t border-border/60 pt-3">
                      <div className="flex items-center gap-1.5">
                        <Icon name="users" size={14} strokeWidth={1.75} className="text-brand-700" />
                        <span className="text-sm font-bold text-text-primary">{residentCount}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Icon name="square-parking" size={14} strokeWidth={1.75} className="text-secondary-700" />
                        <span className="text-sm font-bold text-text-primary">
                          {hasParkingSpot ? t("stats.yes") : t("stats.no")}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Icon name="car" size={14} strokeWidth={1.75} className="text-brand-700" />
                        <span className="text-sm font-bold text-text-primary">{vehicleCount}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t("addUnit")}
        icon={<Icon name="door-closed" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={fields}
          schema={unitSchema}
          onSubmit={handleCreateUnit}
          translateError={(message) => t(`unitForm.validation.${message}`)}
          submitLabel={t("unitForm.submit")}
          submittingLabel={t("unitForm.submitting")}
          pending={isPending}
          formError={formError ? t(`form.errors.${formError}`) : undefined}
        />
      </Modal>
    </div>
  );
}
