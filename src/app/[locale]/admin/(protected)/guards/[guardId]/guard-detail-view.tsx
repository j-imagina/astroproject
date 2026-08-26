"use client";

import { useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import {
  setGuardActiveAction,
  createGuardShiftAction,
  updateGuardShiftAction,
  toggleGuardShiftDutyAction,
  deleteGuardShiftAction,
} from "../actions";
import { createGuardShiftSchema, type CreateGuardShiftFormValues } from "../validation";
import type { ApiErrorCode, Guard, GuardShift, Person } from "@/lib/auth/types";

function guardName(person: Person | null, fallback: string): string {
  if (!person) return fallback;
  return `${person.firstName} ${person.lastName}`.trim();
}

export function GuardDetailView({
  guard: initialGuard,
  person,
  initialShifts,
  canUpdateGuard,
  canCreateShift,
  canUpdateShift,
  canDeleteShift,
  isOwnRecord,
}: {
  guard: Guard;
  person: Person | null;
  initialShifts: GuardShift[];
  canUpdateGuard: boolean;
  canCreateShift: boolean;
  canUpdateShift: boolean;
  canDeleteShift: boolean;
  isOwnRecord: boolean;
}) {
  const t = useTranslations("GuardsPage");
  const format = useFormatter();
  const [ guard, setGuard ] = useState<Guard>(initialGuard);
  const [ shifts, setShifts ] = useState<GuardShift[]>(initialShifts);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ editingShift, setEditingShift ] = useState<GuardShift | null>(null);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const formatDate = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { dateStyle: "medium" });

  const handleToggleActive = () => {
    startTransition(async () => {
      const result = await setGuardActiveAction(guard.id, !guard.isActive);
      if (result.error || !result.guard) return;
      setGuard(result.guard);
    });
  };

  const handleCreateShift = (values: CreateGuardShiftFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      if (values.shiftType) formData.set("shiftType", values.shiftType);
      formData.set("shiftDate", values.shiftDate);
      formData.set("startTime", values.startTime);
      formData.set("endTime", values.endTime);

      const result = await createGuardShiftAction(guard.id, formData);
      if (result.error || !result.shift) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setShifts((prev) => [ ...prev, result.shift! ]);
      setCreateOpen(false);
    });
  };

  const handleUpdateShift = (values: CreateGuardShiftFormValues) => {
    if (!editingShift) return;
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      if (values.shiftType) formData.set("shiftType", values.shiftType);
      formData.set("shiftDate", values.shiftDate);
      formData.set("startTime", values.startTime);
      formData.set("endTime", values.endTime);

      const result = await updateGuardShiftAction(editingShift.id, formData);
      if (result.error || !result.shift) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setShifts((prev) => prev.map((shift) => (shift.id === result.shift!.id ? result.shift! : shift)));
      setEditingShift(null);
    });
  };

  const handleToggleDuty = (shift: GuardShift) => {
    startTransition(async () => {
      const result = await toggleGuardShiftDutyAction(shift.id, !shift.isOnDuty);
      if (result.error || !result.shift) return;
      setShifts((prev) => prev.map((s) => (s.id === result.shift!.id ? result.shift! : s)));
    });
  };

  const handleDeleteShift = (shiftId: string) => {
    if (!window.confirm(t("confirmDeleteShift"))) return;
    startTransition(async () => {
      const result = await deleteGuardShiftAction(shiftId);
      if (result.error) return;
      setShifts((prev) => prev.filter((shift) => shift.id !== shiftId));
    });
  };

  const shiftFields: DynamicFieldConfig<CreateGuardShiftFormValues>[] = [
    {
      name: "shiftType",
      label: t("shiftForm.typeLabel"),
      placeholder: t("shiftForm.typePlaceholder"),
      type: "select",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
      options: [
        { value: "day", label: t("shiftType.day") },
        { value: "night", label: t("shiftType.night") },
        { value: "mixed", label: t("shiftType.mixed") },
      ],
    },
    {
      name: "shiftDate",
      label: t("shiftForm.dateLabel"),
      placeholder: t("shiftForm.datePlaceholder"),
      type: "date",
      icon: <Icon name="calendar" size={18} strokeWidth={1.75} />,
    },
    {
      name: "startTime",
      label: t("shiftForm.startTimeLabel"),
      placeholder: t("shiftForm.startTimePlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    {
      name: "endTime",
      label: t("shiftForm.endTimeLabel"),
      placeholder: t("shiftForm.endTimePlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
  ];

  const sortedShifts = [ ...shifts ].sort((a, b) => b.shiftDate.localeCompare(a.shiftDate));

  return (
    <div>
      <Link
        href="/admin/guards"
        className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("backToGuards")}
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-4 ring-brand-500/10">
            <Icon name="shield-check" size={26} strokeWidth={1.75} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-bold text-text-primary">
                {guardName(person, t("unknownName"))}
              </h1>
              <Badge tone={guard.isActive ? "normal" : "neutral"}>
                {guard.isActive ? t("status.active") : t("status.inactive")}
              </Badge>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-text-secondary">
              {person?.documentNumber && (
                <span className="flex items-center gap-1">
                  <Icon name="hash" size={13} strokeWidth={2} />
                  {person.documentNumber}
                </span>
              )}
              {person?.phone && (
                <span className="flex items-center gap-1">
                  <Icon name="phone" size={13} strokeWidth={2} />
                  {person.phone}
                </span>
              )}
              {person?.email && (
                <span className="flex items-center gap-1">
                  <Icon name="mail" size={13} strokeWidth={2} />
                  {person.email}
                </span>
              )}
            </p>
          </div>
        </div>

        {canUpdateGuard && (
          <button
            type="button"
            onClick={handleToggleActive}
            className="flex items-center gap-1.5 rounded-pill border border-border/60 px-3.5 py-2 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-surface-1"
          >
            {guard.isActive ? t("deactivate") : t("activate")}
          </button>
        )}
      </div>

      <div className="mt-6 rounded-card bg-surface-0 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
          <h2 className="font-heading text-base font-bold text-text-primary">{t("shifts")}</h2>
          {canCreateShift && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="flex items-center gap-1.5 rounded-pill bg-brand-500 px-3.5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
            >
              <Icon name="plus" size={14} strokeWidth={1.75} />
              {t("addShift")}
            </button>
          )}
        </div>

        <div className="p-5">
          {sortedShifts.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <Icon name="inbox" size={22} strokeWidth={1.5} className="text-text-secondary" />
              <p className="text-sm font-medium text-text-secondary">{t("empty.shifts")}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {sortedShifts.map((shift) => (
                <li key={shift.id}>
                  <div className="group flex flex-wrap items-center justify-between gap-3 rounded-element px-2 py-3 transition-colors duration-150 hover:bg-surface-1">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-secondary-700">
                        <Icon name="clock" size={16} strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-text-primary">
                          {formatDate(shift.shiftDate)}
                          {shift.shiftType && ` · ${t(`shiftType.${shift.shiftType}`)}`}
                        </p>
                        <p className="text-xs font-normal text-text-secondary">
                          {shift.startTime}–{shift.endTime}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={shift.isOnDuty ? "normal" : "neutral"}>
                        {shift.isOnDuty ? t("onDuty") : t("offDuty")}
                      </Badge>
                      {isOwnRecord && (
                        <button
                          type="button"
                          onClick={() => handleToggleDuty(shift)}
                          className="rounded-pill border border-secondary-500/30 px-3 py-1.5 text-xs font-medium text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:border-secondary-500"
                        >
                          {shift.isOnDuty ? t("clockOut") : t("clockIn")}
                        </button>
                      )}
                      {canUpdateShift && (
                        <button
                          type="button"
                          onClick={() => setEditingShift(shift)}
                          aria-label={t("editShift")}
                          className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary opacity-0 transition-colors duration-150 group-hover:opacity-100 hover:bg-surface-1 hover:text-brand-700"
                        >
                          <Icon name="pencil" size={15} strokeWidth={1.75} />
                        </button>
                      )}
                      {canDeleteShift && (
                        <button
                          type="button"
                          onClick={() => handleDeleteShift(shift.id)}
                          aria-label={t("deleteShift")}
                          className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary opacity-0 transition-colors duration-150 group-hover:opacity-100 hover:bg-surface-1 hover:text-state-urgent-text"
                        >
                          <Icon name="trash-2" size={15} strokeWidth={1.75} />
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
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t("addShift")}
        description={t("addShiftDescription")}
        icon={<Icon name="clock" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={shiftFields}
          schema={createGuardShiftSchema}
          onSubmit={handleCreateShift}
          translateError={(message) => t(`shiftForm.validation.${message}`)}
          submitLabel={t("shiftForm.submit")}
          submittingLabel={t("shiftForm.submitting")}
          pending={isPending}
          formError={formError ? t(`shiftForm.errors.${formError.code}`) : undefined}
        />
      </Modal>

      <Modal
        open={editingShift !== null}
        onClose={() => setEditingShift(null)}
        title={t("editShift")}
        description={t("addShiftDescription")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        {editingShift && (
          <DynamicForm
            key={editingShift.id}
            fields={shiftFields}
            schema={createGuardShiftSchema}
            onSubmit={handleUpdateShift}
            translateError={(message) => t(`shiftForm.validation.${message}`)}
            submitLabel={t("shiftForm.saveChanges")}
            submittingLabel={t("shiftForm.submitting")}
            pending={isPending}
            formError={formError ? t(`shiftForm.errors.${formError.code}`) : undefined}
            defaultValues={{
              shiftType: editingShift.shiftType,
              shiftDate: editingShift.shiftDate,
              startTime: editingShift.startTime,
              endTime: editingShift.endTime,
            }}
          />
        )}
      </Modal>
    </div>
  );
}
