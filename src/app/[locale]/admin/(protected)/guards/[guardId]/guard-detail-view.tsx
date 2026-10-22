"use client";

import { useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  DataPanel,
  RowActionButton,
  StatusPill,
  TablePagination,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
} from "@/components/ui/data-panel";
import {
  setGuardActiveAction,
  createGuardShiftAction,
  updateGuardShiftAction,
  toggleGuardShiftDutyAction,
  deleteGuardShiftAction,
} from "../actions";
import { createGuardShiftSchema, type CreateGuardShiftFormValues } from "../validation";
import type { ApiErrorCode, Guard, GuardShift, Person } from "@/lib/auth/types";

const PAGE_SIZE = 10;

/** Shift rows are not clickable, so they skip the pointer cursor of `tableRowClass`. */
const staticRowClass = "border-b border-border/70 bg-surface-0 transition-colors last:border-b-0 hover:bg-brand-50/40";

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
  const [ page, setPage ] = useState(1);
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
  const onDutyCount = shifts.filter((shift) => shift.isOnDuty).length;
  const showActions = isOwnRecord || canUpdateShift || canDeleteShift;

  const pageCount = Math.max(1, Math.ceil(sortedShifts.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleShifts = sortedShifts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        backHref="/admin/guards"
        backLabel={t("backToGuards")}
        icon={<Icon name="shield-check" size={28} strokeWidth={1.75} />}
        title={guardName(person, t("unknownName"))}
        badge={
          <StatusPill tone={guard.isActive ? "normal" : "neutral"}>
            {guard.isActive ? t("status.active") : t("status.inactive")}
          </StatusPill>
        }
        description={
          (person?.documentNumber || person?.phone || person?.email) && (
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {person?.documentNumber && (
                <span className="flex items-center gap-1.5">
                  <Icon name="hash" size={14} strokeWidth={2} className="text-brand-700" />
                  {person.documentNumber}
                </span>
              )}
              {person?.phone && (
                <span className="flex items-center gap-1.5">
                  <Icon name="phone" size={14} strokeWidth={2} className="text-brand-700" />
                  {person.phone}
                </span>
              )}
              {person?.email && (
                <span className="flex items-center gap-1.5">
                  <Icon name="mail" size={14} strokeWidth={2} className="text-brand-700" />
                  {person.email}
                </span>
              )}
            </span>
          )
        }
        stats={[
          { icon: <Icon name="calendar-clock" size={22} strokeWidth={1.75} />, value: shifts.length, label: t("shifts") },
          { dot: "normal", value: onDutyCount, label: t("onDuty") },
        ]}
        action={
          (canUpdateGuard || canCreateShift) && (
            <div className="flex flex-wrap items-center gap-3">
              {canUpdateGuard && (
                <RowActionButton
                  icon="power"
                  tone={guard.isActive ? "danger" : "brand"}
                  onClick={handleToggleActive}
                  disabled={isPending}
                >
                  {guard.isActive ? t("deactivate") : t("activate")}
                </RowActionButton>
              )}
              {canCreateShift && (
                <PageActionButton onClick={() => setCreateOpen(true)}>{t("addShift")}</PageActionButton>
              )}
            </div>
          )
        }
      />

      <DataPanel>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="clock" size={18} strokeWidth={1.75} />
          </span>
          <h2 className="font-heading text-xl font-bold text-brand-900">{t("shifts")}</h2>
        </div>

        {sortedShifts.length === 0 ? (
          <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("empty.shifts")} surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.date")}</Th>
                <Th>{t("table.shiftType")}</Th>
                <Th>{t("table.schedule")}</Th>
                <Th>{t("table.status")}</Th>
                {showActions && <Th>{t("table.actions")}</Th>}
              </tr>
            </thead>
            <tbody>
              {visibleShifts.map((shift) => (
                <tr key={shift.id} className={staticRowClass}>
                  <td className={tableCellClass}>
                    <div className="flex items-center gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                        <Icon name="calendar" size={18} strokeWidth={1.75} />
                      </span>
                      <span className="font-semibold whitespace-nowrap text-brand-900">{formatDate(shift.shiftDate)}</span>
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    {shift.shiftType ? (
                      <span className="text-text-primary">{t(`shiftType.${shift.shiftType}`)}</span>
                    ) : (
                      <span className="text-text-secondary">—</span>
                    )}
                  </td>
                  <td className={tableCellClass}>
                    <span className="flex items-center gap-2 whitespace-nowrap text-text-primary">
                      <Icon name="clock" size={16} strokeWidth={1.75} className="text-brand-700" />
                      {shift.startTime}–{shift.endTime}
                    </span>
                  </td>
                  <td className={tableCellClass}>
                    <StatusPill tone={shift.isOnDuty ? "normal" : "neutral"}>
                      {shift.isOnDuty ? t("onDuty") : t("offDuty")}
                    </StatusPill>
                  </td>
                  {showActions && (
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-2">
                        {isOwnRecord && (
                          <RowActionButton
                            icon={shift.isOnDuty ? "log-out" : "log-in"}
                            tone={shift.isOnDuty ? "danger" : "brand"}
                            onClick={() => handleToggleDuty(shift)}
                            disabled={isPending}
                          >
                            {shift.isOnDuty ? t("clockOut") : t("clockIn")}
                          </RowActionButton>
                        )}
                        {canUpdateShift && (
                          <button
                            type="button"
                            onClick={() => setEditingShift(shift)}
                            aria-label={t("editShift")}
                            className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-700"
                          >
                            <Icon name="pencil" size={16} strokeWidth={1.75} />
                          </button>
                        )}
                        {canDeleteShift && (
                          <button
                            type="button"
                            onClick={() => handleDeleteShift(shift.id)}
                            aria-label={t("deleteShift")}
                            className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-secondary-50 hover:text-secondary-700"
                          >
                            <Icon name="trash-2" size={16} strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}

        {visibleShifts.length > 0 && (
          <TablePagination
            summary={t("table.showingShifts", { count: visibleShifts.length, total: sortedShifts.length })}
            page={currentPage}
            pageCount={pageCount}
            onPageChange={setPage}
            previousLabel={t("table.previousPage")}
            nextLabel={t("table.nextPage")}
          />
        )}
      </DataPanel>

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
