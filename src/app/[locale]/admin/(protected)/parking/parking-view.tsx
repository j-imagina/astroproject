"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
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
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
  tableRowClass,
} from "@/components/ui/data-panel";
import { cn } from "@/lib/cn";
import { createParkingSpotAction, deleteParkingSpotAction, updateParkingSpotAction } from "./actions";
import { createParkingSpotSchema, type CreateParkingSpotFormValues } from "./validation";
import type { ApiErrorCode, ParkingSpot, Tower, Unit } from "@/lib/auth/types";

export type TowerWithUnits = { tower: Tower; units: Unit[] };

type SortKey = "number" | "unit" | "area";
type SortDirection = "asc" | "desc";
type AssignmentFilter = "all" | "assigned" | "available";

const PAGE_SIZE = 10;

export function ParkingView({
  initialParkingSpots,
  towers,
  condominiumId,
  canCreate,
  canUpdate,
  canDelete,
}: {
  initialParkingSpots: ParkingSpot[];
  towers: TowerWithUnits[];
  condominiumId: string;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const t = useTranslations("ParkingPage");
  const [ parkingSpots, setParkingSpots ] = useState<ParkingSpot[]>(initialParkingSpots);
  const [ query, setQuery ] = useState("");
  const [ assignmentFilter, setAssignmentFilter ] = useState<AssignmentFilter>("all");
  const [ sortKey, setSortKey ] = useState<SortKey>("number");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ editingSpot, setEditingSpot ] = useState<ParkingSpot | null>(null);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const unitOptions = useMemo(
    () =>
      towers.flatMap(({ tower, units }) =>
        units.map((unit) => ({ value: unit.id, label: `${tower.name} · ${unit.number}` }))
      ),
    [ towers ]
  );
  const unitLabelById = useMemo(() => new Map(unitOptions.map((option) => [ option.value, option.label ])), [
    unitOptions,
  ]);

  const unitLabel = (unitId?: string) => (unitId ? unitLabelById.get(unitId) ?? "—" : "—");

  const normalizedQuery = query.trim().toLowerCase();
  const sortedSpots = useMemo(() => {
    const byAssignment =
      assignmentFilter === "all"
        ? parkingSpots
        : parkingSpots.filter((spot) => Boolean(spot.unitId) === (assignmentFilter === "assigned"));
    const filtered = normalizedQuery
      ? byAssignment.filter(
          (spot) =>
            spot.number.toLowerCase().includes(normalizedQuery) ||
            unitLabel(spot.unitId).toLowerCase().includes(normalizedQuery)
        )
      : byAssignment;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "number") return a.number.localeCompare(b.number) * sign;
      if (sortKey === "area") return ((a.areaM2 ?? 0) - (b.areaM2 ?? 0)) * sign;
      return unitLabel(a.unitId).localeCompare(unitLabel(b.unitId)) * sign;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ parkingSpots, assignmentFilter, normalizedQuery, sortKey, sortDirection, unitLabelById ]);

  const pageCount = Math.max(1, Math.ceil(sortedSpots.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleSpots = sortedSpots.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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

  const handleCreateParkingSpot = (values: CreateParkingSpotFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("number", values.number);
      if (values.unitId) formData.set("unitId", values.unitId);
      if (values.areaM2) formData.set("areaM2", String(values.areaM2));

      const result = await createParkingSpotAction(condominiumId, formData);
      if (result.error || !result.parkingSpot) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setParkingSpots((prev) => [ ...prev, result.parkingSpot! ]);
      setCreateOpen(false);
    });
  };

  const handleUpdateParkingSpot = (values: CreateParkingSpotFormValues) => {
    if (!editingSpot) return;
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("number", values.number);
      if (values.unitId) formData.set("unitId", values.unitId);
      if (values.areaM2) formData.set("areaM2", String(values.areaM2));

      const result = await updateParkingSpotAction(editingSpot.id, formData);
      if (result.error || !result.parkingSpot) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setParkingSpots((prev) => prev.map((spot) => (spot.id === result.parkingSpot!.id ? result.parkingSpot! : spot)));
      setEditingSpot(null);
    });
  };

  const handleDeleteParkingSpot = (parkingSpotId: string) => {
    if (!window.confirm(t("confirmDelete"))) return;
    startTransition(async () => {
      const result = await deleteParkingSpotAction(parkingSpotId);
      if (result.error) return;
      setParkingSpots((prev) => prev.filter((spot) => spot.id !== parkingSpotId));
    });
  };

  const parkingFields: DynamicFieldConfig<CreateParkingSpotFormValues>[] = [
    {
      name: "number",
      label: t("form.numberLabel"),
      placeholder: t("form.numberPlaceholder"),
      type: "text",
      icon: <Icon name="square-parking" size={18} strokeWidth={1.75} />,
    },
    ...(unitOptions.length > 0
      ? [
          {
            name: "unitId" as const,
            label: t("form.unitLabel"),
            placeholder: t("form.unitPlaceholder"),
            type: "select" as const,
            icon: <Icon name="building-2" size={18} strokeWidth={1.75} />,
            options: unitOptions,
          },
        ]
      : []),
    {
      name: "areaM2",
      label: t("form.areaLabel"),
      placeholder: t("form.areaPlaceholder"),
      type: "number",
      icon: <Icon name="ruler" size={18} strokeWidth={1.75} />,
    },
  ];

  const columns: { key: SortKey; label: string }[] = [
    { key: "number", label: t("table.number") },
    { key: "unit", label: t("table.unit") },
    { key: "area", label: t("table.area") },
  ];

  const assignedCount = parkingSpots.filter((spot) => spot.unitId).length;

  const assignmentOptions: { value: AssignmentFilter; label: string }[] = [
    { value: "all", label: t("filters.allSpots") },
    { value: "assigned", label: t("status.assigned") },
    { value: "available", label: t("status.available") },
  ];

  return (
    <div>
      <PageHeader
        tourId="parking-header"
        icon={<Icon name="square-parking" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { icon: <Icon name="square-parking" size={22} strokeWidth={1.75} />, value: parkingSpots.length, label: t("stats.total") },
          { dot: "normal", value: assignedCount, label: t("stats.assigned") },
        ]}
        action={
          canCreate && (
            <PageActionButton onClick={() => setCreateOpen(true)}>{t("addParkingSpot")}</PageActionButton>
          )
        }
      />

      <DataPanel tourId="parking-list">
        <DataToolbar tourId="parking-search">
          <SearchInput value={query} onChange={handleSearch} placeholder={t("searchPlaceholder")} />
          <FilterSelect
            icon="circle-dot"
            label={t("filters.assignment")}
            value={assignmentFilter}
            onChange={(value) => {
              setAssignmentFilter(value);
              setPage(1);
            }}
            options={assignmentOptions}
          />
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
        </DataToolbar>

        {parkingSpots.length === 0 ? (
          <EmptyState icon={<Icon name="square-parking" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visibleSpots.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("noResults.title")} description={t("noResults.description", { query })} tone="neutral" surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                {columns.map((column) => (
                  <Th key={column.key} onSort={() => toggleSort(column.key)} sorted={sortKey === column.key && sortDirection}>
                    {column.label}
                  </Th>
                ))}
                {(canUpdate || canDelete) && <Th>{t("table.actions")}</Th>}
              </tr>
            </thead>
            <tbody>
              {visibleSpots.map((spot) => (
                <tr key={spot.id} className={cn(tableRowClass, "cursor-default")}>
                  <td className={tableCellClass}>
                    <div className="flex items-center gap-4">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                        <Icon name="square-parking" size={22} strokeWidth={1.75} />
                      </span>
                      <p className="truncate text-base font-semibold text-brand-900">{spot.number}</p>
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    {spot.unitId ? (
                      <span className="flex items-center gap-2.5 whitespace-nowrap text-text-primary">
                        <Icon name="door-closed" size={17} strokeWidth={1.75} className="text-brand-700" />
                        {unitLabel(spot.unitId)}
                      </span>
                    ) : (
                      <StatusPill tone="neutral">{t("status.available")}</StatusPill>
                    )}
                  </td>
                  <td className={cn(tableCellClass, "text-text-primary")}>
                    {spot.areaM2 ? (
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <Icon name="ruler" size={17} strokeWidth={1.75} className="text-brand-700" />
                        {t("areaValue", { area: spot.areaM2 })}
                      </span>
                    ) : (
                      <span className="text-text-secondary">—</span>
                    )}
                  </td>
                  {(canUpdate || canDelete) && (
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-3">
                        {canUpdate && (
                          <RowActionButton icon="pencil" onClick={() => setEditingSpot(spot)}>
                            {t("edit")}
                          </RowActionButton>
                        )}
                        {canDelete && (
                          <RowActionButton
                            icon="trash-2"
                            tone="danger"
                            onClick={() => handleDeleteParkingSpot(spot.id)}
                            disabled={isPending}
                          >
                            {t("delete")}
                          </RowActionButton>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}

        {visibleSpots.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visibleSpots.length, total: sortedSpots.length })}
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
        title={t("addParkingSpot")}
        description={t("addParkingSpotDescription")}
        icon={<Icon name="square-parking" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={parkingFields}
          schema={createParkingSpotSchema}
          onSubmit={handleCreateParkingSpot}
          translateError={(message) => t(`form.validation.${message}`)}
          submitLabel={t("form.submit")}
          submittingLabel={t("form.submitting")}
          pending={isPending}
          formError={formError ? t(`form.errors.${formError.code}`) : undefined}
        />
      </Modal>

      <Modal
        open={editingSpot !== null}
        onClose={() => setEditingSpot(null)}
        title={t("editParkingSpot")}
        description={t("editParkingSpotDescription")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        {editingSpot && (
          <DynamicForm
            key={editingSpot.id}
            fields={parkingFields}
            schema={createParkingSpotSchema}
            onSubmit={handleUpdateParkingSpot}
            translateError={(message) => t(`form.validation.${message}`)}
            submitLabel={t("form.saveChanges")}
            submittingLabel={t("form.submitting")}
            pending={isPending}
            formError={formError ? t(`form.errors.${formError.code}`) : undefined}
            defaultValues={{
              number: editingSpot.number,
              unitId: editingSpot.unitId,
              areaM2: editingSpot.areaM2 ? String(editingSpot.areaM2) : undefined,
            }}
          />
        )}
      </Modal>
    </div>
  );
}
