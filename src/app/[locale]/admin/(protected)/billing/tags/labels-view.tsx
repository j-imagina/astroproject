"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { ColorField } from "@/components/ui/color-field";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageHeader } from "@/components/ui/page-header";
import { DataPanel, DataToolbar, RowActionButton, SearchInput, StatusPill } from "@/components/ui/data-panel";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import type { UnitLabel } from "@/lib/auth/types";
import {
  createLabelAction,
  deleteLabelAction,
  getUnitLabelIdsAction,
  renameLabelAction,
  setUnitLabelIdsAction,
} from "./actions";

const nameSchema = z.object({
  name: z.string().trim().min(1, "required").max(40, "tooLong"),
});
type NameValues = z.infer<typeof nameSchema>;

type Modal = { kind: "create" } | { kind: "rename"; label: UnitLabel } | null;

export function LabelsView({
  condominiumId,
  initialLabels,
  units,
}: {
  condominiumId: string;
  initialLabels: UnitLabel[];
  units: { id: string; label: string }[];
}) {
  const t = useTranslations("BillingLabelsPage");
  const tNames = useTranslations("UnitLabelNames");
  const [ labels, setLabels ] = useState<UnitLabel[]>(initialLabels);
  const [ query, setQuery ] = useState("");
  const [ modal, setModal ] = useState<Modal>(null);
  const [ formError, setFormError ] = useState<string | undefined>();
  const [ listError, setListError ] = useState<string | undefined>();
  const [ unitId, setUnitId ] = useState("");
  const [ selected, setSelected ] = useState<Set<string>>(new Set());
  const [ saved, setSaved ] = useState(false);
  // Color chosen in the create/rename modal. null means none.
  const [ modalColor, setModalColor ] = useState<string | null>(null);
  const [ isPending, startTransition ] = useTransition();

  /** Known codes get their own message; anything else falls back to the generic one. */
  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));
  /** System labels show their translated name, keyed by code; manual ones show what the admin wrote. */
  const labelName = (label: UnitLabel) => (label.code && tNames.has(label.code) ? tNames(label.code) : label.name);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const sorted = [ ...labels ]
    .filter((label) => !normalizedQuery || labelName(label).toLocaleLowerCase().includes(normalizedQuery))
    .sort((a, b) => labelName(a).localeCompare(labelName(b)));

  const handleSave = (values: NameValues) => {
    if (!modal) return;
    setFormError(undefined);
    startTransition(async () => {
      const result = modal.kind === "create"
        ? await createLabelAction(condominiumId, values.name, modalColor ?? undefined)
        : await renameLabelAction(condominiumId, modal.label.id, values.name, modalColor);
      if (result.error || !result.label) {
        setFormError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      const saved = result.label;
      setLabels((prev) => (modal.kind === "create" ? [ ...prev, saved ] : prev.map((l) => (l.id === saved.id ? saved : l))));
      setModal(null);
    });
  };

  const handleDelete = (label: UnitLabel) => {
    if (!window.confirm(t("confirmDelete", { name: labelName(label) }))) return;
    setListError(undefined);
    startTransition(async () => {
      const result = await deleteLabelAction(condominiumId, label.id);
      if (result.error) {
        setListError(errorText(result.error));
        return;
      }
      setLabels((prev) => prev.filter((l) => l.id !== label.id));
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(label.id);
        return next;
      });
    });
  };

  /** Choosing a unit loads its current labels, so the switches show what it has now. */
  const handleUnit = (value: string) => {
    setUnitId(value);
    setSaved(false);
    setListError(undefined);
    setSelected(new Set());
    if (!value) return;
    startTransition(async () => {
      const result = await getUnitLabelIdsAction(condominiumId, value);
      if (result.error) {
        setListError(errorText(result.error));
        return;
      }
      setSelected(new Set(result.labelIds ?? []));
    });
  };

  const handleSaveUnit = () => {
    setListError(undefined);
    startTransition(async () => {
      const result = await setUnitLabelIdsAction(condominiumId, unitId, Array.from(selected));
      if (result.error) {
        setListError(errorText(result.error));
        return;
      }
      setSaved(true);
    });
  };

  const openCreate = () => {
    setFormError(undefined);
    setModalColor(null);
    setModal({ kind: "create" });
  };

  const openRename = (label: UnitLabel) => {
    setFormError(undefined);
    setModalColor(label.color ?? null);
    setModal({ kind: "rename", label });
  };

  // System labels keep their name, so editing one only changes its color.
  const colorOnly = modal?.kind === "rename" && modal.label.code != null;

  const fields: DynamicFieldConfig<NameValues>[] = [
    {
      name: "name",
      label: t("form.nameLabel"),
      placeholder: t("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="tag" size={18} strokeWidth={1.75} />,
    },
  ];

  return (
    <div>
      <PageHeader
        icon={<Icon name="tags" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        action={
          <RowActionButton icon="plus" tone="brand" onClick={openCreate} disabled={isPending}>
            {t("add")}
          </RowActionButton>
        }
      />

      {listError && (
        <p className="mb-4 rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">{listError}</p>
      )}

      <DataPanel>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="tags" size={18} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-heading text-xl font-bold text-brand-900">{t("listTitle")}</h2>
            <p className="text-sm text-text-secondary">{t("listHint")}</p>
          </div>
        </div>

        {labels?.length > 0 && (
          <DataToolbar className="mt-5">
            <SearchInput value={query} onChange={setQuery} placeholder={t("searchPlaceholder")} />
          </DataToolbar>
        )}

        {labels?.length === 0 ? (
          <EmptyState icon={<Icon name="tags" size={26} strokeWidth={1.5} />} title={t("empty")} surface="element" />
        ) : sorted?.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("noResults", { query })} surface="element" />
        ) : (
          <ul className="mt-5 flex flex-col divide-y divide-border">
            {sorted.map((label) => {
              const isSystem = label.code != null;
              return (
                <li key={label.id} className="group flex items-center gap-2 py-3">
                  {/* The tag itself: tinted with its color, so the list reads as the labels that units will show. */}
                  <span
                    className={`inline-flex min-w-0 items-center gap-2 rounded-pill px-3 py-1.5 text-sm font-semibold text-brand-900 ${label.color ? "" : "bg-surface-1"}`}
                    style={label.color ? { backgroundColor: `${label.color}26`, boxShadow: `inset 0 0 0 1px ${label.color}66` } : undefined}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: label.color ?? "#94a3b8" }} />
                    <span className="truncate">{labelName(label)}</span>
                  </span>
                  {/* Edit/delete sit next to the tag and only show on hover or keyboard focus. */}
                  <div className="flex items-center gap-1 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => openRename(label)}
                      disabled={isPending}
                      aria-label={isSystem ? t("editColor") : t("rename")}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-text-secondary transition-colors duration-150 hover:text-brand-700 disabled:opacity-50"
                    >
                      <Icon name="pencil" size={15} strokeWidth={1.75} />
                    </button>
                    {/* System labels can't be deleted, so only manual ones get the trash button. */}
                    {!isSystem && (
                      <button
                        type="button"
                        onClick={() => handleDelete(label)}
                        disabled={isPending}
                        aria-label={t("delete")}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-text-secondary transition-colors duration-150 hover:text-secondary-700 disabled:opacity-50"
                      >
                        <Icon name="trash-2" size={15} strokeWidth={1.75} />
                      </button>
                    )}
                  </div>

                  <div className="ml-auto">
                    <StatusPill tone={isSystem ? "info" : "neutral"}>{isSystem ? t("system") : t("manual")}</StatusPill>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </DataPanel>

      <DataPanel>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="house" size={18} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-heading text-xl font-bold text-brand-900">{t("assignTitle")}</h2>
            <p className="text-sm text-text-secondary">{t("assignHint")}</p>
          </div>
        </div>

        <div className="max-w-md">
          <SelectField
            label={t("unitLabel")}
            placeholder={t("unitPlaceholder")}
            value={unitId}
            onChange={handleUnit}
            options={units.map((unit) => ({ value: unit.id, label: unit.label }))}
          />
        </div>

        {unitId && (
          <div className="flex flex-col gap-2">
            {sorted.map((label) => (
              <div key={label.id} className="flex items-center justify-between gap-3 rounded-element px-2 py-2 hover:bg-surface-1">
                <span className="text-sm text-text-primary">{labelName(label)}</span>
                <Switch
                  label={labelName(label)}
                  checked={selected.has(label.id)}
                  disabled={isPending}
                  onChange={(checked) => {
                    setSaved(false);
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (checked) next.add(label.id);
                      else next.delete(label.id);
                      return next;
                    });
                  }}
                />
              </div>
            ))}
            <div className="flex items-center gap-3">
              <RowActionButton icon="check" tone="brand" onClick={handleSaveUnit} disabled={isPending}>
                {t("save")}
              </RowActionButton>
              {saved && <span className="text-sm text-text-secondary">{t("saved")}</span>}
            </div>
          </div>
        )}
      </DataPanel>

      <Modal
        open={modal !== null}
        onClose={() => setModal(null)}
        title={modal?.kind === "rename" ? (colorOnly ? t("editColor") : t("rename")) : t("add")}
        description={colorOnly ? t("form.colorOnly") : t("form.description")}
        icon={<Icon name="tag" size={20} strokeWidth={1.75} />}
      >
        {modal && (
          <div className="flex flex-col gap-5">
          <ColorField
            label={t("color.label")}
            noneLabel={t("color.none")}
            acceptLabel={t("color.accept")}
            cancelLabel={t("color.cancel")}
            invalidLabel={t("color.invalid")}
            value={modalColor}
            onChange={setModalColor}
            disabled={isPending}
          />
          <DynamicForm
            key={modal.kind === "rename" ? modal.label.id : "create"}
            fields={colorOnly ? [] : fields}
            schema={nameSchema}
            onSubmit={handleSave}
            translateError={(message) => t(`form.validation.${message}`)}
            submitLabel={modal.kind === "rename" ? t("form.saveChanges") : t("form.submit")}
            submittingLabel={t("form.submitting")}
            pending={isPending}
            formError={formError}
            defaultValues={modal.kind === "rename" ? { name: modal.label.name } : undefined}
          />
          </div>
        )}
      </Modal>
    </div>
  );
}
