"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { createPetAction, deletePetAction, updatePetAction } from "./actions";
import { createPetSchema, type CreatePetFormValues } from "./validation";
import type { ApiErrorCode, Pet, PetType, Tower, Unit } from "@/lib/auth/types";

export type TowerWithUnits = { tower: Tower; units: Unit[] };
export type PersonOption = { id: string; name: string };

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
  const [ pets, setPets ] = useState<Pet[]>(initialPets);
  const [ query, setQuery ] = useState("");
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ editingPet, setEditingPet ] = useState<Pet | null>(null);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const peopleById = useMemo(() => new Map(people.map((person) => [ person.id, person.name ])), [ people ]);
  const petTypesById = useMemo(() => new Map(petTypes.map((type) => [ type.id, type.name ])), [ petTypes ]);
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
    const filtered = normalizedQuery
      ? pets.filter(
          (pet) =>
            pet.name.toLowerCase().includes(normalizedQuery) ||
            responsibleName(pet.responsiblePersonId).toLowerCase().includes(normalizedQuery) ||
            unitLabel(pet.unitId).toLowerCase().includes(normalizedQuery)
        )
      : pets;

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
  }, [ pets, normalizedQuery, sortKey, sortDirection, peopleById, petTypesById, unitLabelById ]);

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
      options: petTypes.map((petType) => ({ value: petType.id, label: petType.name })),
    },
    {
      name: "responsiblePersonId",
      label: t("form.responsibleLabel"),
      placeholder: t("form.responsiblePlaceholder"),
      type: "select",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
      options: people.map((person) => ({ value: person.id, label: person.name })),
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

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">{t("title")}</h1>
          <p className="mt-1 text-sm font-normal text-text-secondary">
            {lockedUnitLabel ? `${t("description")} · ${lockedUnitLabel}` : t("description")}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-stretch justify-between gap-3">
        <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-brand-50 text-brand-700">
            <Icon name="paw-print" size={18} strokeWidth={1.75} />
          </span>
          <div>
            <p className="font-heading text-lg font-bold text-text-primary">{pets.length}</p>
            <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
              {t("stats.total")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <div className="relative w-full sm:w-64">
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
          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="flex items-center gap-2 rounded-pill bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
            >
              <Icon name="plus" size={16} strokeWidth={1.75} />
              {t("addPet")}
            </button>
          )}
        </div>
      </div>

      {pets.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="paw-print" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("empty.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">{t("empty.description")}</p>
        </div>
      ) : visiblePets.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-1 text-text-secondary">
            <Icon name="search-x" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("noResults.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">
            {t("noResults.description", { query })}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-element ring-1 ring-border/60">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-brand-200/60 bg-brand-50">
                {columns.map((column) => (
                  <th key={column.key} scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-brand-700 uppercase">
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className="inline-flex items-center gap-1 transition-colors hover:text-brand-900"
                    >
                      {column.label}
                      <Icon
                        name={
                          sortKey === column.key
                            ? sortDirection === "asc"
                              ? "arrow-up"
                              : "arrow-down"
                            : "arrow-up-down"
                        }
                        size={12}
                        strokeWidth={2}
                        className={sortKey === column.key ? "text-brand-900" : "text-brand-700/50"}
                      />
                    </button>
                  </th>
                ))}
                {(canUpdate || canDelete) && <th scope="col" className="px-4 py-2.5" />}
              </tr>
            </thead>
            <tbody>
              {visiblePets.map((pet) => (
                <tr key={pet.id} className="group border-b border-border/60 bg-surface-0 last:border-b-0 hover:bg-surface-1">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-secondary-700">
                        <Icon name="paw-print" size={14} strokeWidth={1.75} />
                      </span>
                      <p className="font-medium text-text-primary">{pet.name}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">{typeName(pet.petTypeId)}</td>
                  <td className="px-4 py-3 text-text-secondary">{responsibleName(pet.responsiblePersonId)}</td>
                  {!lockedUnitId && <td className="px-4 py-3 text-text-secondary">{unitLabel(pet.unitId)}</td>}
                  {(canUpdate || canDelete) && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => setEditingPet(pet)}
                            aria-label={t("edit")}
                            className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary hover:bg-surface-1 hover:text-brand-700"
                          >
                            <Icon name="pencil" size={15} strokeWidth={1.75} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeletePet(pet.id)}
                            aria-label={t("delete")}
                            className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary hover:bg-surface-1 hover:text-state-urgent-text"
                          >
                            <Icon name="trash-2" size={15} strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {visiblePets.length > 0 && pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs font-normal text-text-secondary">
            {t("table.pageInfo", {
              from: (currentPage - 1) * PAGE_SIZE + 1,
              to: Math.min(currentPage * PAGE_SIZE, sortedPets.length),
              total: sortedPets.length,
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
