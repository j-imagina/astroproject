"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  Avatar,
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
import { translatePetTypeName } from "@/lib/pets/pet-type-name";
import { createPetAction, deletePetAction, updatePetAction } from "./actions";
import { createPetSchema, type CreatePetFormValues } from "./validation";
import type { ApiErrorCode, Pet, PetType, Tower, Unit } from "@/lib/auth/types";

export type TowerWithUnits = { tower: Tower; units: Unit[] };
/** `name` is shown in tables; `label` (name plus unit) is what the form select shows. */
export type PersonOption = { id: string; name: string; label: string };

type SortKey = "name" | "type" | "responsible" | "unit";
type SortDirection = "asc" | "desc";

const PAGE_SIZE = 10;

export function PetsView({
  initialPets,
  petTypes,
  people,
  towers,
  lockedUnitId,
  lockedUnitLabel,
  canCreate,
  canUpdate,
  canDelete,
}: {
  initialPets: Pet[];
  petTypes: PetType[];
  people: PersonOption[];
  towers: TowerWithUnits[];
  /** Set for a resident/owner — pets are confined to their own unit, so there's no unit picker and no unit column. */
  lockedUnitId?: string;
  lockedUnitLabel?: string;
  /** UI-gating hints from GET /me/permissions (modules.pets) — a guard, for example, is read-only here. */
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const t = useTranslations("PetsPage");
  const tTypeNames = useTranslations("PetTypeNames");
  const [ pets, setPets ] = useState<Pet[]>(initialPets);
  const [ query, setQuery ] = useState("");
  const [ typeFilter, setTypeFilter ] = useState<string>("all");
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ editingPet, setEditingPet ] = useState<Pet | null>(null);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const peopleById = useMemo(() => new Map(people.map((person) => [ person.id, person.name ])), [ people ]);
  const petTypesById = useMemo(
    () =>
      new Map(
        petTypes.map((type) => [ type.id, translatePetTypeName(type.name, tTypeNames, tTypeNames.has) ])
      ),
    [ petTypes, tTypeNames ]
  );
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
  const typeName = (petTypeId?: string) => (petTypeId ? petTypesById.get(petTypeId) ?? t("unknownType") : t("unknownType"));
  const unitLabel = (unitId?: string) => (unitId ? unitLabelById.get(unitId) ?? "—" : "—");

  const normalizedQuery = query.trim().toLowerCase();
  const sortedPets = useMemo(() => {
    const byType = typeFilter === "all" ? pets : pets.filter((pet) => pet.petTypeId === typeFilter);
    const filtered = normalizedQuery
      ? byType.filter(
          (pet) =>
            pet.name.toLowerCase().includes(normalizedQuery) ||
            responsibleName(pet.responsiblePersonId).toLowerCase().includes(normalizedQuery) ||
            unitLabel(pet.unitId).toLowerCase().includes(normalizedQuery)
        )
      : byType;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "name") return a.name.localeCompare(b.name) * sign;
      if (sortKey === "type") return typeName(a.petTypeId).localeCompare(typeName(b.petTypeId)) * sign;
      if (sortKey === "responsible") {
        return responsibleName(a.responsiblePersonId).localeCompare(responsibleName(b.responsiblePersonId)) * sign;
      }
      return unitLabel(a.unitId).localeCompare(unitLabel(b.unitId)) * sign;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ pets, typeFilter, normalizedQuery, sortKey, sortDirection, peopleById, petTypesById, unitLabelById ]);

  const pageCount = Math.max(1, Math.ceil(sortedPets.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visiblePets = sortedPets.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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

  const handleCreatePet = (values: CreatePetFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      if (values.petTypeId) formData.set("petTypeId", values.petTypeId);
      formData.set("responsiblePersonId", values.responsiblePersonId);
      if (values.unitId) formData.set("unitId", values.unitId);

      const result = await createPetAction(formData);
      if (result.error || !result.pet) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setPets((prev) => [ ...prev, result.pet! ]);
      setCreateOpen(false);
    });
  };

  const handleUpdatePet = (values: CreatePetFormValues) => {
    if (!editingPet) return;
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      if (values.petTypeId) formData.set("petTypeId", values.petTypeId);
      formData.set("responsiblePersonId", values.responsiblePersonId);
      if (values.unitId) formData.set("unitId", values.unitId);

      const result = await updatePetAction(editingPet.id, formData);
      if (result.error || !result.pet) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setPets((prev) => prev.map((pet) => (pet.id === result.pet!.id ? result.pet! : pet)));
      setEditingPet(null);
    });
  };

  const handleDeletePet = (petId: string) => {
    if (!window.confirm(t("confirmDelete"))) return;
    startTransition(async () => {
      const result = await deletePetAction(petId);
      if (result.error) return;
      setPets((prev) => prev.filter((pet) => pet.id !== petId));
    });
  };

  // Inactive types aren't offered for new pets. A pet that already has one keeps it selectable when edited.
  const offeredPetTypes = petTypes.filter(
    (type) => type.isActive !== false || type.id === editingPet?.petTypeId
  );

  const petFields: DynamicFieldConfig<CreatePetFormValues>[] = [
    {
      name: "name",
      label: t("form.nameLabel"),
      placeholder: t("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="paw-print" size={18} strokeWidth={1.75} />,
    },
    {
      name: "petTypeId",
      label: t("form.typeLabel"),
      placeholder: t("form.typePlaceholder"),
      type: "select",
      icon: <Icon name="tag" size={18} strokeWidth={1.75} />,
      options: offeredPetTypes.map((petType) => ({
        value: petType.id,
        label: translatePetTypeName(petType.name, tTypeNames, tTypeNames.has),
      })),
    },
    {
      name: "responsiblePersonId",
      label: t("form.responsibleLabel"),
      placeholder: t("form.responsiblePlaceholder"),
      type: "select",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
      options: people.map((person) => ({ value: person.id, label: person.label })),
    },
    ...(!lockedUnitId && unitOptions.length > 0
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
    { key: "name", label: t("table.name") },
    { key: "type", label: t("table.type") },
    { key: "responsible", label: t("table.responsible") },
    ...(lockedUnitId ? [] : [ { key: "unit" as const, label: t("table.unit") } ]),
  ];

  const typeOptions = [
    { value: "all", label: t("filters.allTypes") },
    ...petTypes.map((petType) => ({
      value: petType.id,
      label: translatePetTypeName(petType.name, tTypeNames, tTypeNames.has),
    })),
  ];

  return (
    <div>
      <PageHeader
        tourId="pets-header"
        icon={<Icon name="paw-print" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={lockedUnitLabel ? `${t("description")} · ${lockedUnitLabel}` : t("description")}
        stats={[ { icon: <Icon name="paw-print" size={22} strokeWidth={1.75} />, value: pets.length, label: t("stats.total") } ]}
        action={canCreate && <PageActionButton onClick={() => setCreateOpen(true)}>{t("addPet")}</PageActionButton>}
      />

      <DataPanel tourId="pets-list">
        <DataToolbar tourId="pets-search">
          <SearchInput value={query} onChange={handleSearch} placeholder={t("searchPlaceholder")} />
          {petTypes.length > 0 && (
            <FilterSelect
              icon="tag"
              label={t("table.type")}
              value={typeFilter}
              onChange={(value) => {
                setTypeFilter(value);
                setPage(1);
              }}
              options={typeOptions}
            />
          )}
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

        {pets.length === 0 ? (
          <EmptyState icon={<Icon name="paw-print" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visiblePets.length === 0 ? (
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
              {visiblePets.map((pet) => {
                const responsible = responsibleName(pet.responsiblePersonId);
                return (
                  <tr key={pet.id} className={cn(tableRowClass, "cursor-default")}>
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-4">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                          <Icon name="paw-print" size={22} strokeWidth={1.75} />
                        </span>
                        <p className="truncate text-base font-semibold text-brand-900">{pet.name}</p>
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill tone={pet.petTypeId ? "info" : "neutral"}>{typeName(pet.petTypeId)}</StatusPill>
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
                    {!lockedUnitId && (
                      <td className={cn(tableCellClass, "text-text-primary")}>
                        {pet.unitId ? (
                          <span className="flex items-center gap-2.5 whitespace-nowrap">
                            <Icon name="door-closed" size={17} strokeWidth={1.75} className="text-brand-700" />
                            {unitLabel(pet.unitId)}
                          </span>
                        ) : (
                          <span className="text-text-secondary">—</span>
                        )}
                      </td>
                    )}
                    {(canUpdate || canDelete) && (
                      <td className={tableCellClass}>
                        <div className="flex items-center gap-3">
                          {canUpdate && (
                            <RowActionButton icon="pencil" onClick={() => setEditingPet(pet)}>
                              {t("edit")}
                            </RowActionButton>
                          )}
                          {canDelete && (
                            <RowActionButton
                              icon="trash-2"
                              tone="danger"
                              onClick={() => handleDeletePet(pet.id)}
                              disabled={isPending}
                            >
                              {t("delete")}
                            </RowActionButton>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}

        {visiblePets.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visiblePets.length, total: sortedPets.length })}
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
        title={t("addPet")}
        description={t("addPetDescription")}
        icon={<Icon name="paw-print" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={petFields}
          schema={createPetSchema}
          onSubmit={handleCreatePet}
          translateError={(message) => t(`form.validation.${message}`)}
          submitLabel={t("form.submit")}
          submittingLabel={t("form.submitting")}
          pending={isPending}
          formError={formError ? t(`form.errors.${formError.code}`) : undefined}
        />
      </Modal>

      <Modal
        open={editingPet !== null}
        onClose={() => setEditingPet(null)}
        title={t("editPet")}
        description={t("editPetDescription")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        {editingPet && (
          <DynamicForm
            key={editingPet.id}
            fields={petFields}
            schema={createPetSchema}
            onSubmit={handleUpdatePet}
            translateError={(message) => t(`form.validation.${message}`)}
            submitLabel={t("form.saveChanges")}
            submittingLabel={t("form.submitting")}
            pending={isPending}
            formError={formError ? t(`form.errors.${formError.code}`) : undefined}
            defaultValues={{
              name: editingPet.name,
              petTypeId: editingPet.petTypeId,
              responsiblePersonId: editingPet.responsiblePersonId,
              unitId: editingPet.unitId,
            }}
          />
        )}
      </Modal>
    </div>
  );
}
