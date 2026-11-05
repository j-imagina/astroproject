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
import {
  DataPanel,
  RowActionButton,
  StatusPill,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
  tableRowClass,
} from "@/components/ui/data-panel";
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
  const sorted = [ ...labels ].sort((a, b) => labelName(a).localeCompare(labelName(b)));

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

        {sorted.length === 0 ? (
          <EmptyState icon={<Icon name="tags" size={26} strokeWidth={1.5} />} title={t("empty")} surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.name")}</Th>
                <Th>{t("table.type")}</Th>
                <Th>{t("table.color")}</Th>
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((label) => {
                const isSystem = label.code != null;
                return (
                  <tr key={label.id} className={tableRowClass}>
                    <td className={tableCellClass}>
                      <span className="font-semibold whitespace-nowrap text-brand-900">{labelName(label)}</span>
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill tone={isSystem ? "info" : "neutral"}>{isSystem ? t("system") : t("manual")}</StatusPill>
                    </td>
                    <td className={tableCellClass}>
                      {label.color && (
                        <span className="inline-block h-5 w-5 rounded-full" style={{ backgroundColor: label.color }} aria-label={label.color} />
                      )}
                    </td>
                    <td className={tableCellClass}>
                      {!isSystem && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openRename(label)}
                            disabled={isPending}
                            aria-label={t("rename")}
                            className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                          >
                            <Icon name="pencil" size={16} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(label)}
                            disabled={isPending}
                            aria-label={t("delete")}
                            className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-secondary-50 hover:text-secondary-700 disabled:opacity-50"
                          >
                            <Icon name="trash-2" size={16} strokeWidth={1.75} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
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
        title={modal?.kind === "rename" ? t("rename") : t("add")}
        description={t("form.description")}
        icon={<Icon name="tag" size={20} strokeWidth={1.75} />}
      >
        {modal && (
          <div className="flex flex-col gap-5">
          <ColorField
            label={t("color.label")}
            noneLabel={t("color.none")}
            customLabel={t("color.custom")}
            invalidLabel={t("color.invalid")}
            value={modalColor}
            onChange={setModalColor}
            disabled={isPending}
          />
          <DynamicForm
            key={modal.kind === "rename" ? modal.label.id : "create"}
            fields={fields}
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
