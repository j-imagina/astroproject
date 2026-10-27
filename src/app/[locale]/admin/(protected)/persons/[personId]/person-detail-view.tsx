"use client";

import { useState, useTransition } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { useTimeFormat } from "@/components/ui/display-preferences";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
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

const ROLE_ORDER: PersonRole[] = [ "owner", "resident", "guard", "admin" ];

const ROLE_PILL_TONE: Record<PersonRole, "normal" | "attention" | "neutral" | "info"> = {
  owner: "info",
  resident: "normal",
  guard: "neutral",
  admin: "attention",
};

const ROLE_ICON: Record<PersonRole, "key-round" | "user-round" | "shield-check" | "user-check"> = {
  owner: "key-round",
  resident: "user-round",
  guard: "shield-check",
  admin: "user-check",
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

/** Rows inside the detail tabs aren't links — keep the hover tint but drop the pointer. */
const staticRowClass = cn(tableRowClass, "cursor-default");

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

  const contactItems = [
    person.documentNumber && { icon: "hash" as const, value: person.documentNumber },
    person.phone && { icon: "phone" as const, value: person.phone },
    person.email && { icon: "mail" as const, value: person.email },
  ].filter((item): item is { icon: "hash" | "phone" | "mail"; value: string } => Boolean(item));

  return (
    <div>
      <PageHeader
        backHref="/admin/persons"
        backLabel={t("detail.backToPersons")}
        icon={<Icon name="user" size={28} strokeWidth={1.75} />}
        title={name}
        badge={
          ROLE_ORDER.some((role) => roleCounts[ role ]) && (
            <div className="flex flex-wrap items-center gap-2">
              {ROLE_ORDER.filter((role) => roleCounts[ role ]).map((role) => (
                <StatusPill key={role} tone={ROLE_PILL_TONE[ role ]}>
                  {roleCounts[ role ]} × {t(`roles.${role}`)}
                </StatusPill>
              ))}
            </div>
          )
        }
        description={
          contactItems.length > 0 && (
            <span className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1.5">
              {contactItems.map((item) => (
                <span key={item.icon} className="flex items-center gap-2">
                  <Icon name={item.icon} size={15} strokeWidth={1.75} className="text-brand-700" />
                  {item.value}
                </span>
              ))}
            </span>
          )
        }
        stats={[
          { icon: <Icon name="user-check" size={22} strokeWidth={1.75} />, value: entries.length, label: t("detail.tabs.roles") },
          ...(isGuard
            ? []
            : [
                { icon: <Icon name="receipt" size={22} strokeWidth={1.75} />, value: invoices.length, label: t("detail.tabs.invoices") },
                { icon: <Icon name="paw-print" size={22} strokeWidth={1.75} />, value: pets.length, label: t("detail.tabs.pets") },
              ]),
        ]}
        action={
          canUpdatePerson && (
            <PageActionButton icon={null} onClick={() => setEditPersonOpen(true)}>
              <Icon name="pencil" size={18} strokeWidth={2} />
              {t("detail.editPerson.title")}
            </PageActionButton>
          )
        }
      />

      <DataPanel>
        <div className="flex flex-wrap gap-2">
          {SECTIONS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={cn(
                "relative flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors duration-150",
                section === tab.key
                  ? "font-semibold text-brand-900"
                  : "font-medium text-text-secondary hover:bg-surface-1 hover:text-text-primary"
              )}
            >
              {section === tab.key && (
                <motion.span
                  layoutId="person-detail-tab-pill"
                  className="absolute inset-0 rounded-full bg-brand-50 ring-1 ring-brand-200/60"
                  transition={{ duration: 0.2, ease: [ 0.22, 1, 0.36, 1 ] }}
                />
              )}
              <span className="relative">{tab.label}</span>
              {tab.count > 0 && (
                <span
                  className={cn(
                    "relative flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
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
      </DataPanel>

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

function SectionEmpty({ title }: { title: string }) {
  return (
    <EmptyState icon={<Icon name="inbox" size={24} strokeWidth={1.5} />} title={title} surface="element" />
  );
}

function RoundIcon({ name, className }: { name: Parameters<typeof Icon>[ 0 ][ "name" ]; className?: string }) {
  return (
    <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700", className)}>
      <Icon name={name} size={19} strokeWidth={1.75} />
    </span>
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
    return <SectionEmpty title={t("detail.empty.roles")} />;
  }

  return (
    <TableShell>
      <thead>
        <tr className={tableHeadRowClass}>
          <Th>{t("table.role")}</Th>
          <Th>{t("table.unit")}</Th>
          <Th align="right">{t("table.since")}</Th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={`${entry.role}-${entry.unitId ?? "none"}`} className={staticRowClass}>
            <td className={tableCellClass}>
              <div className="flex items-center gap-4">
                <RoundIcon name={ROLE_ICON[ entry.role ]} />
                <StatusPill tone={ROLE_PILL_TONE[ entry.role ]}>{t(`roles.${entry.role}`)}</StatusPill>
              </div>
            </td>
            <td className={cn(tableCellClass, "text-text-primary")}>
              {entry.unitNumber && entry.towerName ? (
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon name="door-closed" size={17} strokeWidth={1.75} className="text-brand-700" />
                  {entry.towerName} · {entry.unitNumber}
                </span>
              ) : (
                <span className="text-text-secondary">—</span>
              )}
            </td>
            <td className={cn(tableCellClass, "text-right whitespace-nowrap text-text-secondary")}>
              {formatDate(entry.roleSince)}
            </td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}

function GuardSection({ guardId, t }: { guardId?: string; t: ReturnType<typeof useTranslations> }) {
  if (!guardId) {
    return <SectionEmpty title={t("detail.guard.notFound")} />;
  }

  return (
    <div className="mt-6 flex flex-col items-center gap-4 rounded-[22px] border border-border/80 bg-surface-0 px-6 py-12 text-center">
      <span className="btn-gradient flex h-14 w-14 items-center justify-center rounded-full text-white">
        <Icon name="shield-check" size={24} strokeWidth={1.75} />
      </span>
      <p className="max-w-sm text-sm font-medium text-text-secondary">{t("detail.guard.description")}</p>
      <Link
        href={`/admin/guards/${guardId}`}
        className="inline-flex items-center gap-2 rounded-element border border-brand-200 bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700 transition-colors duration-150 hover:border-brand-500/50"
      >
        <Icon name="shield-check" size={17} strokeWidth={2} />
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
    return <SectionEmpty title={t("detail.empty.invoices")} />;
  }

  const sorted = [ ...invoices ].sort(
    (a, b) => new Date(b.invoice.dueOn).getTime() - new Date(a.invoice.dueOn).getTime()
  );

  return (
    <TableShell>
      <thead>
        <tr className={tableHeadRowClass}>
          <Th>{t("detail.table.concept")}</Th>
          <Th>{t("detail.table.status")}</Th>
          <Th align="right">{t("detail.table.amount")}</Th>
        </tr>
      </thead>
      <tbody>
        {sorted.map(({ invoice, payments }) => {
          const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);
          return (
            <tr key={invoice.id} className={staticRowClass}>
              <td className={tableCellClass}>
                <div className="flex items-start gap-4">
                  <RoundIcon name="receipt" />
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-brand-900">{invoice.description}</p>
                    <p className="mt-0.5 text-sm font-normal text-text-secondary">
                      {t("detail.dueOn", { date: formatDate(invoice.dueOn) })}
                    </p>

                    {payments.length > 0 && (
                      <div className="mt-3 flex flex-col gap-1.5">
                        {payments.map((payment) => (
                          <div key={payment.id} className="flex items-center justify-between gap-6 text-xs text-text-secondary">
                            <span className="flex items-center gap-1.5">
                              <Icon name="check-circle-2" size={13} strokeWidth={2} className="text-state-normal-text" />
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
                  </div>
                </div>
              </td>
              <td className={tableCellClass}>
                <StatusPill tone={INVOICE_STATUS_TONE[ invoice.status ]}>
                  {t(`detail.invoiceStatus.${invoice.status}`)}
                </StatusPill>
              </td>
              <td className={cn(tableCellClass, "text-right font-heading text-base font-bold whitespace-nowrap text-text-primary")}>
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
    return <SectionEmpty title={t("detail.empty.reservations")} />;
  }

  const sorted = [ ...reservations ].sort(
    (a, b) =>
      new Date(b.reservation.reservationDate).getTime() - new Date(a.reservation.reservationDate).getTime()
  );

  return (
    <TableShell>
      <thead>
        <tr className={tableHeadRowClass}>
          <Th>{t("detail.table.area")}</Th>
          <Th>{t("detail.table.schedule")}</Th>
          <Th>{t("detail.table.status")}</Th>
        </tr>
      </thead>
      <tbody>
        {sorted.map(({ reservation, commonAreaName }) => (
          <tr key={reservation.id} className={staticRowClass}>
            <td className={tableCellClass}>
              <div className="flex items-center gap-4">
                <RoundIcon name="calendar" />
                <p className="text-base font-semibold text-brand-900">{commonAreaName ?? t("detail.unknownArea")}</p>
              </div>
            </td>
            <td className={cn(tableCellClass, "whitespace-nowrap text-text-primary")}>
              <span className="flex items-center gap-2.5">
                <Icon name="clock" size={17} strokeWidth={1.75} className="text-brand-700" />
                {formatDate(reservation.reservationDate)} · {timeRange(reservation.startTime, reservation.endTime)}
              </span>
            </td>
            <td className={tableCellClass}>
              <StatusPill tone={RESERVATION_STATUS_TONE[ reservation.status ]}>
                {t(`detail.reservationStatus.${reservation.status}`)}
              </StatusPill>
            </td>
          </tr>
        ))}
      </tbody>
    </TableShell>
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
        <div className="mt-5 flex items-center justify-end">
          <RowActionButton icon="plus" onClick={onAdd}>
            {t("detail.pets.addPet")}
          </RowActionButton>
        </div>
      )}

      {pets.length === 0 ? (
        <SectionEmpty title={t("detail.empty.pets")} />
      ) : (
        <TableShell className={canCreate ? "mt-4" : undefined}>
          <thead>
            <tr className={tableHeadRowClass}>
              <Th>{t("detail.pets.form.nameLabel")}</Th>
              <Th>{t("detail.pets.form.typeLabel")}</Th>
              <Th>{t("detail.pets.form.unitLabel")}</Th>
              {canDelete && <Th>{t("detail.table.actions")}</Th>}
            </tr>
          </thead>
          <tbody>
            {pets.map((pet) => {
              const typeName = petTypeName(pet.petTypeId);
              const unit = unitLabel(pet.unitId);
              return (
                <tr key={pet.id} className={staticRowClass}>
                  <td className={tableCellClass}>
                    <div className="flex items-center gap-4">
                      <RoundIcon name="paw-print" />
                      <p className="text-base font-semibold text-brand-900">{pet.name}</p>
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    {typeName ? (
                      <StatusPill tone="info">{typeName}</StatusPill>
                    ) : (
                      <span className="text-text-secondary">—</span>
                    )}
                  </td>
                  <td className={cn(tableCellClass, "text-text-primary")}>
                    {unit ? (
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <Icon name="door-closed" size={17} strokeWidth={1.75} className="text-brand-700" />
                        {unit}
                      </span>
                    ) : (
                      <span className="text-text-secondary">—</span>
                    )}
                  </td>
                  {canDelete && (
                    <td className={tableCellClass}>
                      <RowActionButton icon="trash-2" tone="danger" onClick={() => onDelete(pet.id)}>
                        {t("detail.pets.delete")}
                      </RowActionButton>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </TableShell>
      )}
    </div>
  );
}
