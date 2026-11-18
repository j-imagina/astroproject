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
  const [ floorFilter, setFloorFilter ] = useState("all");
  const [ view, setView ] = useState<"grid" | "table">("grid");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ formError, setFormError ] = useState<{ error: ApiErrorCode; errorCode?: string }>();
  const [ isPending, startTransition ] = useTransition();

  const normalizedQuery = query.trim().toLowerCase();
  const byOccupancy =
    occupancyFilter === "all"
      ? unitList
      : unitList.filter((entry) => entry.isVacant === (occupancyFilter === "vacant"));
  const matchingUnits = normalizedQuery
    ? byOccupancy.filter(({ unit }) => unit.number.toLowerCase().includes(normalizedQuery))
    : byOccupancy;
  const filteredUnits = floorFilter === "all"
    ? matchingUnits
    : matchingUnits.filter(({ unit }) => String(unit.floor) === floorFilter);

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
        setFormError({ error: result.error, errorCode: result.errorCode });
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
  const vacantCount = unitList.length - occupiedCount;
  const floors = [ ...new Set(unitList.map(({ unit }) => unit.floor)) ].sort((a, b) => a - b);
  const floorOptions = [
    { value: "all", label: t("filters.allFloors") },
    ...floors.map((floor) => ({ value: String(floor), label: t("floorLabel", { floor }) })),
  ];
  const unitsByFloor = [ ...new Set(visibleUnits.map(({ unit }) => unit.floor)) ]
    .sort((a, b) => a - b)
    .map((floor) => ({
      floor,
      units: visibleUnits
        .filter(({ unit }) => unit.floor === floor)
        .sort((a, b) => a.unit.number.localeCompare(b.unit.number, undefined, { numeric: true })),
    }));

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
          { dot: "attention", value: vacantCount, label: t("stats.vacantUnits") },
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
          <FilterSelect
            icon="layers"
            label={t("unitForm.floorLabel")}
            value={floorFilter}
            onChange={(value) => {
              setFloorFilter(value);
              setPage(1);
            }}
            options={floorOptions}
          />
          <div className="inline-flex items-center rounded-full border border-border/80 bg-surface-0 p-1" role="group" aria-label={t("viewOptions.label")}>
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label={t("viewOptions.grid")}
              aria-pressed={view === "grid"}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${view === "grid" ? "bg-brand-500 text-white" : "text-text-secondary hover:bg-brand-50"}`}
            >
              <Icon name="grid-2x2" size={17} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              aria-label={t("viewOptions.table")}
              aria-pressed={view === "table"}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${view === "table" ? "bg-brand-500 text-white" : "text-text-secondary hover:bg-brand-50"}`}
            >
              <Icon name="list" size={17} strokeWidth={1.8} />
            </button>
          </div>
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
          <div className="mt-5 space-y-4" data-tour="units-grid">
            {view === "grid" ? unitsByFloor.map(({ floor, units: floorUnits }) => (
              <section key={floor} className="rounded-[22px] bg-surface-1 p-4 sm:p-5">
                <div className="mb-4 flex items-center gap-3 rounded-element bg-brand-50/70 px-4 py-3">
                  <Icon name="layers" size={19} strokeWidth={1.8} className="text-brand-700" />
                  <h2 className="font-heading text-base font-bold text-brand-900">{t("floorLabel", { floor })}</h2>
                  <span className="text-xs font-medium text-text-secondary">{t("floorUnitsCount", { count: floorUnits.length })}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
                  {floorUnits.map(({ unit, isVacant, vehicleCount, residentCount, hasParkingSpot }, index) => (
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
                  className={`dash-card group relative cursor-pointer overflow-hidden rounded-[22px] border-l-2 transition-shadow duration-200 hover:shadow-elevated ${isVacant ? "border-l-secondary-500" : "border-l-emerald-400"}`}
                >
                  <div className={`flex flex-col gap-4 p-4 ${isVacant ? "bg-secondary-50/25" : "bg-state-normal-bg/20"}`}>
                    <div className="flex items-start gap-3">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${isVacant ? "bg-secondary-50 text-secondary-700" : "bg-state-normal-bg text-state-normal-text"} transition-transform duration-200 group-hover:scale-105`}>
                        {isVacant ? (
                          <Icon name="door-open" size={21} strokeWidth={1.75} />
                        ) : (
                          <Icon name="door-closed" size={21} strokeWidth={1.75} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-heading text-base font-bold text-brand-900">
                          {t("unitLabel", { number: unit.number })}
                        </p>
                        <div className="mt-1"><StatusPill tone={isVacant ? "secondary" : "normal"}>{isVacant ? t("badges.vacant") : t("badges.occupied")}</StatusPill></div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1 border-t border-border/60 pt-3.5">
                      <div className="flex items-center gap-1.5" title={t("stats.residents")}>
                        <Icon name="users" size={15} strokeWidth={1.75} className="text-brand-700" />
                        <span className="text-sm font-bold text-text-primary">{residentCount}</span>
                      </div>
                      <div className="flex items-center gap-1.5" title={t("stats.parking")}>
                        <Icon name="square-parking" size={15} strokeWidth={1.75} className="text-brand-700" />
                        <span className="text-sm font-bold text-text-primary">
                          {hasParkingSpot ? 1 : 0}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5" title={t("stats.vehicles")}>
                        <Icon name="car" size={15} strokeWidth={1.75} className="text-brand-700" />
                        <span className="text-sm font-bold text-text-primary">{vehicleCount}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
                  ))}
                </div>
              </section>
            )) : (
              <div className="overflow-x-auto rounded-element border border-border/80 bg-surface-0">
                <table className="w-full border-collapse text-sm">
                  <thead className="bg-surface-1 text-left text-text-secondary">
                    <tr>
                      <th className="px-5 py-3 font-semibold">{t("unitForm.numberLabel")}</th>
                      <th className="px-5 py-3 font-semibold">{t("unitForm.floorLabel")}</th>
                      <th className="px-5 py-3 font-semibold">{t("table.occupancy")}</th>
                      <th className="px-5 py-3 font-semibold">{t("stats.residents")}</th>
                      <th className="px-5 py-3 font-semibold">{t("stats.parking")}</th>
                      <th className="px-5 py-3 font-semibold">{t("stats.vehicles")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUnits.map(({ unit, isVacant, residentCount, hasParkingSpot, vehicleCount }) => (
                      <tr
                        key={unit.id}
                        onClick={() => router.push(`/admin/structure/${tower.id}/${unit.id}`)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") router.push(`/admin/structure/${tower.id}/${unit.id}`);
                        }}
                        tabIndex={0}
                        className="cursor-pointer border-t border-border/70 hover:bg-brand-50/40 focus-visible:outline-2 focus-visible:outline-brand-500"
                      >
                        <td className="px-5 py-3 font-semibold text-brand-900">{t("unitLabel", { number: unit.number })}</td>
                        <td className="px-5 py-3">{t("floorLabel", { floor: unit.floor })}</td>
                        <td className="px-5 py-3"><StatusPill tone={isVacant ? "secondary" : "normal"}>{isVacant ? t("badges.vacant") : t("badges.occupied")}</StatusPill></td>
                        <td className="px-5 py-3">{residentCount}</td>
                        <td className="px-5 py-3">{hasParkingSpot ? t("stats.yes") : t("stats.no")}</td>
                        <td className="px-5 py-3">{vehicleCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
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
          formError={formError
            ? t.has(`unitForm.errors.${formError.errorCode ?? formError.error}`)
              ? t(`unitForm.errors.${formError.errorCode ?? formError.error}`)
              : t(`unitForm.errors.${formError.error}`)
            : undefined}
        />
      </Modal>
    </div>
  );
}
