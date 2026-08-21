"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { useRouter } from "@/i18n/navigation";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { createTowerAction, updateTowerAction } from "./actions";
import { createTowerSchema, type CreateTowerFormValues } from "./validation";
import { StructureTour } from "./structure-tour";
import type { ApiErrorCode, Tower } from "@/lib/auth/types";

export type TowerWithStats = {
  tower: Tower;
  unitCount: number;
  occupiedCount: number;
};

type SortKey = "name" | "floorCount" | "unitCount" | "occupiedCount";
type SortDirection = "asc" | "desc";

const PAGE_SIZE = 8;

function compareTowers(a: TowerWithStats, b: TowerWithStats, key: SortKey, direction: SortDirection): number {
  const sign = direction === "asc" ? 1 : -1;

  if (key === "name") {
    return a.tower.name.localeCompare(b.tower.name) * sign;
  }
  const aValue = key === "floorCount" ? a.tower.floorCount ?? 0 : key === "unitCount" ? a.unitCount : a.occupiedCount;
  const bValue = key === "floorCount" ? b.tower.floorCount ?? 0 : key === "unitCount" ? b.unitCount : b.occupiedCount;
  return (aValue - bValue) * sign;
}

export function TowersView({
  condominiumId,
  initialTowers,
  tourCompleted,
}: {
  condominiumId: string;
  initialTowers: TowerWithStats[];
  tourCompleted: boolean;
}) {
  const t = useTranslations("StructurePage");
  const router = useRouter();
  const [ towers, setTowers ] = useState<TowerWithStats[]>(initialTowers);
  const [ query, setQuery ] = useState("");
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ editingTower, setEditingTower ] = useState<Tower | null>(null);
  const [ formError, setFormError ] = useState<ApiErrorCode | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const handleCreateTower = (values: CreateTowerFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      if (values.floorCount) formData.set("floorCount", String(values.floorCount));

      const result = await createTowerAction(condominiumId, formData);
      if (result.error) {
        setFormError(result.error);
        return;
      }

      setTowers((prev) => [ ...prev, { tower: result.tower, unitCount: 0, occupiedCount: 0 } ]);
      setCreateOpen(false);
    });
  };

  const handleUpdateTower = (values: CreateTowerFormValues) => {
    if (!editingTower) return;
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      if (values.floorCount) formData.set("floorCount", String(values.floorCount));

      const result = await updateTowerAction(editingTower.id, formData);
      if (result.error) {
        setFormError(result.error);
        return;
      }

      setTowers((prev) =>
        prev.map((entry) => (entry.tower.id === result.tower.id ? { ...entry, tower: result.tower } : entry))
      );
      setEditingTower(null);
    });
  };

  const fields: DynamicFieldConfig<CreateTowerFormValues>[] = [
    {
      name: "name",
      label: t("form.nameLabel"),
      placeholder: t("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="layers" size={18} strokeWidth={1.75} />,
    },
    {
      name: "floorCount",
      label: t("form.floorCountLabel"),
      placeholder: t("form.floorCountPlaceholder"),
      type: "number",
      icon: <Icon name="building-2" size={18} strokeWidth={1.75} />,
    },
  ];

  const totalFloors = towers.reduce((sum, { tower }) => sum + (tower.floorCount ?? 0), 0);
  const totalUnits = towers.reduce((sum, entry) => sum + entry.unitCount, 0);
  const totalOccupied = towers.reduce((sum, entry) => sum + entry.occupiedCount, 0);
  const unpopulatedCount = towers.filter((entry) => entry.unitCount === 0).length;

  const normalizedQuery = query.trim().toLowerCase();
  const sortedTowers = useMemo(() => {
    const filtered = normalizedQuery
      ? towers.filter((entry) => entry.tower.name.toLowerCase().includes(normalizedQuery))
      : towers;
    return [ ...filtered ].sort((a, b) => compareTowers(a, b, sortKey, sortDirection));
  }, [ towers, normalizedQuery, sortKey, sortDirection ]);

  const pageCount = Math.max(1, Math.ceil(sortedTowers.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleTowers = sortedTowers.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const columns: { key: SortKey; label: string; align?: "right" }[] = [
    { key: "name", label: t("table.name") },
    { key: "floorCount", label: t("table.floors"), align: "right" },
    { key: "unitCount", label: t("table.units"), align: "right" },
    { key: "occupiedCount", label: t("table.occupancy"), align: "right" },
  ];

  const handleExportCsv = () => {
    const header = [ t("table.name"), t("table.floors"), t("table.units"), t("table.occupancy") ];
    const rows = sortedTowers.map(({ tower, unitCount, occupiedCount }) => [
      t("towerLabel", { number: tower.name }),
      String(tower.floorCount ?? ""),
      String(unitCount),
      unitCount > 0 ? `${Math.round((occupiedCount / unitCount) * 100)}%` : "",
    ]);
    const csv = [ header, ...rows ]
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([ `﻿${csv}` ], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "torres.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">{t("title")}</h1>
          <p className="mt-1 text-sm font-normal text-text-secondary">{t("description")}</p>
        </div>
        <StructureTour initiallyCompleted={tourCompleted} />
      </div>

      <div className="mt-5 flex flex-wrap items-stretch justify-between gap-3">
        <div className="flex flex-wrap items-stretch gap-3" data-tour="structure-stats">
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-brand-50 text-brand-700">
              <Icon name="building-2" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{towers.length}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("table.towers")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-secondary-50 text-secondary-700">
              <Icon name="door-closed" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{totalUnits}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("table.units")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-brand-50 text-brand-700">
              <Icon name="pie-chart" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">
                {totalUnits > 0 ? `${Math.round((totalOccupied / totalUnits) * 100)}%` : "—"}
              </p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("table.occupancy")}
              </p>
            </div>
          </div>
          {unpopulatedCount > 0 && (
            <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-state-attention-bg text-state-attention-text">
                <Icon name="triangle-alert" size={18} strokeWidth={1.75} />
              </span>
              <div>
                <p className="font-heading text-lg font-bold text-text-primary">{unpopulatedCount}</p>
                <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                  {t("table.unpopulated")}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <div className="relative w-full sm:w-64" data-tour="structure-search">
            <Icon
              name="search"
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => handleSearch(event.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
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
            data-tour="structure-add-tower"
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 rounded-pill bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
          >
            <Icon name="plus" size={16} strokeWidth={1.75} />
            {t("addTower")}
          </button>
        </div>
      </div>

      {towers.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-element bg-surface-0 px-6 py-16 text-center ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="building-2" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("empty.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">{t("empty.description")}</p>
        </div>
      ) : visibleTowers.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-element bg-surface-0 px-6 py-16 text-center ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-1 text-text-secondary">
            <Icon name="search-x" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("noResults.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">
            {t("noResults.description", { query })}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-element ring-1 ring-border/60" data-tour="structure-table">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-brand-200/60 bg-brand-50">
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={cn("px-4 py-2.5 text-xs font-semibold text-brand-700 uppercase", column.align === "right" && "text-right")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className={cn(
                        "inline-flex items-center gap-1 transition-colors hover:text-brand-900",
                        column.align === "right" && "flex-row-reverse"
                      )}
                    >
                      {column.label}
                      <Icon
                        name={sortKey === column.key ? (sortDirection === "asc" ? "arrow-up" : "arrow-down") : "arrow-up-down"}
                        size={12}
                        strokeWidth={2}
                        className={sortKey === column.key ? "text-brand-900" : "text-brand-700/50"}
                      />
                    </button>
                  </th>
                ))}
                <th scope="col" className="px-4 py-2.5 text-right text-xs font-semibold text-brand-700 uppercase">
                  {t("table.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleTowers.map(({ tower, unitCount, occupiedCount }) => {
                const occupancyPct = unitCount > 0 ? Math.round((occupiedCount / unitCount) * 100) : null;

                return (
                  <tr
                    key={tower.id}
                    onClick={() => router.push(`/admin/structure/${tower.id}`)}
                    className="cursor-pointer border-b border-border/60 bg-surface-0 last:border-b-0 hover:bg-surface-1"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Icon
                          name="building-2"
                          size={16}
                          strokeWidth={1.75}
                          className="shrink-0 text-brand-700"
                        />
                        <span className="font-medium text-text-primary">
                          {t("towerLabel", { number: tower.name })}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-text-secondary">{tower.floorCount ?? "—"}</td>
                    <td className="px-4 py-3 text-right text-text-secondary">{unitCount}</td>
                    <td className="px-4 py-3 text-right">
                      {occupancyPct === null ? (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-state-attention-text/30 px-2 py-0.5 text-[11px] font-medium text-state-attention-text">
                          <Icon name="triangle-alert" size={11} strokeWidth={2} />
                          {t("table.noUnitsYet")}
                        </span>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-text-secondary">{occupancyPct}%</span>
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-2">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                occupancyPct >= 90 ? "bg-state-normal-text" : occupancyPct >= 50 ? "bg-state-attention-text" : "bg-state-urgent-text"
                              )}
                              style={{ width: `${occupancyPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setEditingTower(tower);
                          }}
                          className="flex items-center gap-1.5 rounded-element px-2.5 py-1.5 text-sm font-medium text-brand-700 transition-colors duration-150 hover:bg-brand-50"
                        >
                          <Icon name="pencil" size={13} strokeWidth={2} />
                          {t("editTower")}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {visibleTowers.length > 0 && pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs font-normal text-text-secondary">
            {t("table.pageInfo", {
              from: (currentPage - 1) * PAGE_SIZE + 1,
              to: Math.min(currentPage * PAGE_SIZE, sortedTowers.length),
              total: sortedTowers.length,
            })}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              aria-label={t("table.previousPage")}
              className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary transition-colors duration-150 hover:bg-surface-1 hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
            >
              <Icon name="chevron-left" size={16} strokeWidth={1.75} />
            </button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setPage(pageNumber)}
                aria-current={pageNumber === currentPage ? "page" : undefined}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-element text-sm font-medium transition-colors duration-150",
                  pageNumber === currentPage
                    ? "bg-brand-500 text-white"
                    : "text-text-secondary hover:bg-surface-1 hover:text-text-primary"
                )}
              >
                {pageNumber}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage((prev) => Math.min(pageCount, prev + 1))}
              disabled={currentPage === pageCount}
              aria-label={t("table.nextPage")}
              className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary transition-colors duration-150 hover:bg-surface-1 hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
            >
              <Icon name="chevron-right" size={16} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t("addTower")}
        icon={<Icon name="building-2" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={fields}
          schema={createTowerSchema}
          onSubmit={handleCreateTower}
          translateError={(message) => t(`form.validation.${message}`)}
          submitLabel={t("form.submit")}
          submittingLabel={t("form.submitting")}
          pending={isPending}
          formError={formError ? t(`form.errors.${formError}`) : undefined}
        />
      </Modal>

      <Modal
        open={editingTower !== null}
        onClose={() => setEditingTower(null)}
        title={t("editTower")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        {editingTower && (
          <DynamicForm
            key={editingTower.id}
            fields={fields}
            schema={createTowerSchema}
            onSubmit={handleUpdateTower}
            translateError={(message) => t(`form.validation.${message}`)}
            submitLabel={t("form.saveChanges")}
            submittingLabel={t("form.submitting")}
            pending={isPending}
            formError={formError ? t(`form.errors.${formError}`) : undefined}
            defaultValues={{
              name: editingTower.name,
              floorCount: editingTower.floorCount ? String(editingTower.floorCount) : undefined,
            }}
          />
        )}
      </Modal>
    </div>
  );
}
