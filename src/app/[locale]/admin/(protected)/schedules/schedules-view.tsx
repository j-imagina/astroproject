"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { useTimeFormat } from "@/components/ui/display-preferences";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  DataPanel,
  DataToolbar,
  FilterSelect,
  Avatar,
  RowActionButton,
  SearchInput,
  TableShell,
  Th,
  StatusPill,
  tableCellClass,
  tableHeadRowClass,
} from "@/components/ui/data-panel";
import type { ApiErrorCode, GuardAssignment, ShiftTemplate } from "@/lib/auth/types";
import {
  shiftTemplateSchema,
  scheduleAssignmentSchema,
  type ShiftTemplateFormValues,
  type ScheduleAssignmentFormValues,
} from "@/lib/schedules/validation";
import {
  createShiftTemplateAction,
  updateShiftTemplateAction,
  deleteShiftTemplateAction,
  seedShiftTemplatesAction,
  createScheduleAssignmentAction,
  updateScheduleAssignmentAction,
  deleteGuardAssignmentAction,
} from "./actions";

export type GuardOption = { id: string; name: string };

/** Template and assignment rows are not clickable, so they skip the pointer cursor. */
const staticRowClass = "border-b border-border/70 bg-surface-0 transition-colors last:border-b-0 hover:bg-brand-50/40";

type AssignmentStatus = "upcoming" | "inProgress" | "completed";
type AssignmentStatusFilter = "all" | AssignmentStatus;

/** Local fallback only; the assignments API does not currently expose a status field. */
function getAssignmentStatus(assignment: GuardAssignment, today: string): AssignmentStatus {
  if (assignment.endsOn < today) return "completed";
  if (assignment.startsOn > today) return "upcoming";
  return "inProgress";
}

function getShiftStyle(startTime: string) {
  const hour = Number(startTime.slice(0, 2));
  if (hour >= 5 && hour < 12) {
    return { icon: "sunrise" as const, card: "border-sky-100 bg-sky-50/40", iconStyle: "bg-sky-100 text-sky-700", badge: "bg-sky-100 text-sky-800" };
  }
  if (hour >= 12 && hour < 18) {
    return { icon: "sun" as const, card: "border-amber-100 bg-amber-50/40", iconStyle: "bg-amber-100 text-amber-700", badge: "bg-amber-100 text-amber-800" };
  }
  return { icon: "moon" as const, card: "border-violet-100 bg-violet-50/40", iconStyle: "bg-violet-100 text-violet-700", badge: "bg-violet-100 text-violet-800" };
}

function getShiftDurationHours(template: ShiftTemplate): number {
  const toMinutes = (time: string) => {
    const [ hours, minutes ] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };
  const difference = (toMinutes(template.endTime) - toMinutes(template.startTime) + 1440) % 1440;
  return (difference || 1440) / 60;
}

export function SchedulesView({
  condominiumId,
  initialShiftTemplates,
  initialAssignments,
  guards,
  starterNames,
  canCreate,
  canUpdate,
  canDelete,
}: {
  condominiumId: string;
  initialShiftTemplates: ShiftTemplate[];
  initialAssignments: GuardAssignment[];
  guards: GuardOption[];
  /** Names for the three starting shifts, used when the condominium has none yet. */
  starterNames: { morning: string; afternoon: string; night: string };
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const t = useTranslations("SchedulesPage");
  const format = useFormatter();
  const { timeRange } = useTimeFormat();
  const [ shiftTemplates, setShiftTemplates ] = useState<ShiftTemplate[]>(initialShiftTemplates);
  const [ assignments, setAssignments ] = useState<GuardAssignment[]>(initialAssignments);
  const [ templateModal, setTemplateModal ] = useState<{ mode: "create" } | { mode: "edit"; template: ShiftTemplate } | null>(null);
  const [ templateFormError, setTemplateFormError ] = useState<ApiErrorCode | undefined>();
  const [ assignModal, setAssignModal ] = useState<{ mode: "create" } | { mode: "edit"; assignment: GuardAssignment } | null>(null);
  const [ assignFormError, setAssignFormError ] = useState<ApiErrorCode | undefined>();
  const [ listError, setListError ] = useState<ApiErrorCode | undefined>();
  const [ assignmentQuery, setAssignmentQuery ] = useState("");
  const [ assignmentShiftFilter, setAssignmentShiftFilter ] = useState("all");
  const [ assignmentStatusFilter, setAssignmentStatusFilter ] = useState<AssignmentStatusFilter>("all");
  const [ isPending, startTransition ] = useTransition();

  const guardNames = useMemo(() => new Map(guards.map((g) => [ g.id, g.name ])), [ guards ]);
  const templateById = useMemo(() => new Map(shiftTemplates.map((s) => [ s.id, s ])), [ shiftTemplates ]);

  const formatDate = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { dateStyle: "medium" });
  const currentDate = new Date();
  const today = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}`;

  const sortedAssignments = assignments
    .filter((assignment) => {
      const guardName = guardNames.get(assignment.guardId) ?? t("unknownGuard");
      const matchesGuard = guardName.toLowerCase().includes(assignmentQuery.trim().toLowerCase());
      const matchesShift = assignmentShiftFilter === "all" || assignment.shiftTemplateId === assignmentShiftFilter;
      const matchesStatus = assignmentStatusFilter === "all" || getAssignmentStatus(assignment, today) === assignmentStatusFilter;
      return matchesGuard && matchesShift && matchesStatus;
    })
    .sort((a, b) => b.startsOn.localeCompare(a.startsOn));

  const shiftFilterOptions = [
    { value: "all", label: t("filters.allShifts") },
    ...shiftTemplates.map((template) => ({ value: template.id, label: template.name })),
  ];
  const statusFilterOptions: { value: AssignmentStatusFilter; label: string }[] = [
    { value: "all", label: t("filters.allStatuses") },
    ...([ "upcoming", "inProgress", "completed" ] as const).map((status) => ({
      value: status,
      label: t(`assignmentStatus.${status}`),
    })),
  ];

  /** Known API codes get their own message; anything else falls back to the generic one. */
  const errorText = (code: ApiErrorCode) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));

  const handleSaveTemplate = (values: ShiftTemplateFormValues) => {
    if (!templateModal) return;
    setTemplateFormError(undefined);

    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      formData.set("startTime", values.startTime);
      formData.set("endTime", values.endTime);

      const result = templateModal.mode === "create"
        ? await createShiftTemplateAction(condominiumId, formData)
        : await updateShiftTemplateAction(templateModal.template.id, formData);

      if (result.error || !result.shiftTemplate) {
        setTemplateFormError(result.error ?? "INTERNAL_ERROR");
        return;
      }

      const saved = result.shiftTemplate;
      setShiftTemplates((prev) =>
        templateModal.mode === "create"
          ? [ ...prev, saved ]
          : prev.map((s) => (s.id === saved.id ? saved : s))
      );
      setListError(undefined);
      setTemplateModal(null);
    });
  };

  const handleDeleteTemplate = (template: ShiftTemplate) => {
    if (!window.confirm(t("confirmDeleteSchedule"))) return;

    startTransition(async () => {
      const result = await deleteShiftTemplateAction(template.id);
      if (result.error) {
        setListError(result.error);
        return;
      }
      setShiftTemplates((prev) => prev.filter((s) => s.id !== template.id));
      setListError(undefined);
    });
  };

  const handleSeedTemplates = () => {
    startTransition(async () => {
      const result = await seedShiftTemplatesAction(condominiumId, starterNames);
      // Keep whatever was created even when a later one fails, so a retry doesn't duplicate it.
      if (result.shiftTemplates.length > 0) {
        setShiftTemplates((prev) => [ ...prev, ...result.shiftTemplates ]);
      }
      setListError(result.error);
    });
  };

  const handleSaveAssignment = (values: ScheduleAssignmentFormValues) => {
    if (!assignModal) return;
    setAssignFormError(undefined);

    startTransition(async () => {
      const formData = new FormData();
      formData.set("guardId", values.guardId);
      formData.set("shiftTemplateId", values.shiftTemplateId);
      formData.set("startDate", values.startDate);
      formData.set("endDate", values.endDate);

      const result = assignModal.mode === "create"
        ? await createScheduleAssignmentAction(formData)
        : await updateScheduleAssignmentAction(assignModal.assignment.id, formData);
      if (result.error || !result.assignment) {
        setAssignFormError(result.error ?? "INTERNAL_ERROR");
        return;
      }

      const saved = result.assignment;
      setAssignments((prev) =>
        assignModal.mode === "create"
          ? [ ...prev, saved ]
          : prev.map((a) => (a.id === saved.id ? saved : a))
      );
      setAssignModal(null);
    });
  };

  const handleDeleteAssignment = (assignmentId: string) => {
    if (!window.confirm(t("confirmDeleteAssignment"))) return;

    startTransition(async () => {
      const result = await deleteGuardAssignmentAction(assignmentId);
      if (result.error) {
        setListError(result.error);
        return;
      }
      setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
      setListError(undefined);
    });
  };

  const templateFields: DynamicFieldConfig<ShiftTemplateFormValues>[] = [
    {
      name: "name",
      label: t("scheduleForm.nameLabel"),
      placeholder: t("scheduleForm.namePlaceholder"),
      icon: <Icon name="tag" size={18} strokeWidth={1.75} />,
    },
    {
      name: "startTime",
      label: t("scheduleForm.startLabel"),
      placeholder: t("scheduleForm.timePlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    {
      name: "endTime",
      label: t("scheduleForm.endLabel"),
      placeholder: t("scheduleForm.timePlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
  ];

  const assignmentFields: DynamicFieldConfig<ScheduleAssignmentFormValues>[] = [
    {
      name: "guardId",
      label: t("assignForm.guardLabel"),
      placeholder: t("assignForm.guardPlaceholder"),
      type: "select",
      icon: <Icon name="shield-check" size={18} strokeWidth={1.75} />,
      options: guards.map((g) => ({ value: g.id, label: g.name })),
    },
    {
      name: "shiftTemplateId",
      label: t("assignForm.scheduleLabel"),
      placeholder: t("assignForm.schedulePlaceholder"),
      type: "select",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
      options: shiftTemplates.map((s) => ({ value: s.id, label: `${s.name} (${timeRange(s.startTime, s.endTime)})` })),
    },
    {
      name: "startDate",
      endName: "endDate",
      label: t("assignForm.rangeLabel"),
      placeholder: t("assignForm.rangePlaceholder"),
      type: "date-range",
      icon: <Icon name="calendar-range" size={18} strokeWidth={1.75} />,
    },
  ];

  const editingTemplate = templateModal?.mode === "edit" ? templateModal.template : null;
  const editingAssignment = assignModal?.mode === "edit" ? assignModal.assignment : null;
  const hasStarterShifts = shiftTemplates.length > 0;

  return (
    <div>
      <PageHeader
        tourId="schedules-header"
        icon={<Icon name="calendar-clock" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { icon: <Icon name="clock" size={22} strokeWidth={1.75} />, value: shiftTemplates.length, label: t("stats.schedules") },
          { icon: <Icon name="calendar-range" size={22} strokeWidth={1.75} />, value: assignments.length, label: t("stats.assignments") },
        ]}
        action={
          canCreate && (
            <div className="flex flex-wrap items-center gap-3">
              <RowActionButton icon="plus" tone="brand" onClick={() => setTemplateModal({ mode: "create" })}>
                {t("addSchedule")}
              </RowActionButton>
              <PageActionButton
                onClick={() => setAssignModal({ mode: "create" })}
                disabled={!hasStarterShifts || guards.length === 0 || isPending}
              >
                {t("assign")}
              </PageActionButton>
            </div>
          )
        }
      />

      {listError && (
        <p className="mb-4 rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">
          {errorText(listError)}
        </p>
      )}

      <DataPanel tourId="schedules-list">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="clock" size={18} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-heading text-xl font-bold text-brand-900">{t("schedulesTitle")}</h2>
            <p className="text-sm text-text-secondary">{t("schedulesHint")}</p>
          </div>
        </div>

        {!hasStarterShifts ? (
          <div className="flex flex-col items-start gap-4">
            <EmptyState icon={<Icon name="clock" size={26} strokeWidth={1.5} />} title={t("empty.schedules")} surface="element" />
            {canCreate && (
              <RowActionButton icon="sparkles" tone="brand" onClick={handleSeedTemplates} disabled={isPending}>
                {t("createStarterShifts")}
              </RowActionButton>
            )}
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shiftTemplates.map((template) => {
              const overnight = template.endTime < template.startTime;
              const shiftStyle = getShiftStyle(template.startTime);
              const duration = getShiftDurationHours(template);
              return (
                <li
                  key={template.id}
                  className={`flex min-h-24 items-center justify-between gap-3 rounded-element border p-4 shadow-card ${shiftStyle.card}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${shiftStyle.iconStyle}`}>
                      <Icon name={shiftStyle.icon} size={21} strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-brand-900">{template.name}</p>
                      <p className="flex items-center gap-1.5 text-sm whitespace-nowrap text-text-secondary">
                        {timeRange(template.startTime, template.endTime)}
                      </p>
                      {overnight && <p className="text-xs text-text-secondary/80">{t("overnight")}</p>}
                    </div>
                  </div>
                  <span className={`hidden shrink-0 rounded-full px-3 py-1.5 text-xs font-medium sm:inline-flex ${shiftStyle.badge}`}>
                    {t("durationHours", { hours: duration })}
                  </span>
                  {(canUpdate || canDelete) && (
                    <div className="flex shrink-0 items-center gap-1">
                      {canUpdate && (
                        <button
                          type="button"
                          onClick={() => setTemplateModal({ mode: "edit", template })}
                          aria-label={t("editSchedule")}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-700"
                        >
                          <Icon name="pencil" size={16} strokeWidth={1.75} />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(template)}
                          aria-label={t("deleteSchedule")}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-secondary-50 hover:text-secondary-700"
                        >
                          <Icon name="trash-2" size={16} strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </DataPanel>

      <DataPanel className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Icon name="calendar-range" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="font-heading text-xl font-bold text-brand-900">{t("assignmentsTitle")}</h2>
              <p className="text-sm text-text-secondary">{t("assignmentsHint")}</p>
            </div>
          </div>
        </div>

        <DataToolbar className="mt-5">
          <div className="w-full sm:w-72">
            <SearchInput value={assignmentQuery} onChange={setAssignmentQuery} placeholder={t("filters.searchGuard")} />
          </div>
          <FilterSelect
            icon="clock"
            label={t("filters.allShifts")}
            value={assignmentShiftFilter}
            onChange={setAssignmentShiftFilter}
            options={shiftFilterOptions}
          />
          <FilterSelect
            icon="circle-dot"
            label={t("filters.allStatuses")}
            value={assignmentStatusFilter}
            onChange={setAssignmentStatusFilter}
            options={statusFilterOptions}
          />
        </DataToolbar>

        {assignments.length === 0 ? (
          <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("empty.assignments")} surface="element" />
        ) : sortedAssignments.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("empty.noMatchingAssignments")} surface="element" />
        ) : (
          <TableShell className="mt-4">
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.guard")}</Th>
                <Th>{t("table.schedule")}</Th>
                <Th>{t("table.period")}</Th>
                <Th>{t("table.status")}</Th>
                {(canUpdate || canDelete) && <Th>{t("table.actions")}</Th>}
              </tr>
            </thead>
            <tbody>
              {sortedAssignments.map((assignment) => {
                const template = templateById.get(assignment.shiftTemplateId);
                // TODO: replace this date-based status when the API provides assignment statuses.
                const status = getAssignmentStatus(assignment, today);
                const statusTone = status === "inProgress" ? "normal" : status === "upcoming" ? "attention" : "neutral";
                const shiftStyle = template ? getShiftStyle(template.startTime) : null;
                return (
                  <tr key={assignment.id} className={staticRowClass}>
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-3 whitespace-nowrap">
                        <Avatar name={guardNames.get(assignment.guardId) ?? t("unknownGuard")} size={40} />
                        <span className="font-semibold text-brand-900">{guardNames.get(assignment.guardId) ?? t("unknownGuard")}</span>
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      {template ? (
                        <span className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm whitespace-nowrap ${shiftStyle?.badge ?? "bg-brand-50 text-brand-700"}`}>
                          {shiftStyle && <Icon name={shiftStyle.icon} size={16} strokeWidth={1.8} />}
                          {template.name} · {timeRange(template.startTime, template.endTime)}
                        </span>
                      ) : (
                        <span className="text-text-secondary">—</span>
                      )}
                    </td>
                    <td className={tableCellClass}>
                      <span className="flex items-center gap-2 whitespace-nowrap text-text-primary">
                        <Icon name="calendar-range" size={16} strokeWidth={1.75} className="text-brand-700" />
                        {formatDate(assignment.startsOn)} – {formatDate(assignment.endsOn)}
                      </span>
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill tone={statusTone}>{t(`assignmentStatus.${status}`)}</StatusPill>
                    </td>
                    {(canUpdate || canDelete) && (
                      <td className={tableCellClass}>
                        <div className="flex items-center gap-1">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => setAssignModal({ mode: "edit", assignment })}
                              aria-label={t("editAssignment")}
                              className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-700"
                            >
                              <Icon name="pencil" size={16} strokeWidth={1.75} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAssignment(assignment.id)}
                              aria-label={t("deleteAssignment")}
                              className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-secondary-50 hover:text-secondary-700"
                            >
                              <Icon name="trash-2" size={16} strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}
        {sortedAssignments.length > 0 && (
          <p className="mt-5 text-sm text-text-secondary">{t("assignmentsShowing", { count: sortedAssignments.length, total: assignments.length })}</p>
        )}
      </DataPanel>

      <Modal
        open={templateModal !== null}
        onClose={() => setTemplateModal(null)}
        title={editingTemplate ? t("editSchedule") : t("addSchedule")}
        description={t("scheduleForm.description")}
        icon={<Icon name="clock" size={20} strokeWidth={1.75} />}
      >
        {templateModal && (
          <DynamicForm
            key={editingTemplate?.id ?? "create"}
            fields={templateFields}
            schema={shiftTemplateSchema}
            onSubmit={handleSaveTemplate}
            translateError={(message) => t(`scheduleForm.validation.${message}`)}
            submitLabel={editingTemplate ? t("scheduleForm.saveChanges") : t("scheduleForm.submit")}
            submittingLabel={t("scheduleForm.submitting")}
            pending={isPending}
            formError={templateFormError ? errorText(templateFormError) : undefined}
            defaultValues={
              editingTemplate
                ? { name: editingTemplate.name, startTime: editingTemplate.startTime, endTime: editingTemplate.endTime }
                : undefined
            }
          />
        )}
      </Modal>

      <Modal
        open={assignModal !== null}
        onClose={() => setAssignModal(null)}
        title={editingAssignment ? t("editAssignment") : t("assign")}
        description={t("assignForm.description")}
        icon={<Icon name="calendar-range" size={20} strokeWidth={1.75} />}
      >
        {assignModal && (
          <DynamicForm
            key={editingAssignment?.id ?? "create"}
            fields={assignmentFields}
            schema={scheduleAssignmentSchema}
            onSubmit={handleSaveAssignment}
            translateError={(message) => t(`assignForm.validation.${message}`)}
            submitLabel={editingAssignment ? t("assignForm.saveChanges") : t("assignForm.submit")}
            submittingLabel={t("assignForm.submitting")}
            pending={isPending}
            formError={assignFormError ? errorText(assignFormError) : undefined}
            defaultValues={
              editingAssignment
                ? {
                    guardId: editingAssignment.guardId,
                    shiftTemplateId: editingAssignment.shiftTemplateId,
                    startDate: editingAssignment.startsOn,
                    endDate: editingAssignment.endsOn,
                  }
                : undefined
            }
          />
        )}
      </Modal>
    </div>
  );
}
