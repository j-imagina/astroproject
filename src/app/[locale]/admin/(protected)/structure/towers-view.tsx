"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { useRouter } from "@/i18n/navigation";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { PageActionButton, PageHeader, StatChip } from "@/components/ui/page-header";
import {
  DataPanel,
  DataToolbar,
  FilterSelect,
  RowActionButton,
  RowMenuButton,
  SearchInput,
  StatusPill,
  TablePagination,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
  tableRowClass,
} from "@/components/ui/data-panel";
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
  const [ formError, setFormError ] = useState<{ error: ApiErrorCode; errorCode?: string }>();
  const [ isPending, startTransition ] = useTransition();

  const handleCreateTower = (values: CreateTowerFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      if (values.floorCount) formData.set("floorCount", String(values.floorCount));

      const result = await createTowerAction(condominiumId, formData);
      if (result.error) {
        setFormError({ error: result.error, errorCode: result.errorCode });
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
        setFormError({ error: result.error, errorCode: result.errorCode });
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

  const occupancyLabel = totalUnits > 0 ? `${Math.round((totalOccupied / totalUnits) * 100)}%` : "—";

  return (
    <div>
      <PageHeader
        icon={<Icon name="building-2" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        badge={<StructureTour initiallyCompleted={tourCompleted} />}
        action={
          <>
            <div className="flex flex-wrap items-center gap-4" data-tour="structure-stats">
              <StatChip stat={{ icon: <Icon name="building-2" size={22} strokeWidth={1.75} />, value: towers.length, label: t("table.towers") }} />
              <StatChip stat={{ icon: <Icon name="door-closed" size={22} strokeWidth={1.75} />, value: totalUnits, label: t("table.units") }} />
              <StatChip stat={{ icon: <Icon name="pie-chart" size={22} strokeWidth={1.75} />, value: occupancyLabel, label: t("table.occupancy") }} />
              {unpopulatedCount > 0 && (
                <StatChip stat={{ dot: "attention", value: unpopulatedCount, label: t("table.unpopulated") }} />
              )}
            </div>
            <div data-tour="structure-add-tower">
              <PageActionButton onClick={() => setCreateOpen(true)}>{t("addTower")}</PageActionButton>
            </div>
          </>
        }
      />

      <DataPanel>
        <DataToolbar>
          <div className="w-full sm:w-80" data-tour="structure-search">
            <SearchInput value={query} onChange={handleSearch} placeholder={t("searchPlaceholder")} />
          </div>
          <FilterSelect
            icon="arrow-up-down"
            label={t("filters.sortBy")}
            value={sortKey}
            onChange={(value) => {
              setSortKey(value);
              setSortDirection("asc");
              setPage(1);
            }}
            options={columns.map((column) => ({ value: column.key, label: column.label }))}
          />
          <div className="sm:ml-auto">
            <RowActionButton icon="download" onClick={handleExportCsv}>
              {t("exportCsv")}
            </RowActionButton>
          </div>
        </DataToolbar>

        {towers.length === 0 ? (
          <EmptyState icon={<Icon name="building-2" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visibleTowers.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("noResults.title")} description={t("noResults.description", { query })} tone="neutral" surface="element" />
        ) : (
          <div data-tour="structure-table">
            <TableShell>
              <thead>
                <tr className={tableHeadRowClass}>
                  {columns.map((column) => (
                    <Th
                      key={column.key}
                      align={column.align}
                      onSort={() => toggleSort(column.key)}
                      sorted={sortKey === column.key && sortDirection}
                    >
                      {column.label}
                    </Th>
                  ))}
                  <Th align="right">{t("table.actions")}</Th>
                </tr>
              </thead>
              <tbody>
                {visibleTowers.map(({ tower, unitCount, occupiedCount }) => {
                  const occupancyPct = unitCount > 0 ? Math.round((occupiedCount / unitCount) * 100) : null;

                  return (
                    <tr
                      key={tower.id}
                      onClick={() => router.push(`/admin/structure/${tower.id}`)}
                      className={tableRowClass}
                    >
                      <td className={tableCellClass}>
                        <div className="flex items-center gap-4">
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                            <Icon name="building-2" size={22} strokeWidth={1.75} />
                          </span>
                          <span className="text-base font-semibold text-brand-900">
                            {t("towerLabel", { number: tower.name })}
                          </span>
                        </div>
                      </td>
                      <td className={cn(tableCellClass, "text-right text-text-secondary")}>{tower.floorCount ?? "—"}</td>
                      <td className={cn(tableCellClass, "text-right text-text-secondary")}>{unitCount}</td>
                      <td className={cn(tableCellClass, "text-right")}>
                        {occupancyPct === null ? (
                          <StatusPill tone="attention">{t("table.noUnitsYet")}</StatusPill>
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
                      <td className={tableCellClass}>
                        <div className="flex items-center justify-end gap-3">
                          <RowActionButton
                            icon="pencil"
                            onClick={(event) => {
                              event.stopPropagation();
                              setEditingTower(tower);
                            }}
                          >
                            {t("editTower")}
                          </RowActionButton>
                          <RowMenuButton
                            label={t("table.openDetail")}
                            onClick={(event) => {
                              event.stopPropagation();
                              router.push(`/admin/structure/${tower.id}`);
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableShell>
          </div>
        )}

        {visibleTowers.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visibleTowers.length, total: sortedTowers.length })}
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
          formError={formError
            ? t.has(`form.errors.${formError.errorCode ?? formError.error}`)
              ? t(`form.errors.${formError.errorCode ?? formError.error}`)
              : t(`form.errors.${formError.error}`)
            : undefined}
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
            formError={formError
              ? t.has(`form.errors.${formError.errorCode ?? formError.error}`)
                ? t(`form.errors.${formError.errorCode ?? formError.error}`)
                : t(`form.errors.${formError.error}`)
              : undefined}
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
