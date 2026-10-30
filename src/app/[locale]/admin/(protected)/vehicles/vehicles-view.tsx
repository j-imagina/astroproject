"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  Avatar,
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
import { createVehicleAction, deleteVehicleAction, updateVehicleAction } from "./actions";
import { createVehicleSchema, type CreateVehicleFormValues } from "./validation";
import type { ApiErrorCode, ParkingSpot, Tower, Unit, Vehicle } from "@/lib/auth/types";

export type TowerWithUnits = { tower: Tower; units: Unit[] };
export type PersonOption = { id: string; name: string };

type SortKey = "licensePlate" | "responsible" | "unit" | "parkingSpot";
type SortDirection = "asc" | "desc";
type ParkingFilter = "all" | "withParking" | "withoutParking";

const PAGE_SIZE = 10;

export function VehiclesView({
  condominiumId,
  initialVehicles,
  parkingSpots,
  people,
  towers,
  canCreate,
  canUpdate,
  canDelete,
}: {
  condominiumId: string;
  initialVehicles: Vehicle[];
  parkingSpots: ParkingSpot[];
  people: PersonOption[];
  towers: TowerWithUnits[];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const t = useTranslations("VehiclesPage");
  const router = useRouter();
  const [ vehicles, setVehicles ] = useState<Vehicle[]>(initialVehicles);
  const [ query, setQuery ] = useState("");
  const [ parkingFilter, setParkingFilter ] = useState<ParkingFilter>("all");
  const [ sortKey, setSortKey ] = useState<SortKey>("licensePlate");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ editingVehicle, setEditingVehicle ] = useState<Vehicle | null>(null);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const peopleById = useMemo(() => new Map(people.map((person) => [ person.id, person.name ])), [ people ]);
  const parkingSpotById = useMemo(() => new Map(parkingSpots.map((spot) => [ spot.id, spot.number ])), [
    parkingSpots,
  ]);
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

  const responsibleName = (personId: string) => peopleById.get(personId) ?? "—";
  const unitLabel = (unitId?: string) => (unitId ? unitLabelById.get(unitId) ?? "—" : "—");
  const parkingSpotLabel = (parkingSpotId?: string) =>
    parkingSpotId ? parkingSpotById.get(parkingSpotId) ?? "—" : t("noParkingSpot");

  const normalizedQuery = query.trim().toLowerCase();
  const sortedVehicles = useMemo(() => {
    const byParking =
      parkingFilter === "all"
        ? vehicles
        : vehicles.filter((vehicle) => Boolean(vehicle.parkingSpotId) === (parkingFilter === "withParking"));
    const filtered = normalizedQuery
      ? byParking.filter(
          (vehicle) =>
            vehicle.licensePlate.toLowerCase().includes(normalizedQuery) ||
            responsibleName(vehicle.responsiblePersonId).toLowerCase().includes(normalizedQuery) ||
            unitLabel(vehicle.unitId).toLowerCase().includes(normalizedQuery)
        )
      : byParking;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "licensePlate") return a.licensePlate.localeCompare(b.licensePlate) * sign;
      if (sortKey === "responsible") {
        return responsibleName(a.responsiblePersonId).localeCompare(responsibleName(b.responsiblePersonId)) * sign;
      }
      if (sortKey === "parkingSpot") {
        return parkingSpotLabel(a.parkingSpotId).localeCompare(parkingSpotLabel(b.parkingSpotId)) * sign;
      }
      return unitLabel(a.unitId).localeCompare(unitLabel(b.unitId)) * sign;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ vehicles, parkingFilter, normalizedQuery, sortKey, sortDirection, peopleById, unitLabelById, parkingSpotById ]);

  const pageCount = Math.max(1, Math.ceil(sortedVehicles.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleVehicles = sortedVehicles.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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

  const handleCreateVehicle = (values: CreateVehicleFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("licensePlate", values.licensePlate);
      if (values.parkingSpotId) formData.set("parkingSpotId", values.parkingSpotId);
      formData.set("responsiblePersonId", values.responsiblePersonId);
      if (values.unitId) formData.set("unitId", values.unitId);

      const result = await createVehicleAction(condominiumId, formData);
      if (result.error || !result.vehicle) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setVehicles((prev) => [ ...prev, result.vehicle! ]);
      setCreateOpen(false);
    });
  };

  const handleUpdateVehicle = (values: CreateVehicleFormValues) => {
    if (!editingVehicle) return;
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("licensePlate", values.licensePlate);
      if (values.parkingSpotId) formData.set("parkingSpotId", values.parkingSpotId);
      formData.set("responsiblePersonId", values.responsiblePersonId);
      if (values.unitId) formData.set("unitId", values.unitId);

      const result = await updateVehicleAction(editingVehicle.id, formData);
      if (result.error || !result.vehicle) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setVehicles((prev) => prev.map((vehicle) => (vehicle.id === result.vehicle!.id ? result.vehicle! : vehicle)));
      setEditingVehicle(null);
    });
  };

  const handleDeleteVehicle = (vehicleId: string) => {
    if (!window.confirm(t("confirmDelete"))) return;
    startTransition(async () => {
      const result = await deleteVehicleAction(vehicleId);
      if (result.error) return;
      setVehicles((prev) => prev.filter((vehicle) => vehicle.id !== vehicleId));
    });
  };

  const vehicleFields: DynamicFieldConfig<CreateVehicleFormValues>[] = [
    {
      name: "licensePlate",
      label: t("form.licensePlateLabel"),
      placeholder: t("form.licensePlatePlaceholder"),
      type: "text",
      icon: <Icon name="car" size={18} strokeWidth={1.75} />,
    },
    {
      name: "responsiblePersonId",
      label: t("form.responsibleLabel"),
      placeholder: t("form.responsiblePlaceholder"),
      type: "select",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
      options: people.map((person) => ({ value: person.id, label: person.name })),
    },
    ...(parkingSpots.length > 0
      ? [
          {
            name: "parkingSpotId" as const,
            label: t("form.parkingSpotLabel"),
            placeholder: t("form.parkingSpotPlaceholder"),
            type: "select" as const,
            icon: <Icon name="square-parking" size={18} strokeWidth={1.75} />,
            options: parkingSpots.map((spot) => ({ value: spot.id, label: spot.number })),
          },
        ]
      : []),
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
  ];

  const columns: { key: SortKey; label: string }[] = [
    { key: "licensePlate", label: t("table.licensePlate") },
    { key: "responsible", label: t("table.responsible") },
    { key: "parkingSpot", label: t("table.parkingSpot") },
    { key: "unit", label: t("table.unit") },
  ];

  const withParkingCount = vehicles.filter((vehicle) => Boolean(vehicle.parkingSpotId)).length;

  const parkingOptions: { value: ParkingFilter; label: string }[] = [
    { value: "all", label: t("filters.allParking") },
    { value: "withParking", label: t("filters.withParking") },
    { value: "withoutParking", label: t("noParkingSpot") },
  ];

  return (
    <div>
      <PageHeader
        tourId="vehicles-header"
        icon={<Icon name="car" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { icon: <Icon name="car" size={22} strokeWidth={1.75} />, value: vehicles.length, label: t("stats.total") },
          { dot: "normal", value: withParkingCount, label: t("stats.withParking") },
        ]}
        action={
          canCreate && <PageActionButton onClick={() => setCreateOpen(true)}>{t("addVehicle")}</PageActionButton>
        }
      />

      <DataPanel tourId="vehicles-list">
        <DataToolbar tourId="vehicles-search">
          <SearchInput value={query} onChange={handleSearch} placeholder={t("searchPlaceholder")} />
          <FilterSelect
            icon="square-parking"
            label={t("table.parkingSpot")}
            value={parkingFilter}
            onChange={(value) => {
              setParkingFilter(value);
              setPage(1);
            }}
            options={parkingOptions}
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

        {vehicles.length === 0 ? (
          <EmptyState icon={<Icon name="car" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visibleVehicles.length === 0 ? (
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
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {visibleVehicles.map((vehicle) => {
                const responsible = responsibleName(vehicle.responsiblePersonId);
                return (
                  <tr
                    key={vehicle.id}
                    onClick={() => router.push(`/admin/vehicles/${vehicle.id}`)}
                    className={tableRowClass}
                  >
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-4">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                          <Icon name="car" size={22} strokeWidth={1.75} />
                        </span>
                        <p className="font-heading text-base font-bold tracking-wide text-brand-900 uppercase">
                          {vehicle.licensePlate}
                        </p>
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      {responsible === "—" ? (
                        <span className="text-text-secondary">—</span>
                      ) : (
                        <div className="flex items-center gap-3">
                          <Avatar name={responsible} size={40} />
                          <span className="truncate font-medium text-text-primary">{responsible}</span>
                        </div>
                      )}
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill tone={vehicle.parkingSpotId ? "info" : "neutral"}>
                        {parkingSpotLabel(vehicle.parkingSpotId)}
                      </StatusPill>
                    </td>
                    <td className={cn(tableCellClass, "text-text-primary")}>
                      <span className="flex items-center gap-2">
                        <Icon name="building-2" size={16} strokeWidth={1.75} className="text-brand-700" />
                        {unitLabel(vehicle.unitId)}
                      </span>
                    </td>
                    <td className={tableCellClass}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          {canUpdate && (
                            <RowActionButton
                              icon="pencil"
                              onClick={(event) => {
                                event.stopPropagation();
                                setEditingVehicle(vehicle);
                              }}
                            >
                              {t("table.editAction")}
                            </RowActionButton>
                          )}
                          {canDelete && (
                            <RowActionButton
                              icon="trash-2"
                              tone="danger"
                              disabled={isPending}
                              onClick={(event) => {
                                event.stopPropagation();
                                handleDeleteVehicle(vehicle.id);
                              }}
                            >
                              {t("table.deleteAction")}
                            </RowActionButton>
                          )}
                        </div>
                        <RowMenuButton
                          label={t("table.openDetail")}
                          onClick={(event) => {
                            event.stopPropagation();
                            router.push(`/admin/vehicles/${vehicle.id}`);
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}

        {visibleVehicles.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visibleVehicles.length, total: sortedVehicles.length })}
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
        title={t("addVehicle")}
        description={t("addVehicleDescription")}
        icon={<Icon name="car" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={vehicleFields}
          schema={createVehicleSchema}
          onSubmit={handleCreateVehicle}
          translateError={(message) => t(`form.validation.${message}`)}
          submitLabel={t("form.submit")}
          submittingLabel={t("form.submitting")}
          pending={isPending}
          formError={formError ? t(`form.errors.${formError.code}`) : undefined}
        />
      </Modal>

      <Modal
        open={editingVehicle !== null}
        onClose={() => setEditingVehicle(null)}
        title={t("editVehicle")}
        description={t("editVehicleDescription")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        {editingVehicle && (
          <DynamicForm
            key={editingVehicle.id}
            fields={vehicleFields}
            schema={createVehicleSchema}
            onSubmit={handleUpdateVehicle}
            translateError={(message) => t(`form.validation.${message}`)}
            submitLabel={t("form.saveChanges")}
            submittingLabel={t("form.submitting")}
            pending={isPending}
            formError={formError ? t(`form.errors.${formError.code}`) : undefined}
            defaultValues={{
              licensePlate: editingVehicle.licensePlate,
              parkingSpotId: editingVehicle.parkingSpotId,
              responsiblePersonId: editingVehicle.responsiblePersonId,
              unitId: editingVehicle.unitId,
            }}
          />
        )}
      </Modal>
    </div>
  );
}
