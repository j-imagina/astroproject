"use client";

import { useMemo, useState, useTransition } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  DataPanel,
  DataToolbar,
  FilterSelect,
  RowActionButton,
  SearchInput,
  StatusPill,
  TablePagination,
} from "@/components/ui/data-panel";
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

type OccupancyFilter = "all" | "occupied" | "vacant";

const PAGE_SIZE = 12;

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
  const [ occupancyFilter, setOccupancyFilter ] = useState<OccupancyFilter>("all");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ formError, setFormError ] = useState<ApiErrorCode | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const normalizedQuery = query.trim().toLowerCase();
  const byOccupancy =
    occupancyFilter === "all"
      ? unitList
      : unitList.filter((entry) => entry.isVacant === (occupancyFilter === "vacant"));
  const filteredUnits = normalizedQuery
    ? byOccupancy.filter(({ unit }) => unit.number.toLowerCase().includes(normalizedQuery))
    : byOccupancy;

  const pageCount = Math.max(1, Math.ceil(filteredUnits.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleUnits = filteredUnits.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleSearch = (value: string) => {
    setQuery(value);
    setPage(1);
  };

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

  const occupiedCount = unitList.filter((entry) => !entry.isVacant).length;

  const occupancyOptions: { value: OccupancyFilter; label: string }[] = [
    { value: "all", label: t("filters.allOccupancy") },
    { value: "occupied", label: t("badges.occupied") },
    { value: "vacant", label: t("badges.vacant") },
  ];

  return (
    <div>
      <PageHeader
        backHref="/admin/structure"
        backLabel={t("backToStructure")}
        icon={<Icon name="building-2" size={28} strokeWidth={1.75} />}
        title={t("towerLabel", { number: tower.name })}
        description={t("unitsDescription")}
        badge={<UnitsTour initiallyCompleted={tourCompleted} />}
        stats={[
          { icon: <Icon name="door-closed" size={22} strokeWidth={1.75} />, value: unitList.length, label: t("table.units") },
          { dot: "normal", value: occupiedCount, label: t("stats.occupiedUnits") },
        ]}
        action={
          <div data-tour="units-add">
            <PageActionButton onClick={() => setCreateOpen(true)}>{t("addUnit")}</PageActionButton>
          </div>
        }
      />

      <DataPanel>
        <DataToolbar>
          <div className="w-full sm:w-80" data-tour="units-search">
            <SearchInput value={query} onChange={handleSearch} placeholder={t("unitSearchPlaceholder")} />
          </div>
          <FilterSelect
            icon="circle-dot"
            label={t("table.occupancy")}
            value={occupancyFilter}
            onChange={(value) => {
              setOccupancyFilter(value);
              setPage(1);
            }}
            options={occupancyOptions}
          />
          <div className="sm:ml-auto">
            <RowActionButton icon="download" onClick={handleExportCsv}>
              {t("exportCsv")}
            </RowActionButton>
          </div>
        </DataToolbar>

        {unitList.length === 0 ? (
          <div data-tour="units-grid">
            <EmptyState
              icon={<Icon name="door-closed" size={26} strokeWidth={1.5} />}
              title={t("emptyUnits.title")}
              description={t("emptyUnits.description")}
              surface="element"
            >
              <PageActionButton onClick={() => setCreateOpen(true)} className="mt-2 h-12">
                {t("emptyUnits.addFirst")}
              </PageActionButton>
            </EmptyState>
          </div>
        ) : visibleUnits.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("unitNoResults.title")} description={t("unitNoResults.description", { query })} tone="neutral" surface="element" />
        ) : (
          <div
            className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
            data-tour="units-grid"
          >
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
                  className="dash-card group relative cursor-pointer overflow-hidden rounded-[22px] transition-shadow duration-200 hover:shadow-elevated"
                >
                  <div className="flex flex-col gap-4 p-5">
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 transition-transform duration-200 group-hover:scale-105">
                        {isVacant ? (
                          <Icon name="door-open" size={21} strokeWidth={1.75} />
                        ) : (
                          <Icon name="door-closed" size={21} strokeWidth={1.75} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-heading text-lg font-bold text-brand-900">
                          {t("unitLabel", { number: unit.number })}
                        </p>
                        <p className="flex items-center gap-1 truncate text-xs font-medium text-text-secondary">
                          <Icon name="layers" size={12} strokeWidth={2} />
                          {t("floorLabel", { floor: unit.floor })}
                        </p>
                      </div>
                      <StatusPill tone={isVacant ? "neutral" : "normal"}>
                        {isVacant ? t("badges.vacant") : t("badges.occupied")}
                      </StatusPill>
                    </div>

                    <div className="grid grid-cols-3 gap-1 border-t border-border/60 pt-3.5">
                      <div className="flex items-center gap-1.5" title={t("stats.residents")}>
                        <Icon name="users" size={15} strokeWidth={1.75} className="text-brand-700" />
                        <span className="text-sm font-bold text-text-primary">{residentCount}</span>
                      </div>
                      <div className="flex items-center gap-1.5" title={t("stats.parking")}>
                        <Icon name="square-parking" size={15} strokeWidth={1.75} className="text-brand-700" />
                        <span className="text-sm font-bold text-text-primary">
                          {hasParkingSpot ? t("stats.yes") : t("stats.no")}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5" title={t("stats.vehicles")}>
                        <Icon name="car" size={15} strokeWidth={1.75} className="text-brand-700" />
                        <span className="text-sm font-bold text-text-primary">{vehicleCount}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {visibleUnits.length > 0 && (
          <TablePagination
            summary={t("unitsShowing", { count: visibleUnits.length, total: filteredUnits.length })}
            page={currentPage}
            pageCount={pageCount}
            onPageChange={setPage}
            previousLabel={t("table.previousPage")}
            nextLabel={t("table.nextPage")}
          />
        )}
      </DataPanel>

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
