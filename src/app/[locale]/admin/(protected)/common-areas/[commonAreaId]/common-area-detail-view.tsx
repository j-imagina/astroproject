"use client";

import { useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import {
  updateCommonAreaAction,
  createReservationAction,
  updateReservationAction,
} from "../actions";
import {
  commonAreaSchema,
  reservationSchema,
  type CommonAreaFormValues,
  type ReservationFormValues,
} from "../validation";
import type { ApiErrorCode, CommonArea, CommonAreaReservation, ReservationStatus } from "@/lib/auth/types";

export type PersonOption = { id: string; name: string };

const STATUS_TONE: Record<ReservationStatus, "attention" | "normal" | "neutral" | "urgent"> = {
  reserved: "attention",
  completed: "normal",
  cancelled: "neutral",
  no_show: "urgent",
};

export function CommonAreaDetailView({
  area: initialArea,
  initialReservations,
  people,
  canUpdateArea,
  canCreateReservation,
  canUpdateReservation,
}: {
  area: CommonArea;
  initialReservations: CommonAreaReservation[];
  people: PersonOption[];
  canUpdateArea: boolean;
  canCreateReservation: boolean;
  canUpdateReservation: boolean;
}) {
  const t = useTranslations("CommonAreasPage");
  const format = useFormatter();
  const [ area, setArea ] = useState<CommonArea>(initialArea);
  const [ reservations, setReservations ] = useState<CommonAreaReservation[]>(initialReservations);
  const [ editAreaOpen, setEditAreaOpen ] = useState(false);
  const [ editAreaRequiresExtraFee, setEditAreaRequiresExtraFee ] = useState<string | undefined>();
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ editingReservation, setEditingReservation ] = useState<CommonAreaReservation | null>(null);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const personName = (personId: string) => people.find((person) => person.id === personId)?.name ?? t("unknownPerson");

  const formatDate = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { dateStyle: "medium" });

  const handleUpdateArea = (values: CommonAreaFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      if (values.description) formData.set("description", values.description);
      if (values.opensAt) formData.set("opensAt", values.opensAt);
      if (values.closesAt) formData.set("closesAt", values.closesAt);
      if (values.requiresReservation !== undefined) {
        formData.set("requiresReservation", values.requiresReservation ? "yes" : "no");
      }
      if (values.requiresExtraFee !== undefined) {
        formData.set("requiresExtraFee", values.requiresExtraFee ? "yes" : "no");
      }
      if (values.requiresExtraFee && values.reservationFee !== undefined) {
        formData.set("reservationFee", String(values.reservationFee));
      }

      const result = await updateCommonAreaAction(area.id, formData);
      if (result.error || !result.area) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setArea(result.area);
      setEditAreaOpen(false);
    });
  };

  const buildReservationFormData = (values: ReservationFormValues) => {
    const formData = new FormData();
    formData.set("personId", values.personId);
    formData.set("reservationDate", values.reservationDate);
    formData.set("startTime", values.startTime);
    formData.set("endTime", values.endTime);
    if (values.status) formData.set("status", values.status);
    if (values.fee !== undefined) formData.set("fee", String(values.fee));
    return formData;
  };

  const handleCreateReservation = (values: ReservationFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await createReservationAction(area.id, buildReservationFormData(values));
      if (result.error || !result.reservation) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setReservations((prev) => [ ...prev, result.reservation! ]);
      setCreateOpen(false);
    });
  };

  const handleUpdateReservation = (values: ReservationFormValues) => {
    if (!editingReservation) return;
    setFormError(undefined);
    startTransition(async () => {
      const result = await updateReservationAction(editingReservation.id, buildReservationFormData(values));
      if (result.error || !result.reservation) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setReservations((prev) =>
        prev.map((reservation) => (reservation.id === result.reservation!.id ? result.reservation! : reservation))
      );
      setEditingReservation(null);
    });
  };

  const areaFields: DynamicFieldConfig<CommonAreaFormValues>[] = [
    {
      name: "name",
      label: t("form.nameLabel"),
      placeholder: t("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="trees" size={18} strokeWidth={1.75} />,
    },
    {
      name: "description",
      label: t("form.descriptionLabel"),
      placeholder: t("form.descriptionPlaceholder"),
      type: "text",
      icon: <Icon name="align-left" size={18} strokeWidth={1.75} />,
    },
    {
      name: "opensAt",
      label: t("form.opensAtLabel"),
      placeholder: t("form.opensAtPlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    {
      name: "closesAt",
      label: t("form.closesAtLabel"),
      placeholder: t("form.closesAtPlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    {
      name: "requiresReservation",
      label: t("form.requiresReservationLabel"),
      placeholder: t("form.yesNoPlaceholder"),
      type: "select",
      icon: <Icon name="calendar-check" size={18} strokeWidth={1.75} />,
      options: [
        { value: "yes", label: t("form.yes") },
        { value: "no", label: t("form.no") },
      ],
    },
    {
      name: "requiresExtraFee",
      label: t("form.requiresExtraFeeLabel"),
      placeholder: t("form.yesNoPlaceholder"),
      type: "select",
      icon: <Icon name="coins" size={18} strokeWidth={1.75} />,
      options: [
        { value: "yes", label: t("form.yes") },
        { value: "no", label: t("form.no") },
      ],
    },
    {
      name: "reservationFee",
      label: t("form.reservationFeeLabel"),
      placeholder: t("form.reservationFeePlaceholder"),
      type: "number",
      icon: <Icon name="banknote" size={18} strokeWidth={1.75} />,
    },
  ];

  const reservationFields: DynamicFieldConfig<ReservationFormValues>[] = [
    {
      name: "personId",
      label: t("reservationForm.personLabel"),
      placeholder: t("reservationForm.personPlaceholder"),
      type: "select",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
      options: people.map((person) => ({ value: person.id, label: person.name })),
    },
    {
      name: "reservationDate",
      label: t("reservationForm.dateLabel"),
      placeholder: t("reservationForm.datePlaceholder"),
      type: "date",
      icon: <Icon name="calendar" size={18} strokeWidth={1.75} />,
    },
    {
      name: "startTime",
      label: t("reservationForm.startTimeLabel"),
      placeholder: t("reservationForm.startTimePlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    {
      name: "endTime",
      label: t("reservationForm.endTimeLabel"),
      placeholder: t("reservationForm.endTimePlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    {
      name: "status",
      label: t("reservationForm.statusLabel"),
      placeholder: t("reservationForm.statusPlaceholder"),
      type: "select",
      icon: <Icon name="list-checks" size={18} strokeWidth={1.75} />,
      options: ([ "reserved", "completed", "cancelled", "no_show" ] as ReservationStatus[]).map((status) => ({
        value: status,
        label: t(`reservationStatus.${status}`),
      })),
    },
    {
      name: "fee",
      label: t("reservationForm.feeLabel"),
      placeholder: t("reservationForm.feePlaceholder"),
      type: "number",
      icon: <Icon name="banknote" size={18} strokeWidth={1.75} />,
    },
  ];

  const sortedReservations = [ ...reservations ].sort((a, b) => b.reservationDate.localeCompare(a.reservationDate));

  return (
    <div>
      <Link
        href="/admin/common-areas"
        className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("backToCommonAreas")}
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-4 ring-brand-500/10">
            <Icon name="trees" size={26} strokeWidth={1.75} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-bold text-text-primary">{area.name}</h1>
              {area.requiresReservation && <Badge tone="attention">{t("form.requiresReservationLabel")}</Badge>}
              {area.requiresExtraFee && <Badge tone="info">{t("form.requiresExtraFeeLabel")}</Badge>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-text-secondary">
              {area.description && <span>{area.description}</span>}
              {area.opensAt && area.closesAt && (
                <span className="flex items-center gap-1">
                  <Icon name="clock" size={13} strokeWidth={2} />
                  {area.opensAt}–{area.closesAt}
                </span>
              )}
              {area.requiresExtraFee && area.reservationFee !== undefined && (
                <span className="flex items-center gap-1">
                  <Icon name="banknote" size={13} strokeWidth={2} />
                  {t("table.feeValue", { fee: area.reservationFee })}
                </span>
              )}
            </p>
          </div>
        </div>

        {canUpdateArea && (
          <button
            type="button"
            onClick={() => {
              setEditAreaRequiresExtraFee(
                area.requiresExtraFee === undefined ? undefined : area.requiresExtraFee ? "yes" : "no"
              );
              setEditAreaOpen(true);
            }}
            className="flex shrink-0 items-center gap-1.5 rounded-pill border border-secondary-500/30 bg-surface-0 px-3.5 py-2 text-sm font-medium text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:border-secondary-500"
          >
            <Icon name="pencil" size={14} strokeWidth={1.75} />
            {t("editArea")}
          </button>
        )}
      </div>

      <div className="mt-6 rounded-card bg-surface-0 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
          <h2 className="font-heading text-base font-bold text-text-primary">{t("reservations")}</h2>
          {canCreateReservation && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="flex items-center gap-1.5 rounded-pill bg-brand-500 px-3.5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
            >
              <Icon name="plus" size={14} strokeWidth={1.75} />
              {t("addReservation")}
            </button>
          )}
        </div>

        <div className="p-5">
          {sortedReservations.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <Icon name="inbox" size={22} strokeWidth={1.5} className="text-text-secondary" />
              <p className="text-sm font-medium text-text-secondary">{t("empty.reservations")}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {sortedReservations.map((reservation) => (
                <li key={reservation.id}>
                  <div className="group flex flex-wrap items-center justify-between gap-3 rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-secondary-700">
                        <Icon name="user" size={16} strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-text-primary">{personName(reservation.personId)}</p>
                        <p className="text-xs font-normal text-text-secondary">
                          {formatDate(reservation.reservationDate)} · {reservation.startTime}–{reservation.endTime}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={STATUS_TONE[ reservation.status ]}>{t(`reservationStatus.${reservation.status}`)}</Badge>
                      {canUpdateReservation && (
                        <button
                          type="button"
                          onClick={() => setEditingReservation(reservation)}
                          aria-label={t("editReservation")}
                          className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary opacity-0 transition-colors duration-150 group-hover:opacity-100 hover:bg-surface-1 hover:text-brand-700"
                        >
                          <Icon name="pencil" size={15} strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Modal
        open={editAreaOpen}
        onClose={() => setEditAreaOpen(false)}
        title={t("editArea")}
        description={t("addAreaDescription")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={areaFields.filter((field) => field.name !== "reservationFee" || editAreaRequiresExtraFee === "yes")}
          schema={commonAreaSchema}
          onSubmit={handleUpdateArea}
          translateError={(message) => t(`form.validation.${message}`)}
          submitLabel={t("form.saveChanges")}
          submittingLabel={t("form.submitting")}
          pending={isPending}
          onFieldChange={(name, value) => {
            if (name === "requiresExtraFee") setEditAreaRequiresExtraFee(value);
          }}
          formError={
            formError
              ? formError.fields?.length
                ? t("form.errors.VALIDATION_ERROR_FIELDS", { fields: formError.fields.join(", ") })
                : t(`form.errors.${formError.code}`)
              : undefined
          }
          defaultValues={{
            name: area.name,
            description: area.description,
            opensAt: area.opensAt,
            closesAt: area.closesAt,
            requiresReservation:
              area.requiresReservation === undefined ? undefined : area.requiresReservation ? "yes" : "no",
            requiresExtraFee:
              area.requiresExtraFee === undefined ? undefined : area.requiresExtraFee ? "yes" : "no",
            reservationFee: area.reservationFee ? String(area.reservationFee) : undefined,
          }}
        />
      </Modal>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t("addReservation")}
        description={t("addReservationDescription")}
        icon={<Icon name="calendar-check" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={reservationFields}
          schema={reservationSchema}
          onSubmit={handleCreateReservation}
          translateError={(message) => t(`reservationForm.validation.${message}`)}
          submitLabel={t("reservationForm.submit")}
          submittingLabel={t("reservationForm.submitting")}
          pending={isPending}
          formError={
            formError
              ? formError.fields?.length
                ? t("reservationForm.errors.VALIDATION_ERROR_FIELDS", { fields: formError.fields.join(", ") })
                : t(`reservationForm.errors.${formError.code}`)
              : undefined
          }
          defaultValues={{
            fee: area.reservationFee ? String(area.reservationFee) : undefined,
          }}
        />
      </Modal>

      <Modal
        open={editingReservation !== null}
        onClose={() => setEditingReservation(null)}
        title={t("editReservation")}
        description={t("addReservationDescription")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        {editingReservation && (
          <DynamicForm
            key={editingReservation.id}
            fields={reservationFields}
            schema={reservationSchema}
            onSubmit={handleUpdateReservation}
            translateError={(message) => t(`reservationForm.validation.${message}`)}
            submitLabel={t("reservationForm.saveChanges")}
            submittingLabel={t("reservationForm.submitting")}
            pending={isPending}
            formError={
              formError
                ? formError.fields?.length
                  ? t("reservationForm.errors.VALIDATION_ERROR_FIELDS", { fields: formError.fields.join(", ") })
                  : t(`reservationForm.errors.${formError.code}`)
                : undefined
            }
            defaultValues={{
              personId: editingReservation.personId,
              reservationDate: editingReservation.reservationDate,
              startTime: editingReservation.startTime,
              endTime: editingReservation.endTime,
              status: editingReservation.status,
              fee: editingReservation.fee !== undefined ? String(editingReservation.fee) : undefined,
            }}
          />
        )}
      </Modal>
    </div>
  );
}
