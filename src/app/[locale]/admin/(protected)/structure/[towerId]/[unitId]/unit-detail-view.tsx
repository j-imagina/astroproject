"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations, useFormatter } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { useTimeFormat } from "@/components/ui/display-preferences";
import { cn } from "@/lib/cn";
import { PageHeader } from "@/components/ui/page-header";
import {
  Avatar,
  DataPanel,
  RowActionButton,
  StatusPill,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
  tableRowClass,
} from "@/components/ui/data-panel";
import { transferOwnershipAction, updateUnitAction, addResidentOccupantAction, setUnitLabelsAction } from "../../actions";
import {
  transferOwnershipSchema,
  createUnitSchema,
  addResidentOccupantSchema,
  type TransferOwnershipFormValues,
  type CreateUnitFormValues,
  type AddResidentOccupantFormValues,
} from "../../validation";
import type {
  ApiErrorCode,
  CommonAreaReservation,
  DocumentType,
  Invoice,
  OwnerUnit,
  Payment,
  Person,
  ResidentContract,
  ResidentContractOccupant,
  Tower,
  Unit,
  UnitLabel,
  UnitType,
} from "@/lib/auth/types";

export type ResidentEntry = {
  contract: ResidentContract;
  occupant: ResidentContractOccupant;
  person: Person | null;
};
export type OwnerEntry = { ownerUnit: OwnerUnit; person: Person | null };
export type InvoiceWithPayments = { invoice: Invoice; payments: Payment[] };
export type ReservationEntry = { reservation: CommonAreaReservation; commonAreaName?: string };

const INVOICE_STATUS_TONE: Record<Invoice["status"], "normal" | "attention" | "urgent" | "neutral"> = {
  paid: "normal",
  pending: "attention",
  partial_payment: "attention",
  overdue: "urgent",
  voided: "neutral",
};

const RESERVATION_STATUS_TONE: Record<
  CommonAreaReservation["status"],
  "normal" | "attention" | "urgent" | "neutral"
> = {
  reserved: "attention",
  completed: "normal",
  cancelled: "neutral",
  no_show: "urgent",
};

type SectionKey = "residents" | "owners" | "invoices" | "reservations";

function personName(person: Person | null, fallback: string): string {
  if (!person) return fallback;
  return `${person.firstName} ${person.lastName}`.trim();
}

export function UnitDetailView({
  tower,
  unit: initialUnit,
  unitTypeName,
  unitTypes,
  isVacant,
  vehicleCount,
  hasParkingSpot,
  residents,
  owners,
  invoices,
  reservations,
  documentTypes,
  canUpdate,
  condominiumId,
  allLabels,
  initialLabels,
}: {
  tower: Tower;
  unit: Unit;
  unitTypeName?: string;
  unitTypes: UnitType[];
  isVacant: boolean;
  vehicleCount: number;
  hasParkingSpot: boolean;
  residents: ResidentEntry[];
  owners: OwnerEntry[];
  invoices: InvoiceWithPayments[];
  reservations: ReservationEntry[];
  documentTypes: DocumentType[];
  canUpdate: boolean;
  condominiumId: string;
  allLabels: UnitLabel[];
  initialLabels: UnitLabel[];
}) {
  const t = useTranslations("StructurePage");
  const tLabelNames = useTranslations("UnitLabelNames");
  const format = useFormatter();
  const router = useRouter();
  const [ unit, setUnit ] = useState<Unit>(initialUnit);
  const [ labels, setLabels ] = useState<UnitLabel[]>(initialLabels);
  const [ selectedLabelIds, setSelectedLabelIds ] = useState<string[]>(initialLabels.map((label) => label.id));
  const [ labelError, setLabelError ] = useState<ApiErrorCode | undefined>();
  const [ isSavingLabels, startSaveLabels ] = useTransition();
  const [ addLabelOpen, setAddLabelOpen ] = useState(false);
  const addLabelMenuRef = useRef<HTMLDivElement>(null);
  const [ section, setSection ] = useState<SectionKey>("residents");
  const [ transferOwnerUnitId, setTransferOwnerUnitId ] = useState<string | null>(null);
  const [ transferError, setTransferError ] = useState<
    { code: ApiErrorCode; fields?: string[] } | undefined
  >();
  const [ isTransferring, startTransfer ] = useTransition();
  const [ editOpen, setEditOpen ] = useState(false);
  const [ editError, setEditError ] = useState<{ error: ApiErrorCode; errorCode?: string }>();
  const [ isEditing, startEdit ] = useTransition();
  const [ addOccupantContractId, setAddOccupantContractId ] = useState<string | null>(null);
  const [ addOccupantIsMinor, setAddOccupantIsMinor ] = useState(false);
  const [ addOccupantError, setAddOccupantError ] = useState<
    { code: ApiErrorCode; fields?: string[] } | undefined
  >();
  const [ isAddingOccupant, startAddOccupant ] = useTransition();
  const unitSchema = useMemo(() => createUnitSchema(tower.floorCount), [ tower.floorCount ]);

  useEffect(() => {
    if (!addLabelOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!addLabelMenuRef.current?.contains(event.target as Node)) setAddLabelOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAddLabelOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [ addLabelOpen ]);

  const isContractActive = (contract: ResidentContract) => {
    if (contract.actualEndDate) return false;
    if (!contract.endDate) return true;
    return contract.endDate >= new Date().toISOString().slice(0, 10);
  };

  const activeResidents = residents.filter((r) => isContractActive(r.contract));
  const pastResidents = residents.filter((r) => !isContractActive(r.contract));
  const activeOwners = owners.filter((o) => !o.ownerUnit.soldOn);
  const pastOwners = owners.filter((o) => o.ownerUnit.soldOn);

  const formatDate = (value?: string) =>
    value ? format.dateTime(new Date(value), { dateStyle: "medium" }) : "—";

  const formatCurrency = (value: number) =>
    format.number(value, { style: "currency", currency: "COP", maximumFractionDigits: 0 });

  const handleTransferOwnership = (values: TransferOwnershipFormValues) => {
    if (!transferOwnerUnitId) return;
    setTransferError(undefined);
    startTransfer(async () => {
      const formData = new FormData();
      formData.set("documentTypeId", values.documentTypeId);
      formData.set("documentNumber", values.documentNumber);

      const result = await transferOwnershipAction(unit.id, transferOwnerUnitId, formData);
      if (result.error) {
        setTransferError({ code: result.error, fields: result.fields });
        return;
      }

      setTransferOwnerUnitId(null);
      router.refresh();
    });
  };

  const handleUpdateUnit = (values: CreateUnitFormValues) => {
    setEditError(undefined);
    startEdit(async () => {
      const formData = new FormData();
      formData.set("number", values.number);
      formData.set("floor", String(values.floor));
      formData.set("unitTypeId", values.unitTypeId);
      if (values.areaM2) formData.set("areaM2", String(values.areaM2));

      const result = await updateUnitAction(unit.id, tower.floorCount, formData);
      if (result.error) {
        setEditError({ error: result.error, errorCode: result.errorCode });
        return;
      }

      setUnit(result.unit);
      setEditOpen(false);
      router.refresh();
    });
  };

  const updateLabels = (nextIds: string[]) => {
    setSelectedLabelIds(nextIds);
    setLabelError(undefined);
    startSaveLabels(async () => {
      const result = await setUnitLabelsAction(unit.id, nextIds);
      if (result.error) {
        setLabelError(result.error);
        return;
      }
      setLabels(allLabels.filter((label) => nextIds.includes(label.id)));
    });
  };

  const labelName = (label: UnitLabel) =>
    label.code && tLabelNames.has(label.code) ? tLabelNames(label.code) : label.name;

  const handleAddOccupant = (values: AddResidentOccupantFormValues) => {
    if (!addOccupantContractId) return;
    setAddOccupantError(undefined);
    startAddOccupant(async () => {
      const formData = new FormData();
      formData.set("firstName", values.firstName);
      formData.set("lastName", values.lastName);
      formData.set("documentTypeId", values.documentTypeId);
      formData.set("documentNumber", values.documentNumber);
      if (values.phone) formData.set("phone", values.phone);
      if (values.email) formData.set("email", values.email);
      formData.set("isMinor", String(addOccupantIsMinor));

      const result = await addResidentOccupantAction(addOccupantContractId, formData);
      if (result.error) {
        setAddOccupantError({ code: result.error, fields: result.fields });
        return;
      }

      setAddOccupantContractId(null);
      setAddOccupantIsMinor(false);
      router.refresh();
    });
  };

  const hasFloorCount = Boolean(tower.floorCount && tower.floorCount > 0);

  const editFields: DynamicFieldConfig<CreateUnitFormValues>[] = [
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

  const transferFields: DynamicFieldConfig<TransferOwnershipFormValues>[] = [
    {
      name: "documentTypeId",
      label: t("unitDetail.transferOwnershipForm.documentTypeLabel"),
      placeholder: t("unitDetail.transferOwnershipForm.documentTypePlaceholder"),
      type: "select",
      icon: <Icon name="badge-check" size={18} strokeWidth={1.75} />,
      options: documentTypes.map((docType) => ({
        value: docType.id,
        label:
          docType.code && t.has(`unitDetail.transferOwnershipForm.documentTypes.${docType.code}`)
            ? t(`unitDetail.transferOwnershipForm.documentTypes.${docType.code}`)
            : docType.name,
      })),
    },
    {
      name: "documentNumber",
      label: t("unitDetail.transferOwnershipForm.documentNumberLabel"),
      placeholder: t("unitDetail.transferOwnershipForm.documentNumberPlaceholder"),
      type: "text",
      icon: <Icon name="hash" size={18} strokeWidth={1.75} />,
    },
  ];

  const addOccupantFields: DynamicFieldConfig<AddResidentOccupantFormValues>[] = [
    {
      name: "firstName",
      label: t("unitDetail.addOccupantForm.firstNameLabel"),
      placeholder: t("unitDetail.addOccupantForm.firstNamePlaceholder"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
    },
    {
      name: "lastName",
      label: t("unitDetail.addOccupantForm.lastNameLabel"),
      placeholder: t("unitDetail.addOccupantForm.lastNamePlaceholder"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
    },
    {
      name: "documentTypeId",
      label: t("unitDetail.addOccupantForm.documentTypeLabel"),
      placeholder: t("unitDetail.addOccupantForm.documentTypePlaceholder"),
      type: "select",
      icon: <Icon name="badge-check" size={18} strokeWidth={1.75} />,
      options: documentTypes.map((docType) => ({
        value: docType.id,
        label:
          docType.code && t.has(`unitDetail.transferOwnershipForm.documentTypes.${docType.code}`)
            ? t(`unitDetail.transferOwnershipForm.documentTypes.${docType.code}`)
            : docType.name,
      })),
    },
    {
      name: "documentNumber",
      label: t("unitDetail.addOccupantForm.documentNumberLabel"),
      placeholder: t("unitDetail.addOccupantForm.documentNumberPlaceholder"),
      type: "text",
      icon: <Icon name="hash" size={18} strokeWidth={1.75} />,
    },
    {
      name: "phone",
      label: t("unitDetail.addOccupantForm.phoneLabel"),
      type: "tel",
      icon: <Icon name="phone" size={18} strokeWidth={1.75} />,
    },
    {
      name: "email",
      label: t("unitDetail.addOccupantForm.emailLabel"),
      type: "email",
      icon: <Icon name="mail" size={18} strokeWidth={1.75} />,
    },
  ];

  const SECTIONS: { key: SectionKey; label: string; count: number }[] = [
    { key: "residents", label: t("unitDetail.tabs.residents"), count: residents.length },
    { key: "owners", label: t("unitDetail.tabs.owners"), count: owners.length },
    { key: "invoices", label: t("unitDetail.tabs.invoices"), count: invoices.length },
    { key: "reservations", label: t("unitDetail.tabs.reservations"), count: reservations.length },
  ];

  return (
    <div>
      <PageHeader
        backHref={`/admin/structure/${tower.id}`}
        backLabel={t("backToUnits")}
        icon={<Icon name={isVacant ? "door-open" : "door-closed"} size={28} strokeWidth={1.75} />}
        title={t("unitLabel", { number: unit.number })}
        badge={
          <StatusPill tone={isVacant ? "neutral" : "normal"}>
            {isVacant ? t("badges.vacant") : t("badges.occupied")}
          </StatusPill>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1">
              <Icon name="building-2" size={13} strokeWidth={2} />
              {t("towerLabel", { number: tower.name })}
            </span>
            <span className="flex items-center gap-1">
              <Icon name="layers" size={13} strokeWidth={2} />
              {t("floorLabel", { floor: unit.floor })}
            </span>
            {unitTypeName && (
              <span className="flex items-center gap-1">
                <Icon name="tag" size={13} strokeWidth={2} />
                {unitTypeName}
              </span>
            )}
          </span>
        }
        stats={[
          { icon: <Icon name="users" size={22} strokeWidth={1.75} />, value: activeResidents.length, label: t("stats.residents") },
          { icon: <Icon name="key-round" size={22} strokeWidth={1.75} />, value: activeOwners.length, label: t("unitDetail.owners") },
          {
            icon: <Icon name="square-parking" size={22} strokeWidth={1.75} />,
            value: hasParkingSpot ? t("stats.yes") : t("stats.no"),
            label: t("stats.parking"),
          },
          { icon: <Icon name="car" size={22} strokeWidth={1.75} />, value: vehicleCount, label: t("stats.vehicles") },
        ]}
        action={
          canUpdate && (
            <RowActionButton icon="pencil" onClick={() => setEditOpen(true)}>
              {t("unitForm.editUnit")}
            </RowActionButton>
          )
        }
      />

      <DataPanel>
        <section className="mb-5 rounded-2xl bg-surface-1/70 px-4 py-3" aria-labelledby="unit-labels-heading">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 id="unit-labels-heading" className="mr-1 text-sm font-semibold text-brand-900">{t("unitDetail.labels.title")}</h2>
            {labels.map((label) => (
              <span key={label.id} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-brand-900" style={{ backgroundColor: `${label.color}1f`, boxShadow: `inset 0 0 0 1px ${label.color}55` }}>
                <span className="max-w-44 truncate">{labelName(label)}</span>
                {canUpdate && (
                  <button type="button" aria-label={t("unitDetail.labels.remove", { name: labelName(label) })} disabled={isSavingLabels} onClick={() => updateLabels(selectedLabelIds.filter((id) => id !== label.id))} className="rounded-full p-0.5 opacity-70 transition hover:bg-black/10 hover:opacity-100 disabled:opacity-50">
                    <Icon name="x" size={12} strokeWidth={2} />
                  </button>
                )}
              </span>
            ))}
            {canUpdate && allLabels.some((label) => !selectedLabelIds.includes(label.id)) && (
              <div className="relative" ref={addLabelMenuRef}>
                <button type="button" aria-expanded={addLabelOpen} onClick={() => setAddLabelOpen((open) => !open)} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-brand-700 transition hover:bg-brand-50">
                  <Icon name="plus" size={13} strokeWidth={2} />{t("unitDetail.labels.add")}
                </button>
                <AnimatePresence>
                  {addLabelOpen && (
                    <motion.div
                      key="unit-label-options"
                      initial={{ opacity: 0, y: -5, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -5, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: [ 0.22, 1, 0.36, 1 ] }}
                      role="listbox"
                      aria-label={t("unitDetail.labels.add")}
                      className="absolute top-full left-0 z-30 mt-1 max-h-56 min-w-52 overflow-y-auto rounded-xl border border-border bg-surface-0 p-1.5 shadow-[0_14px_32px_rgba(46,94,112,0.16)]"
                    >
                    {allLabels.filter((label) => !selectedLabelIds.includes(label.id)).map((label) => (
                      <button key={label.id} type="button" role="option" aria-selected="false" disabled={isSavingLabels} onClick={() => { updateLabels([ ...selectedLabelIds, label.id ]); setAddLabelOpen(false); }} className="block w-full truncate rounded-lg px-3 py-2 text-left text-sm text-text-primary hover:bg-brand-50 disabled:opacity-50">
                        {labelName(label)}
                      </button>
                    ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
            {labels.length === 0 && !canUpdate && <p className="text-xs text-text-secondary">{t("unitDetail.labels.empty")}</p>}
          </div>
          {labelError && <p role="alert" className="mt-2 text-sm text-text-danger">{t(`form.errors.${labelError}`)}</p>}
        </section>

        <div className="flex flex-wrap gap-2" role="tablist">
          {SECTIONS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={section === tab.key}
              onClick={() => setSection(tab.key)}
              className={cn(
                "flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors duration-150",
                section === tab.key
                  ? "bg-brand-50 font-semibold text-brand-900 ring-1 ring-brand-200/60"
                  : "font-medium text-text-secondary hover:bg-surface-1 hover:text-text-primary"
              )}
            >
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                    section === tab.key ? "btn-gradient text-white" : "bg-surface-2 text-text-secondary"
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="mt-6"
          >
            {section === "residents" && (
              <ResidentsSection
                activeResidents={activeResidents}
                pastResidents={pastResidents}
                formatDate={formatDate}
                t={t}
                onAddOccupant={canUpdate ? (contractId) => setAddOccupantContractId(contractId) : undefined}
              />
            )}
            {section === "owners" && (
              <OwnersSection
                activeOwners={activeOwners}
                pastOwners={pastOwners}
                formatDate={formatDate}
                t={t}
                onTransferOwnership={(ownerUnitId) => setTransferOwnerUnitId(ownerUnitId)}
              />
            )}
            {section === "invoices" && (
              <InvoicesSection invoices={invoices} formatDate={formatDate} formatCurrency={formatCurrency} t={t} />
            )}
            {section === "reservations" && (
              <ReservationsSection reservations={reservations} formatDate={formatDate} t={t} />
            )}
          </motion.div>
        </AnimatePresence>
      </DataPanel>

      <Modal
        open={transferOwnerUnitId !== null}
        onClose={() => setTransferOwnerUnitId(null)}
        title={t("unitDetail.transferOwnership")}
        description={t("unitDetail.transferOwnershipDescription")}
        icon={<Icon name="repeat" size={20} strokeWidth={1.75} />}
      >
        <div className="mb-5 rounded-element bg-surface-1 p-4">
          <h3 className="mb-3 font-semibold text-brand-900">{t("unitDetail.labels.title")}</h3>
          <div className="flex flex-wrap gap-2">
            {allLabels.map((label) => {
              const checked = selectedLabelIds.includes(label.id);
              return (
                <button key={label.id} type="button" aria-pressed={checked} disabled={isSavingLabels} onClick={() => setSelectedLabelIds(checked ? selectedLabelIds.filter((id) => id !== label.id) : [ ...selectedLabelIds, label.id ])} className={cn("rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors", checked ? "bg-brand-50 text-brand-900 ring-brand-300" : "bg-surface-0 text-text-secondary ring-border hover:bg-surface-2")}>
                  {checked ? "✓ " : "+ "}{labelName(label)}
                </button>
              );
            })}
          </div>
          {labelError && <p role="alert" className="mt-2 text-sm text-text-danger">{t(`form.errors.${labelError}`)}</p>}
        </div>
        <DynamicForm
          fields={transferFields}
          schema={transferOwnershipSchema}
          onSubmit={handleTransferOwnership}
          translateError={(message) => t(`unitDetail.transferOwnershipForm.validation.${message}`)}
          submitLabel={t("unitDetail.transferOwnershipSubmit")}
          submittingLabel={t("unitDetail.transferOwnershipSubmitting")}
          pending={isTransferring}
          formError={
            transferError
              ? transferError.fields?.length
                ? t("unitDetail.transferOwnershipErrorFields", {
                    fields: transferError.fields.join(", "),
                  })
                : t(`unitDetail.transferOwnershipForm.errors.${transferError.code}`)
              : undefined
          }
        />
      </Modal>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t("unitForm.editUnit")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={editFields}
          schema={unitSchema}
          onSubmit={handleUpdateUnit}
          translateError={(message) => t(`unitForm.validation.${message}`)}
          submitLabel={t("unitForm.saveChanges")}
          submittingLabel={t("unitForm.submitting")}
          pending={isEditing || isSavingLabels}
          formError={editError
            ? t.has(`unitForm.errors.${editError.errorCode ?? editError.error}`)
              ? t(`unitForm.errors.${editError.errorCode ?? editError.error}`)
              : t(`unitForm.errors.${editError.error}`)
            : undefined}
          defaultValues={{
            number: unit.number,
            floor: String(unit.floor),
            unitTypeId: unit.unitTypeId,
            areaM2: unit.areaM2 ? String(unit.areaM2) : undefined,
          }}
        />
      </Modal>

      <Modal
        open={addOccupantContractId !== null}
        onClose={() => {
          setAddOccupantContractId(null);
          setAddOccupantIsMinor(false);
        }}
        title={t("unitDetail.addOccupant")}
        description={t("unitDetail.addOccupantDescription")}
        icon={<Icon name="user-plus" size={20} strokeWidth={1.75} />}
      >
        <div className="mb-4 flex items-center justify-between gap-3 rounded-element px-2 py-2.5 ring-1 ring-border/60">
          <p className="text-sm font-medium text-text-primary">{t("unitDetail.addOccupantForm.isMinorLabel")}</p>
          <Switch
            checked={addOccupantIsMinor}
            onChange={setAddOccupantIsMinor}
            label={t("unitDetail.addOccupantForm.isMinorLabel")}
          />
        </div>
        <DynamicForm
          fields={addOccupantFields}
          schema={addResidentOccupantSchema}
          onSubmit={handleAddOccupant}
          translateError={(message) => t(`unitDetail.addOccupantForm.validation.${message}`)}
          submitLabel={t("unitDetail.addOccupantForm.submit")}
          submittingLabel={t("unitDetail.addOccupantForm.submitting")}
          pending={isAddingOccupant}
          formError={
            addOccupantError
              ? addOccupantError.fields?.length
                ? t("unitDetail.addOccupantErrorFields", { fields: addOccupantError.fields.join(", ") })
                : t(`unitDetail.addOccupantForm.errors.${addOccupantError.code}`)
              : undefined
          }
        />
      </Modal>
    </div>
  );
}

/** Non-clickable variant of the shared table row. */
const staticRowClass = cn(tableRowClass, "cursor-default");

function SectionHeading({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="-mb-2 flex flex-wrap items-center justify-between gap-3">
      <h3 className="font-heading text-lg font-bold text-brand-900">{title}</h3>
      {action}
    </div>
  );
}

function ContactCell({ phone, email }: { phone?: string; email?: string }) {
  if (!phone && !email) return <span className="text-text-secondary">—</span>;

  return (
    <div className="flex flex-col gap-2 text-sm text-text-primary">
      {phone && (
        <span className="flex items-center gap-3">
          <Icon name="phone" size={17} strokeWidth={1.75} className="text-brand-700" />
          {phone}
        </span>
      )}
      {email && (
        <span className="flex items-center gap-3">
          <Icon name="mail" size={17} strokeWidth={1.75} className="text-brand-700" />
          <span className="truncate">{email}</span>
        </span>
      )}
    </div>
  );
}

function ResidentsSection({
  activeResidents,
  pastResidents,
  formatDate,
  t,
  onAddOccupant,
}: {
  activeResidents: ResidentEntry[];
  pastResidents: ResidentEntry[];
  formatDate: (value?: string) => string;
  t: ReturnType<typeof useTranslations>;
  onAddOccupant?: (residentContractId: string) => void;
}) {
  if (activeResidents.length === 0 && pastResidents.length === 0) {
    return <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("unitDetail.empty.residents")} surface="element" />;
  }

  // Almost always exactly one active contract for a unit — this just picks
  // the most recently started one as the target when more than one somehow
  // overlaps, rather than showing a picker for an edge case that's rare in
  // practice.
  const targetContractId = [ ...activeResidents ]
    .sort((a, b) => b.contract.startDate.localeCompare(a.contract.startDate))[ 0 ]?.contract.id;

  return (
    <div className="flex flex-col gap-8">
      {activeResidents.length > 0 && (
        <PersonList
          title={t("unitDetail.currentResidents")}
          t={t}
          action={
            onAddOccupant && targetContractId ? (
              <RowActionButton icon="user-plus" onClick={() => onAddOccupant(targetContractId)}>
                {t("unitDetail.addOccupant")}
              </RowActionButton>
            ) : undefined
          }
          rows={activeResidents.map(({ contract, occupant, person }) => ({
            key: occupant.id,
            name: personName(person, t("unitDetail.unknownPerson")),
            phone: person?.phone,
            email: person?.email,
            meta: contract.endDate
              ? t("unitDetail.residencyRange", {
                  from: formatDate(contract.startDate),
                  to: formatDate(contract.endDate),
                })
              : t("unitDetail.movedInOn", { date: formatDate(contract.startDate) }),
            badge: occupant.isMinor
              ? { label: t("unitDetail.minor"), tone: "attention" as const }
              : occupant.isPrimary
                ? { label: t("unitDetail.primaryTenant"), tone: "info" as const }
                : undefined,
          }))}
        />
      )}
      {pastResidents.length > 0 && (
        <PersonList
          title={t("unitDetail.pastResidents")}
          t={t}
          muted
          rows={pastResidents.map(({ contract, occupant, person }) => ({
            key: occupant.id,
            name: personName(person, t("unitDetail.unknownPerson")),
            phone: person?.phone,
            email: person?.email,
            meta: t("unitDetail.residencyRange", {
              from: formatDate(contract.startDate),
              to: formatDate(contract.actualEndDate ?? contract.endDate),
            }),
          }))}
        />
      )}
    </div>
  );
}

function OwnersSection({
  activeOwners,
  pastOwners,
  formatDate,
  t,
  onTransferOwnership,
}: {
  activeOwners: OwnerEntry[];
  pastOwners: OwnerEntry[];
  formatDate: (value?: string) => string;
  t: ReturnType<typeof useTranslations>;
  onTransferOwnership: (ownerUnitId: string) => void;
}) {
  if (activeOwners.length === 0 && pastOwners.length === 0) {
    return <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("unitDetail.empty.owners")} surface="element" />;
  }

  return (
    <div className="flex flex-col gap-8">
      {activeOwners.length > 0 && (
        <PersonList
          title={t("unitDetail.currentOwners")}
          t={t}
          action={
            <RowActionButton icon="repeat" tone="danger" onClick={() => onTransferOwnership(activeOwners[ 0 ].ownerUnit.id)}>
              {t("unitDetail.transferOwnership")}
            </RowActionButton>
          }
          rows={activeOwners.map(({ ownerUnit, person }) => ({
            key: ownerUnit.id,
            name: personName(person, t("unitDetail.unknownPerson")),
            phone: person?.phone,
            email: person?.email,
            meta: t("unitDetail.acquiredOn", { date: formatDate(ownerUnit.acquiredOn) }),
          }))}
        />
      )}
      {pastOwners.length > 0 && (
        <PersonList
          title={t("unitDetail.pastOwners")}
          t={t}
          muted
          rows={pastOwners.map(({ ownerUnit, person }) => ({
            key: ownerUnit.id,
            name: personName(person, t("unitDetail.unknownPerson")),
            phone: person?.phone,
            email: person?.email,
            meta: t("unitDetail.ownershipRange", {
              from: formatDate(ownerUnit.acquiredOn),
              to: formatDate(ownerUnit.soldOn),
            }),
          }))}
        />
      )}
    </div>
  );
}

function PersonList({
  title,
  rows,
  t,
  muted = false,
  action,
}: {
  title: string;
  rows: {
    key: string;
    name: string;
    phone?: string;
    email?: string;
    meta: string;
    badge?: { label: string; tone: "attention" | "info" };
  }[];
  t: ReturnType<typeof useTranslations>;
  muted?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <div>
      <SectionHeading title={title} action={action} />
      <TableShell className={cn(muted && "opacity-70")}>
        <thead>
          <tr className={tableHeadRowClass}>
            <Th>{t("unitDetail.columns.name")}</Th>
            <Th>{t("unitDetail.columns.contact")}</Th>
            <Th align="right">{t("unitDetail.columns.period")}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className={staticRowClass}>
              <td className={tableCellClass}>
                <div className="flex items-center gap-4">
                  <Avatar name={row.name} size={48} />
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold text-brand-900">{row.name}</p>
                    {row.badge && (
                      <div className="mt-1.5">
                        <StatusPill tone={row.badge.tone}>{row.badge.label}</StatusPill>
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td className={tableCellClass}>
                <ContactCell phone={row.phone} email={row.email} />
              </td>
              <td className={cn(tableCellClass, "text-right text-sm text-text-secondary")}>{row.meta}</td>
            </tr>
          ))}
        </tbody>
      </TableShell>
    </div>
  );
}

function InvoicesSection({
  invoices,
  formatDate,
  formatCurrency,
  t,
}: {
  invoices: InvoiceWithPayments[];
  formatDate: (value?: string) => string;
  formatCurrency: (value: number) => string;
  t: ReturnType<typeof useTranslations>;
}) {
  if (invoices.length === 0) {
    return <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("unitDetail.empty.invoices")} surface="element" />;
  }

  const sorted = [ ...invoices ].sort(
    (a, b) => new Date(b.invoice.dueOn).getTime() - new Date(a.invoice.dueOn).getTime()
  );

  return (
    <TableShell className="mt-0!">
      <thead>
        <tr className={tableHeadRowClass}>
          <Th>{t("unitDetail.columns.concept")}</Th>
          <Th>{t("unitDetail.columns.status")}</Th>
          <Th align="right">{t("unitDetail.columns.amount")}</Th>
        </tr>
      </thead>
      <tbody>
        {sorted.map(({ invoice, payments }) => {
          const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);
          return (
            <tr key={invoice.id} className={staticRowClass}>
              <td className={tableCellClass}>
                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                    <Icon name="receipt" size={19} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-brand-900">{invoice.description}</p>
                    <p className="mt-0.5 text-sm font-normal text-text-secondary">
                      {t("unitDetail.dueOn", { date: formatDate(invoice.dueOn) })}
                    </p>
                    {payments.length > 0 && (
                      <div className="mt-2.5 flex flex-col gap-1.5">
                        {payments.map((payment) => (
                          <div key={payment.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
                            <span className="flex items-center gap-1.5">
                              <Icon name="check-circle-2" size={12} strokeWidth={2} className="text-state-normal-text" />
                              {formatDate(payment.paidAt)}
                              {payment.paymentMethod && ` · ${t(`unitDetail.paymentMethod.${payment.paymentMethod}`)}`}
                            </span>
                            <span className="font-medium text-text-primary">{formatCurrency(payment.amount)}</span>
                          </div>
                        ))}
                        {totalPaid < invoice.amount && (
                          <p className="text-xs font-medium text-state-attention-text">
                            {t("unitDetail.remaining", { amount: formatCurrency(invoice.amount - totalPaid) })}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td className={tableCellClass}>
                <StatusPill tone={INVOICE_STATUS_TONE[ invoice.status ]}>
                  {t(`unitDetail.invoiceStatus.${invoice.status}`)}
                </StatusPill>
              </td>
              <td className={cn(tableCellClass, "text-right text-base font-bold whitespace-nowrap text-text-primary")}>
                {formatCurrency(invoice.amount)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </TableShell>
  );
}

function ReservationsSection({
  reservations,
  formatDate,
  t,
}: {
  reservations: ReservationEntry[];
  formatDate: (value?: string) => string;
  t: ReturnType<typeof useTranslations>;
}) {
  const { timeRange } = useTimeFormat();
  if (reservations.length === 0) {
    return <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("unitDetail.empty.reservations")} surface="element" />;
  }

  const sorted = [ ...reservations ].sort(
    (a, b) =>
      new Date(b.reservation.reservationDate).getTime() -
      new Date(a.reservation.reservationDate).getTime()
  );

  return (
    <TableShell className="mt-0!">
      <thead>
        <tr className={tableHeadRowClass}>
          <Th>{t("unitDetail.columns.area")}</Th>
          <Th>{t("unitDetail.columns.schedule")}</Th>
          <Th>{t("unitDetail.columns.status")}</Th>
        </tr>
      </thead>
      <tbody>
        {sorted.map(({ reservation, commonAreaName }) => (
          <tr key={reservation.id} className={staticRowClass}>
            <td className={tableCellClass}>
              <div className="flex items-center gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                  <Icon name="calendar" size={19} strokeWidth={1.75} />
                </span>
                <p className="text-base font-semibold text-brand-900">
                  {commonAreaName ?? t("unitDetail.unknownArea")}
                </p>
              </div>
            </td>
            <td className={cn(tableCellClass, "text-sm text-text-secondary")}>
              {formatDate(reservation.reservationDate)} · {timeRange(reservation.startTime, reservation.endTime)}
            </td>
            <td className={tableCellClass}>
              <StatusPill tone={RESERVATION_STATUS_TONE[ reservation.status ]}>
                {t(`unitDetail.reservationStatus.${reservation.status}`)}
              </StatusPill>
            </td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}
