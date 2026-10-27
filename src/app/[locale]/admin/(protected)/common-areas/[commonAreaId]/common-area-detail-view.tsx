"use client";

import { useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { useTimeFormat } from "@/components/ui/display-preferences";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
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
import { cn } from "@/lib/cn";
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
  const { timeRange } = useTimeFormat();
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
      <PageHeader
        backHref="/admin/common-areas"
        backLabel={t("backToCommonAreas")}
        icon={<Icon name="trees" size={28} strokeWidth={1.75} />}
        title={area.name}
        badge={
          <>
            {area.requiresReservation && <StatusPill tone="attention">{t("form.requiresReservationLabel")}</StatusPill>}
            {area.requiresExtraFee && <StatusPill tone="info">{t("form.requiresExtraFeeLabel")}</StatusPill>}
          </>
        }
        description={
          (area.description || (area.opensAt && area.closesAt) || (area.requiresExtraFee && area.reservationFee !== undefined)) && (
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {area.description && <span>{area.description}</span>}
              {area.opensAt && area.closesAt && (
                <span className="flex items-center gap-1.5">
                  <Icon name="clock" size={14} strokeWidth={1.75} className="text-brand-700" />
                  {area.opensAt}–{area.closesAt}
                </span>
              )}
              {area.requiresExtraFee && area.reservationFee !== undefined && (
                <span className="flex items-center gap-1.5">
                  <Icon name="banknote" size={14} strokeWidth={1.75} className="text-brand-700" />
                  {t("table.feeValue", { fee: area.reservationFee })}
                </span>
              )}
            </span>
          )
        }
        stats={[
          { icon: <Icon name="calendar-check" size={22} strokeWidth={1.75} />, value: reservations.length, label: t("reservations") },
        ]}
        action={
          (canUpdateArea || canCreateReservation) && (
            <div className="flex flex-wrap items-center gap-3">
              {canUpdateArea && (
                <RowActionButton
                  icon="pencil"
                  onClick={() => {
                    setEditAreaRequiresExtraFee(
                      area.requiresExtraFee === undefined ? undefined : area.requiresExtraFee ? "yes" : "no"
                    );
                    setEditAreaOpen(true);
                  }}
                >
                  {t("editArea")}
                </RowActionButton>
              )}
              {canCreateReservation && (
                <PageActionButton onClick={() => setCreateOpen(true)}>{t("addReservation")}</PageActionButton>
              )}
            </div>
          )
        }
      />

      <DataPanel>
        <h2 className="font-heading text-lg font-bold text-brand-900">{t("reservations")}</h2>

        {sortedReservations.length === 0 ? (
          <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("empty.reservations")} surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("reservationForm.personLabel")}</Th>
                <Th>{t("reservationForm.dateLabel")}</Th>
                <Th>{t("reservationForm.statusLabel")}</Th>
                <Th>{t("reservationForm.feeLabel")}</Th>
                {canUpdateReservation && <Th>{t("table.actions")}</Th>}
              </tr>
            </thead>
            <tbody>
              {sortedReservations.map((reservation) => {
                const name = personName(reservation.personId);
                return (
                  <tr key={reservation.id} className={cn(tableRowClass, "cursor-default")}>
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-4">
                        <Avatar name={name} size={48} />
                        <p className="truncate text-base font-semibold text-brand-900">{name}</p>
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      <div className="flex flex-col gap-1.5 text-sm text-text-primary">
                        <span className="flex items-center gap-3 whitespace-nowrap">
                          <Icon name="calendar" size={17} strokeWidth={1.75} className="text-brand-700" />
                          {formatDate(reservation.reservationDate)}
                        </span>
                        <span className="flex items-center gap-3 whitespace-nowrap text-text-secondary">
                          <Icon name="clock" size={17} strokeWidth={1.75} className="text-brand-700" />
                          {timeRange(reservation.startTime, reservation.endTime)}
                        </span>
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill tone={STATUS_TONE[ reservation.status ]}>
                        {t(`reservationStatus.${reservation.status}`)}
                      </StatusPill>
                    </td>
                    <td className={tableCellClass}>
                      {reservation.fee !== undefined ? (
                        <span className="text-text-primary">{t("table.feeValue", { fee: reservation.fee })}</span>
                      ) : (
                        <span className="text-text-secondary">—</span>
                      )}
                    </td>
                    {canUpdateReservation && (
                      <td className={tableCellClass}>
                        <RowActionButton icon="pencil" onClick={() => setEditingReservation(reservation)}>
                          {t("editReservation")}
                        </RowActionButton>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}
      </DataPanel>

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
