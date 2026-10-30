"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageHeader } from "@/components/ui/page-header";
import { DataPanel, RowActionButton, StatusPill } from "@/components/ui/data-panel";
import type { ApiErrorCode, PetType } from "@/lib/auth/types";
import { petTypeSchema, type PetTypeFormValues } from "./validation";
import {
  createPetTypeAction,
  updatePetTypeAction,
  setPetTypeActiveAction,
  deletePetTypeAction,
} from "./actions";

export function PetTypesView({
  condominiumId,
  initialPetTypes,
  petCounts,
  canCreate,
  canUpdate,
  canDelete,
}: {
  condominiumId: string;
  initialPetTypes: PetType[];
  /** Pets per type id, used to warn before a type is deleted. */
  petCounts: Record<string, number>;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const t = useTranslations("PetTypesPage");
  const [ petTypes, setPetTypes ] = useState<PetType[]>(initialPetTypes);
  const [ modal, setModal ] = useState<{ mode: "create" } | { mode: "edit"; petType: PetType } | null>(null);
  const [ formError, setFormError ] = useState<ApiErrorCode | undefined>();
  const [ listError, setListError ] = useState<ApiErrorCode | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const sorted = [ ...petTypes ].sort((a, b) => a.name.localeCompare(b.name));
  const activeCount = petTypes.filter((type) => type.isActive !== false).length;
  const editing = modal?.mode === "edit" ? modal.petType : null;

  /** Known API codes get their own message; anything else falls back to the generic one. */
  const errorText = (code: ApiErrorCode) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));

  const handleSave = (values: PetTypeFormValues) => {
    if (!modal) return;
    setFormError(undefined);

    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      formData.set("code", values.code);

      const result = modal.mode === "create"
        ? await createPetTypeAction(condominiumId, formData)
        : await updatePetTypeAction(modal.petType.id, formData);

      if (result.error || !result.petType) {
        setFormError(result.error ?? "INTERNAL_ERROR");
        return;
      }

      const saved = result.petType;
      setPetTypes((prev) =>
        modal.mode === "create" ? [ ...prev, saved ] : prev.map((type) => (type.id === saved.id ? saved : type))
      );
      setListError(undefined);
      setModal(null);
    });
  };

  const handleToggleActive = (petType: PetType) => {
    const nextActive = petType.isActive === false;

    startTransition(async () => {
      const result = await setPetTypeActiveAction(petType.id, nextActive);
      if (result.error || !result.petType) {
        setListError(result.error ?? "INTERNAL_ERROR");
        return;
      }
      const saved = result.petType;
      setPetTypes((prev) => prev.map((type) => (type.id === saved.id ? saved : type)));
      setListError(undefined);
    });
  };

  const handleDelete = (petType: PetType) => {
    const count = petCounts[petType.id] ?? 0;
    const message = count > 0
      ? t("confirmDeleteWithPets", { count, name: petType.name })
      : t("confirmDelete", { name: petType.name });
    if (!window.confirm(message)) return;

    startTransition(async () => {
      const result = await deletePetTypeAction(petType.id);
      if (result.error) {
        setListError(result.error);
        return;
      }
      setPetTypes((prev) => prev.filter((type) => type.id !== petType.id));
      setListError(undefined);
    });
  };

  const fields: DynamicFieldConfig<PetTypeFormValues>[] = [
    {
      name: "name",
      label: t("form.nameLabel"),
      placeholder: t("form.namePlaceholder"),
      icon: <Icon name="tag" size={18} strokeWidth={1.75} />,
    },
    {
      name: "code",
      label: t("form.codeLabel"),
      placeholder: t("form.codePlaceholder"),
      icon: <Icon name="hash" size={18} strokeWidth={1.75} />,
    },
  ];

  return (
    <div>
      <PageHeader
        tourId="pettypes-header"
        icon={<Icon name="tag" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { icon: <Icon name="tag" size={22} strokeWidth={1.75} />, value: petTypes.length, label: t("stats.total") },
          { icon: <Icon name="eye" size={22} strokeWidth={1.75} />, value: activeCount, label: t("stats.active") },
        ]}
        action={
          canCreate && (
            <RowActionButton icon="plus" tone="brand" onClick={() => setModal({ mode: "create" })} disabled={isPending}>
              {t("add")}
            </RowActionButton>
          )
        }
      />

      {listError && (
        <p className="mb-4 rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">
          {errorText(listError)}
        </p>
      )}

      <DataPanel tourId="pettypes-list">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="tag" size={18} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-heading text-xl font-bold text-brand-900">{t("listTitle")}</h2>
            <p className="text-sm text-text-secondary">{t("listHint")}</p>
          </div>
        </div>

        {sorted.length === 0 ? (
          <EmptyState icon={<Icon name="tag" size={26} strokeWidth={1.5} />} title={t("empty")} surface="element" />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {sorted.map((petType) => {
              const isActive = petType.isActive !== false;
              const count = petCounts[petType.id] ?? 0;
              return (
                <li
                  key={petType.id}
                  className="flex items-center justify-between gap-3 rounded-element border border-border bg-surface-0 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-brand-900">{petType.name}</p>
                    <p className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
                      {petType.code && <span>{petType.code}</span>}
                      <span>{t("petCount", { count })}</span>
                    </p>
                    <div className="mt-2">
                      <StatusPill tone={isActive ? "normal" : "neutral"}>
                        {isActive ? t("active") : t("inactive")}
                      </StatusPill>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {canUpdate && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(petType)}
                        disabled={isPending}
                        aria-label={isActive ? t("deactivate") : t("activate")}
                        title={isActive ? t("deactivate") : t("activate")}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                      >
                        <Icon name={isActive ? "eye-off" : "eye"} size={16} strokeWidth={1.75} />
                      </button>
                    )}
                    {canUpdate && (
                      <button
                        type="button"
                        onClick={() => setModal({ mode: "edit", petType })}
                        aria-label={t("edit")}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-700"
                      >
                        <Icon name="pencil" size={16} strokeWidth={1.75} />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(petType)}
                        disabled={isPending}
                        aria-label={t("delete")}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-secondary-50 hover:text-secondary-700 disabled:opacity-50"
                      >
                        <Icon name="trash-2" size={16} strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </DataPanel>

      <Modal
        open={modal !== null}
        onClose={() => setModal(null)}
        title={editing ? t("edit") : t("add")}
        description={t("form.description")}
        icon={<Icon name="tag" size={20} strokeWidth={1.75} />}
      >
        {modal && (
          <DynamicForm
            key={editing?.id ?? "create"}
            fields={fields}
            schema={petTypeSchema}
            onSubmit={handleSave}
            translateError={(message) => t(`form.validation.${message}`)}
            submitLabel={editing ? t("form.saveChanges") : t("form.submit")}
            submittingLabel={t("form.submitting")}
            pending={isPending}
            formError={formError ? errorText(formError) : undefined}
            defaultValues={
              editing ? { name: editing.name, code: editing.code ?? "" } : undefined
            }
          />
        )}
      </Modal>
    </div>
  );
}
