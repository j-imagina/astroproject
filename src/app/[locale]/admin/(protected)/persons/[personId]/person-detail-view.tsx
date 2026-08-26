"use client";

import { useState, useTransition } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { addPetAction, deletePetAction, updatePersonAction } from "../actions";
import { addPetSchema, editPersonSchema, type AddPetFormValues, type EditPersonFormValues } from "../validation";
import type {
  ApiErrorCode,
  CommonAreaReservation,
  DocumentType,
  Invoice,
  Payment,
  Person,
  PersonDirectoryEntry,
  PersonRole,
  Pet,
  PetType,
} from "@/lib/auth/types";

export type InvoiceWithPayments = { invoice: Invoice; payments: Payment[] };
export type ReservationEntry = { reservation: CommonAreaReservation; commonAreaName?: string };

const ROLE_TONE: Record<PersonRole, "brand" | "secondary"> = {
  owner: "secondary",
  resident: "brand",
  guard: "secondary",
  admin: "brand",
};

const ROLE_BADGE_TONE: Record<PersonRole, "teal" | "secondary" | "neutral" | "info"> = {
  owner: "teal",
  resident: "secondary",
  guard: "neutral",
  admin: "info",
};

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

type SectionKey = "roles" | "invoices" | "reservations" | "pets" | "guard";

export function PersonDetailView({
  person: initialPerson,
  entries,
  invoices,
  reservations,
  pets: initialPets,
  petTypes,
  canCreatePets,
  canDeletePets,
  documentTypes,
  canUpdatePerson,
  isGuard,
  guardId,
}: {
  person: Person;
  entries: PersonDirectoryEntry[];
  invoices: InvoiceWithPayments[];
  reservations: ReservationEntry[];
  pets: Pet[];
  petTypes: PetType[];
  /** UI-gating hints from GET /me/permissions (modules.pets) — a guard, for example, is read-only here. */
  canCreatePets: boolean;
  canDeletePets: boolean;
  documentTypes: DocumentType[];
  canUpdatePerson: boolean;
  /** Guards don't reserve, don't own pets, and aren't invoiced — those tabs are swapped for a Guards-section link. */
  isGuard: boolean;
  guardId?: string;
}) {
  const t = useTranslations("PersonsPage");
  const format = useFormatter();
  const [ person, setPerson ] = useState<Person>(initialPerson);
  const [ section, setSection ] = useState<SectionKey>("roles");
  const [ editPersonOpen, setEditPersonOpen ] = useState(false);
  const [ editPersonError, setEditPersonError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isEditingPerson, startEditPerson ] = useTransition();
  const [ pets, setPets ] = useState<Pet[]>(initialPets);
  const [ addPetOpen, setAddPetOpen ] = useState(false);
  const [ petFormError, setPetFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPetPending, startPetTransition ] = useTransition();

  const name = `${person.firstName} ${person.lastName}`.trim();
  const roleCounts = entries.reduce(
    (acc, entry) => ({ ...acc, [ entry.role ]: (acc[ entry.role ] ?? 0) + 1 }),
    {} as Partial<Record<PersonRole, number>>
  );

  const formatDate = (value?: string) =>
    value ? format.dateTime(new Date(value), { dateStyle: "medium" }) : "—";

  const formatCurrency = (value: number) =>
    format.number(value, { style: "currency", currency: "COP", maximumFractionDigits: 0 });

  const unitOptions = Array.from(
    new Map(
      entries
        .filter((entry) => entry.unitId)
        .map((entry) => [
          entry.unitId!,
          { value: entry.unitId!, label: [ entry.towerName, entry.unitNumber ].filter(Boolean).join(" · ") },
        ])
    ).values()
  );

  const handleUpdatePerson = (values: EditPersonFormValues) => {
    setEditPersonError(undefined);
    startEditPerson(async () => {
      const formData = new FormData();
      formData.set("firstName", values.firstName);
      formData.set("lastName", values.lastName);
      formData.set("documentTypeId", values.documentTypeId);
      formData.set("documentNumber", values.documentNumber);
      if (values.phone) formData.set("phone", values.phone);
      if (values.email) formData.set("email", values.email);

      const result = await updatePersonAction(person.id, formData);
      if (result.error || !result.person) {
        setEditPersonError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setPerson(result.person);
      setEditPersonOpen(false);
    });
  };

  const editPersonFields: DynamicFieldConfig<EditPersonFormValues>[] = [
    {
      name: "firstName",
      label: t("personForm.fieldNames.firstName"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
    },
    {
      name: "lastName",
      label: t("personForm.fieldNames.lastName"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
    },
    {
      name: "documentTypeId",
      label: t("personForm.documentTypeLabel"),
      placeholder: t("personForm.documentTypePlaceholder"),
      type: "select",
      icon: <Icon name="badge-check" size={18} strokeWidth={1.75} />,
      options: documentTypes.map((docType) => ({
        value: docType.id,
        label:
          docType.code && t.has(`personForm.documentTypes.${docType.code}`)
            ? t(`personForm.documentTypes.${docType.code}`)
            : docType.name,
      })),
    },
    {
      name: "documentNumber",
      label: t("personForm.documentNumberLabel"),
      placeholder: t("personForm.documentNumberPlaceholder"),
      type: "text",
      icon: <Icon name="hash" size={18} strokeWidth={1.75} />,
    },
    {
      name: "phone",
      label: t("detail.editPerson.phoneLabel"),
      type: "tel",
      icon: <Icon name="phone" size={18} strokeWidth={1.75} />,
    },
    {
      name: "email",
      label: t("detail.editPerson.emailLabel"),
      type: "email",
      icon: <Icon name="mail" size={18} strokeWidth={1.75} />,
    },
  ];

  const handleAddPet = (values: AddPetFormValues) => {
    setPetFormError(undefined);
    startPetTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      if (values.petTypeId) formData.set("petTypeId", values.petTypeId);
      if (values.unitId) formData.set("unitId", values.unitId);

      const result = await addPetAction(person.id, formData);
      if (result.error || !result.pet) {
        setPetFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setPets((prev) => [ ...prev, result.pet! ]);
      setAddPetOpen(false);
    });
  };

  const handleDeletePet = (petId: string) => {
    if (!window.confirm(t("detail.pets.confirmDelete"))) return;
    startPetTransition(async () => {
      const result = await deletePetAction(petId);
      if (result.error) return;
      setPets((prev) => prev.filter((pet) => pet.id !== petId));
    });
  };

  const petFields: DynamicFieldConfig<AddPetFormValues>[] = [
    {
      name: "name",
      label: t("detail.pets.form.nameLabel"),
      placeholder: t("detail.pets.form.namePlaceholder"),
      type: "text",
      icon: <Icon name="paw-print" size={18} strokeWidth={1.75} />,
    },
    {
      name: "petTypeId",
      label: t("detail.pets.form.typeLabel"),
      placeholder: t("detail.pets.form.typePlaceholder"),
      type: "select",
      icon: <Icon name="tag" size={18} strokeWidth={1.75} />,
      options: petTypes.map((petType) => ({ value: petType.id, label: petType.name })),
    },
    ...(unitOptions.length > 0
      ? [
          {
            name: "unitId" as const,
            label: t("detail.pets.form.unitLabel"),
            placeholder: t("detail.pets.form.unitPlaceholder"),
            type: "select" as const,
            icon: <Icon name="building-2" size={18} strokeWidth={1.75} />,
            options: unitOptions,
          },
        ]
      : []),
  ];

  const SECTIONS: { key: SectionKey; label: string; count: number }[] = isGuard
    ? [
        { key: "roles", label: t("detail.tabs.roles"), count: entries.length },
        { key: "guard", label: t("detail.tabs.guard"), count: 0 },
      ]
    : [
        { key: "roles", label: t("detail.tabs.roles"), count: entries.length },
        { key: "invoices", label: t("detail.tabs.invoices"), count: invoices.length },
        { key: "reservations", label: t("detail.tabs.reservations"), count: reservations.length },
        { key: "pets", label: t("detail.tabs.pets"), count: pets.length },
      ];

  return (
    <div>
      <Link
        href="/admin/persons"
        className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("detail.backToPersons")}
      </Link>

      <div className="mt-4 flex items-center justify-between gap-4 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex items-center gap-4 min-w-0">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-4 ring-brand-500/10">
            <Icon name="user" size={26} strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-heading text-2xl font-bold text-text-primary">{name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-text-secondary">
              {person.documentNumber && (
                <span className="flex items-center gap-1">
                  <Icon name="hash" size={13} strokeWidth={2} />
                  {person.documentNumber}
                </span>
              )}
              {person.phone && (
                <span className="flex items-center gap-1">
                  <Icon name="phone" size={13} strokeWidth={2} />
                  {person.phone}
                </span>
              )}
              {person.email && (
                <span className="flex items-center gap-1">
                  <Icon name="mail" size={13} strokeWidth={2} />
                  {person.email}
                </span>
              )}
            </p>
          </div>
        </div>
        {canUpdatePerson && (
          <button
            type="button"
            onClick={() => setEditPersonOpen(true)}
            className="flex shrink-0 items-center gap-1.5 rounded-pill border border-secondary-500/30 bg-surface-0 px-3.5 py-2 text-sm font-medium text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:border-secondary-500"
          >
            <Icon name="pencil" size={14} strokeWidth={1.75} />
            {t("detail.editPerson.title")}
          </button>
        )}
      </div>

      <div className="mt-6 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(ROLE_TONE) as PersonRole[])
            .filter((role) => roleCounts[ role ])
            .map((role) => (
              <Badge key={role} tone={ROLE_BADGE_TONE[ role ]}>
                {roleCounts[ role ]} × {t(`roles.${role}`)}
              </Badge>
            ))}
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
                  layoutId="person-detail-tab-underline"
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
            {section === "roles" && <RolesSection entries={entries} formatDate={formatDate} t={t} />}
            {section === "guard" && <GuardSection guardId={guardId} t={t} />}
            {section === "invoices" && (
              <InvoicesSection invoices={invoices} formatDate={formatDate} formatCurrency={formatCurrency} t={t} />
            )}
            {section === "reservations" && (
              <ReservationsSection reservations={reservations} formatDate={formatDate} t={t} />
            )}
            {section === "pets" && (
              <PetsSection
                pets={pets}
                petTypes={petTypes}
                unitOptions={unitOptions}
                onAdd={() => setAddPetOpen(true)}
                onDelete={handleDeletePet}
                canCreate={canCreatePets}
                canDelete={canDeletePets}
                t={t}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <Modal
        open={addPetOpen}
        onClose={() => setAddPetOpen(false)}
        title={t("detail.pets.addPet")}
        description={t("detail.pets.addPetDescription")}
        icon={<Icon name="paw-print" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={petFields}
          schema={addPetSchema}
          onSubmit={handleAddPet}
          translateError={(message) => t(`detail.pets.form.validation.${message}`)}
          submitLabel={t("detail.pets.form.submit")}
          submittingLabel={t("detail.pets.form.submitting")}
          pending={isPetPending}
          formError={
            petFormError
              ? petFormError.fields?.length
                ? t("form.errors.VALIDATION_ERROR_FIELDS", { fields: petFormError.fields.join(", ") })
                : t(`form.errors.${petFormError.code}`)
              : undefined
          }
        />
      </Modal>

      <Modal
        open={editPersonOpen}
        onClose={() => setEditPersonOpen(false)}
        title={t("detail.editPerson.title")}
        description={t("detail.editPerson.description")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={editPersonFields}
          schema={editPersonSchema}
          onSubmit={handleUpdatePerson}
          translateError={(message) => t(`personForm.validation.${message}`)}
          submitLabel={t("detail.editPerson.saveChanges")}
          submittingLabel={t("personForm.submitting")}
          pending={isEditingPerson}
          formError={
            editPersonError
              ? editPersonError.fields?.length
                ? t("personForm.errors.VALIDATION_ERROR_FIELDS", {
                    fields: editPersonError.fields
                      .map((field) =>
                        t.has(`personForm.fieldNames.${field}`) ? t(`personForm.fieldNames.${field}`) : field
                      )
                      .join(", "),
                  })
                : t(`personForm.errors.${editPersonError.code}`)
              : undefined
          }
          defaultValues={{
            firstName: person.firstName,
            lastName: person.lastName,
            documentTypeId: person.documentTypeId,
            documentNumber: person.documentNumber,
            phone: person.phone,
            email: person.email,
          }}
        />
      </Modal>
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

function RolesSection({
  entries,
  formatDate,
  t,
}: {
  entries: PersonDirectoryEntry[];
  formatDate: (value?: string) => string;
  t: ReturnType<typeof useTranslations>;
}) {
  if (entries.length === 0) {
    return <EmptyState message={t("detail.empty.roles")} />;
  }

  return (
    <ul className="flex flex-col gap-0.5">
      {entries.map((entry) => (
        <li key={`${entry.role}-${entry.unitId ?? "none"}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60",
                  TONE_TEXT_CLASSES[ ROLE_TONE[ entry.role ] ]
                )}
              >
                <Icon name={entry.role === "owner" ? "key-round" : entry.role === "guard" ? "shield-check" : entry.role === "admin" ? "user-check" : "user-round"} size={16} strokeWidth={1.75} />
              </span>
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-text-primary">
                  <Badge tone={ROLE_BADGE_TONE[ entry.role ]}>{t(`roles.${entry.role}`)}</Badge>
                  {entry.unitNumber && entry.towerName && (
                    <span>{entry.towerName} · {entry.unitNumber}</span>
                  )}
                </p>
                <p className="text-xs font-normal text-text-secondary">
                  {t("detail.since", { date: formatDate(entry.roleSince) })}
                </p>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function GuardSection({ guardId, t }: { guardId?: string; t: ReturnType<typeof useTranslations> }) {
  if (!guardId) {
    return <EmptyState message={t("detail.guard.notFound")} />;
  }

  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary-50 text-secondary-700 ring-4 ring-secondary-500/10">
        <Icon name="shield-check" size={22} strokeWidth={1.75} />
      </span>
      <p className="max-w-sm text-sm font-medium text-text-secondary">{t("detail.guard.description")}</p>
      <Link
        href={`/admin/guards/${guardId}`}
        className="mt-1 inline-flex items-center gap-1.5 rounded-pill border border-secondary-500/30 bg-surface-0 px-3.5 py-2 text-sm font-medium text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:border-secondary-500"
      >
        <Icon name="shield-check" size={14} strokeWidth={1.75} />
        {t("detail.guard.viewProfile")}
      </Link>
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
    return <EmptyState message={t("detail.empty.invoices")} />;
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
                    {t("detail.dueOn", { date: formatDate(invoice.dueOn) })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={INVOICE_STATUS_TONE[ invoice.status ]}>
                  {t(`detail.invoiceStatus.${invoice.status}`)}
                </Badge>
                <span className="text-sm font-bold text-text-primary">{formatCurrency(invoice.amount)}</span>
              </div>
            </div>

            {payments.length > 0 && (
              <div className="mt-2 flex flex-col gap-1.5 pl-12">
                {payments.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between text-xs text-text-secondary">
                    <span className="flex items-center gap-1.5">
                      <Icon name="check-circle-2" size={12} strokeWidth={2} className="text-state-normal-text" />
                      {formatDate(payment.paidAt)}
                      {payment.paymentMethod && ` · ${t(`detail.paymentMethod.${payment.paymentMethod}`)}`}
                    </span>
                    <span className="font-medium text-text-primary">{formatCurrency(payment.amount)}</span>
                  </div>
                ))}
                {totalPaid < invoice.amount && (
                  <p className="text-xs font-medium text-state-attention-text">
                    {t("detail.remaining", { amount: formatCurrency(invoice.amount - totalPaid) })}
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
    return <EmptyState message={t("detail.empty.reservations")} />;
  }

  const sorted = [ ...reservations ].sort(
    (a, b) =>
      new Date(b.reservation.reservationDate).getTime() - new Date(a.reservation.reservationDate).getTime()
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
                  {commonAreaName ?? t("detail.unknownArea")}
                </p>
                <p className="text-xs font-normal text-text-secondary">
                  {formatDate(reservation.reservationDate)} · {reservation.startTime}–{reservation.endTime}
                </p>
              </div>
            </div>
            <Badge tone={RESERVATION_STATUS_TONE[ reservation.status ]}>
              {t(`detail.reservationStatus.${reservation.status}`)}
            </Badge>
          </div>
        </li>
      ))}
    </ul>
  );
}

function PetsSection({
  pets,
  petTypes,
  unitOptions,
  onAdd,
  onDelete,
  canCreate,
  canDelete,
  t,
}: {
  pets: Pet[];
  petTypes: PetType[];
  unitOptions: { value: string; label: string }[];
  onAdd: () => void;
  onDelete: (petId: string) => void;
  canCreate: boolean;
  canDelete: boolean;
  t: ReturnType<typeof useTranslations>;
}) {
  const petTypeName = (petTypeId?: string) => petTypes.find((type) => type.id === petTypeId)?.name;
  const unitLabel = (unitId?: string) => unitOptions.find((option) => option.value === unitId)?.label;

  return (
    <div>
      {canCreate && (
        <div className="mb-3 flex items-center justify-end">
          <button
            type="button"
            onClick={onAdd}
            className="flex items-center gap-1.5 rounded-pill bg-brand-500 px-3.5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
          >
            <Icon name="plus" size={14} strokeWidth={1.75} />
            {t("detail.pets.addPet")}
          </button>
        </div>
      )}

      {pets.length === 0 ? (
        <EmptyState message={t("detail.empty.pets")} />
      ) : (
        <ul className="flex flex-col gap-0.5">
          {pets.map((pet) => (
            <li key={pet.id}>
              <div className="group flex flex-wrap items-center justify-between gap-3 rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-secondary-700">
                    <Icon name="paw-print" size={16} strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-text-primary">{pet.name}</p>
                    <p className="text-xs font-normal text-text-secondary">
                      {[ petTypeName(pet.petTypeId), unitLabel(pet.unitId) ].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                </div>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(pet.id)}
                    aria-label={t("detail.pets.delete")}
                    className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary opacity-0 transition-colors duration-150 group-hover:opacity-100 hover:bg-surface-1 hover:text-state-urgent-text"
                  >
                    <Icon name="trash-2" size={15} strokeWidth={1.75} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
