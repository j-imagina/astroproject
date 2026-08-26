"use client";

import { useMemo, useState, useTransition } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations, useFormatter } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { transferOwnershipAction, updateUnitAction, addResidentOccupantAction } from "../../actions";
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

const TONE_TEXT_CLASSES = {
  brand: "text-brand-700",
  secondary: "text-secondary-700",
  normal: "text-state-normal-text",
  attention: "text-state-attention-text",
  urgent: "text-state-urgent-text",
  neutral: "text-text-secondary",
} as const;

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
}) {
  const t = useTranslations("StructurePage");
  const format = useFormatter();
  const router = useRouter();
  const [ unit, setUnit ] = useState<Unit>(initialUnit);
  const [ section, setSection ] = useState<SectionKey>("residents");
  const [ transferOwnerUnitId, setTransferOwnerUnitId ] = useState<string | null>(null);
  const [ transferError, setTransferError ] = useState<
    { code: ApiErrorCode; fields?: string[] } | undefined
  >();
  const [ isTransferring, startTransfer ] = useTransition();
  const [ editOpen, setEditOpen ] = useState(false);
  const [ editError, setEditError ] = useState<ApiErrorCode | undefined>();
  const [ isEditing, startEdit ] = useTransition();
  const [ addOccupantContractId, setAddOccupantContractId ] = useState<string | null>(null);
  const [ addOccupantIsMinor, setAddOccupantIsMinor ] = useState(false);
  const [ addOccupantError, setAddOccupantError ] = useState<
    { code: ApiErrorCode; fields?: string[] } | undefined
  >();
  const [ isAddingOccupant, startAddOccupant ] = useTransition();
  const unitSchema = useMemo(() => createUnitSchema(tower.floorCount), [ tower.floorCount ]);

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
        setEditError(result.error);
        return;
      }

      setUnit(result.unit);
      setEditOpen(false);
      router.refresh();
    });
  };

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
      <Link
        href={`/admin/structure/${tower.id}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("backToUnits")}
      </Link>

      <div className="mt-4 flex items-center justify-between gap-4 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-4 ring-brand-500/10">
            <Icon name={isVacant ? "door-open" : "door-closed"} size={26} strokeWidth={1.75} />
          </span>
          <div>
            <h1 className="font-heading text-2xl font-bold text-text-primary">
              {t("unitLabel", { number: unit.number })}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-text-secondary">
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
            </p>
          </div>
        </div>
        {canUpdate && (
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="flex items-center gap-1.5 rounded-pill border border-secondary-500/30 bg-surface-0 px-3.5 py-2 text-sm font-medium text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:border-secondary-500"
          >
            <Icon name="pencil" size={14} strokeWidth={1.75} />
            {t("unitForm.editUnit")}
          </button>
        )}
      </div>

      <div className="mt-6 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatPill icon="users" label={t("stats.residents")} value={String(activeResidents.length)} tone="brand" />
          <StatPill icon="key-round" label={t("unitDetail.owners")} value={String(activeOwners.length)} tone="secondary" />
          <StatPill
            icon="square-parking"
            label={t("stats.parking")}
            value={hasParkingSpot ? t("stats.yes") : t("stats.no")}
            tone="secondary"
          />
          <StatPill icon="car" label={t("stats.vehicles")} value={String(vehicleCount)} tone="brand" />
        </div>
      </div>

      <div className="mt-6 rounded-card bg-surface-0 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex flex-wrap gap-1.5 border-b border-border/60 px-5 pt-4">
          {SECTIONS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={cn(
                "relative flex items-center gap-2 px-3 py-2.5 text-sm font-medium transition-colors",
                section === tab.key ? "text-brand-700" : "text-text-secondary hover:text-text-primary"
              )}
            >
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-pill px-1 text-[10px] font-bold",
                    section === tab.key ? "bg-brand-500 text-white" : "bg-surface-1 text-text-secondary"
                  )}
                >
                  {tab.count}
                </span>
              )}
              {section === tab.key && (
                <motion.span
                  layoutId="unit-detail-tab-underline"
                  className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand-500"
                  transition={{ duration: 0.2, ease: [ 0.22, 1, 0.36, 1 ] }}
                />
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
            className="p-5"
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
      </div>

      <Modal
        open={transferOwnerUnitId !== null}
        onClose={() => setTransferOwnerUnitId(null)}
        title={t("unitDetail.transferOwnership")}
        description={t("unitDetail.transferOwnershipDescription")}
        icon={<Icon name="repeat" size={20} strokeWidth={1.75} />}
      >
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
          pending={isEditing}
          formError={editError ? t(`form.errors.${editError}`) : undefined}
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

function StatPill({
  icon,
  label,
  value,
  tone,
}: {
  icon: Parameters<typeof Icon>[ 0 ][ "name" ];
  label: string;
  value: string;
  tone: "brand" | "secondary";
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-element px-2 py-2">
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60",
          tone === "brand" ? "text-brand-700" : "text-secondary-700"
        )}
      >
        <Icon name={icon} size={16} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className={cn("text-sm font-bold", tone === "brand" ? "text-brand-700" : "text-secondary-700")}>
          {value}
        </p>
        <p className="truncate text-[11px] font-medium text-text-secondary">{label}</p>
      </div>
    </div>
  );
}

function SectionHeading({
  title,
  tone = "brand",
  action,
}: {
  title: string;
  tone?: "brand" | "secondary";
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2.5">
      <div className="flex items-center gap-2.5">
        <span className={cn("h-5 w-1 rounded-full", tone === "brand" ? "bg-brand-500" : "bg-secondary-500")} aria-hidden />
        <h3 className="font-heading text-base font-bold text-text-primary">{title}</h3>
      </div>
      {action}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Icon name="inbox" size={22} strokeWidth={1.5} className="text-text-secondary" />
      <p className="text-sm font-medium text-text-secondary">{message}</p>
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
    return <EmptyState message={t("unitDetail.empty.residents")} />;
  }

  // Almost always exactly one active contract for a unit — this just picks
  // the most recently started one as the target when more than one somehow
  // overlaps, rather than showing a picker for an edge case that's rare in
  // practice.
  const targetContractId = [ ...activeResidents ]
    .sort((a, b) => b.contract.startDate.localeCompare(a.contract.startDate))[ 0 ]?.contract.id;

  return (
    <div className="flex flex-col gap-6">
      {activeResidents.length > 0 && (
        <PersonList
          title={t("unitDetail.currentResidents")}
          accent="brand"
          action={
            onAddOccupant && targetContractId ? (
              <button
                type="button"
                onClick={() => onAddOccupant(targetContractId)}
                className="flex items-center gap-1.5 rounded-pill border border-brand-500/30 bg-surface-0 px-3 py-1.5 text-xs font-medium text-brand-700 transition-colors duration-150 hover:bg-brand-50 hover:border-brand-500"
              >
                <Icon name="user-plus" size={13} strokeWidth={1.75} />
                {t("unitDetail.addOccupant")}
              </button>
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
                ? { label: t("unitDetail.primaryTenant"), tone: "secondary" as const }
                : undefined,
          }))}
        />
      )}
      {pastResidents.length > 0 && (
        <PersonList
          title={t("unitDetail.pastResidents")}
          accent="neutral"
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
    return <EmptyState message={t("unitDetail.empty.owners")} />;
  }

  return (
    <div className="flex flex-col gap-6">
      {activeOwners.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <SectionHeading title={t("unitDetail.currentOwners")} tone="secondary" />
            <button
              type="button"
              onClick={() => onTransferOwnership(activeOwners[ 0 ].ownerUnit.id)}
              className="flex items-center gap-1.5 rounded-pill border border-secondary-500/30 px-3 py-1.5 text-xs font-medium text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:border-secondary-500"
            >
              <Icon name="repeat" size={13} strokeWidth={1.75} />
              {t("unitDetail.transferOwnership")}
            </button>
          </div>
          <ul className="flex flex-col gap-0.5">
            {activeOwners.map(({ ownerUnit, person }) => (
              <li key={ownerUnit.id}>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-secondary-700">
                      <Icon name="user" size={16} strokeWidth={1.75} />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-text-primary">
                        {personName(person, t("unitDetail.unknownPerson"))}
                      </p>
                      <p className="text-xs font-normal text-text-secondary">
                        {[ person?.phone, person?.email ].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs font-medium text-text-secondary">
                    {t("unitDetail.acquiredOn", { date: formatDate(ownerUnit.acquiredOn) })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {pastOwners.length > 0 && (
        <PersonList
          title={t("unitDetail.pastOwners")}
          accent="neutral"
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
  accent,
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
    badge?: { label: string; tone: "attention" | "secondary" };
  }[];
  accent: "brand" | "secondary" | "neutral";
  muted?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <div>
      <SectionHeading title={title} tone={accent === "secondary" ? "secondary" : "brand"} action={action} />
      <ul className={cn("flex flex-col gap-0.5", muted && "opacity-70")}>
        {rows.map((row) => (
          <li key={row.key}>
            <div className="group flex flex-wrap items-center justify-between gap-3 rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 transition-transform duration-150 group-hover:scale-105",
                    TONE_TEXT_CLASSES[ accent ]
                  )}
                >
                  <Icon name="user" size={16} strokeWidth={1.75} />
                </span>
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-text-primary">
                    {row.name}
                    {row.badge && <Badge tone={row.badge.tone}>{row.badge.label}</Badge>}
                  </p>
                  <p className="text-xs font-normal text-text-secondary">
                    {[ row.phone, row.email ].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
              </div>
              <p className="text-xs font-normal text-text-secondary">{row.meta}</p>
            </div>
          </li>
        ))}
      </ul>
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
    return <EmptyState message={t("unitDetail.empty.invoices")} />;
  }

  const sorted = [ ...invoices ].sort(
    (a, b) => new Date(b.invoice.dueOn).getTime() - new Date(a.invoice.dueOn).getTime()
  );

  return (
    <ul className="flex flex-col gap-0.5">
      {sorted.map(({ invoice, payments }) => {
        const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);
        return (
          <li key={invoice.id} className="rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60",
                    TONE_TEXT_CLASSES[ INVOICE_STATUS_TONE[ invoice.status ] ]
                  )}
                >
                  <Icon name="receipt" size={16} strokeWidth={1.75} />
                </span>
                <div>
                  <p className="text-sm font-medium text-text-primary">{invoice.description}</p>
                  <p className="text-xs font-normal text-text-secondary">
                    {t("unitDetail.dueOn", { date: formatDate(invoice.dueOn) })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={INVOICE_STATUS_TONE[ invoice.status ]}>
                  {t(`unitDetail.invoiceStatus.${invoice.status}`)}
                </Badge>
                <span className="text-sm font-bold text-text-primary">
                  {formatCurrency(invoice.amount)}
                </span>
              </div>
            </div>

            {payments.length > 0 && (
              <div className="mt-2 flex flex-col gap-1.5 pl-12">
                {payments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between text-xs text-text-secondary"
                  >
                    <span className="flex items-center gap-1.5">
                      <Icon name="check-circle-2" size={12} strokeWidth={2} className="text-state-normal-text" />
                      {formatDate(payment.paidAt)}
                      {payment.paymentMethod && ` · ${t(`unitDetail.paymentMethod.${payment.paymentMethod}`)}`}
                    </span>
                    <span className="font-medium text-text-primary">
                      {formatCurrency(payment.amount)}
                    </span>
                  </div>
                ))}
                {totalPaid < invoice.amount && (
                  <p className="text-xs font-medium text-state-attention-text">
                    {t("unitDetail.remaining", { amount: formatCurrency(invoice.amount - totalPaid) })}
                  </p>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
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
  if (reservations.length === 0) {
    return <EmptyState message={t("unitDetail.empty.reservations")} />;
  }

  const sorted = [ ...reservations ].sort(
    (a, b) =>
      new Date(b.reservation.reservationDate).getTime() -
      new Date(a.reservation.reservationDate).getTime()
  );

  return (
    <ul className="flex flex-col gap-0.5">
      {sorted.map(({ reservation, commonAreaName }) => (
        <li key={reservation.id}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60",
                  TONE_TEXT_CLASSES[ RESERVATION_STATUS_TONE[ reservation.status ] ]
                )}
              >
                <Icon name="calendar" size={16} strokeWidth={1.75} />
              </span>
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {commonAreaName ?? t("unitDetail.unknownArea")}
                </p>
                <p className="text-xs font-normal text-text-secondary">
                  {formatDate(reservation.reservationDate)} · {reservation.startTime}–{reservation.endTime}
                </p>
              </div>
            </div>
            <Badge tone={RESERVATION_STATUS_TONE[ reservation.status ]}>
              {t(`unitDetail.reservationStatus.${reservation.status}`)}
            </Badge>
          </div>
        </li>
      ))}
    </ul>
  );
}
