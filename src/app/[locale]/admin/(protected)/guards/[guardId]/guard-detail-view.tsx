"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations, useFormatter, useLocale } from "next-intl";
import { formatTimeRange } from "@/lib/format-time";
import { Icon } from "@/components/ui/icon";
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
} from "@/components/ui/data-panel";
import { setGuardActiveAction, clockGuardAction } from "../actions";
import { createGuardAssignmentAction, deleteGuardAssignmentAction } from "../../schedules/actions";
import { shiftAssignmentSchema, type ShiftAssignmentFormValues } from "@/lib/schedules/validation";
import type {
  ApiErrorCode,
  Guard,
  GuardAssignment,
  GuardClockEvent,
  GuardClockEventType,
  Person,
  ShiftTemplate,
} from "@/lib/auth/types";

const PAGE_SIZE = 10;
const RECENT_EVENTS = 10;

/** Assignment and clock rows are not clickable, so they skip the pointer cursor. */
const staticRowClass = "border-b border-border/70 bg-surface-0 transition-colors last:border-b-0 hover:bg-brand-50/40";

function guardName(person: Person | null, fallback: string): string {
  if (!person) return fallback;
  return `${person.firstName} ${person.lastName}`.trim();
}

export function GuardDetailView({
  guard: initialGuard,
  person,
  shiftTemplates,
  initialAssignments,
  initialClockEvents,
  todayAssignmentId,
  formatClock,
  canUpdateGuard,
  canCreateAssignment,
  canDeleteAssignment,
  isOwnRecord,
}: {
  guard: Guard;
  person: Person | null;
  shiftTemplates: ShiftTemplate[];
  initialAssignments: GuardAssignment[];
  initialClockEvents: GuardClockEvent[];
  /** The assignment covering today, which clock events are recorded against. */
  todayAssignmentId?: string;
  /** Clock format for times shown on this page: 12 or 24 hours. */
  formatClock: 12 | 24;
  canUpdateGuard: boolean;
  canCreateAssignment: boolean;
  canDeleteAssignment: boolean;
  isOwnRecord: boolean;
}) {
  const t = useTranslations("GuardsPage");
  const format = useFormatter();
  const locale = useLocale();
  const timeRange = (start: string, end: string) => formatTimeRange(start, end, formatClock, locale);
  const [ guard, setGuard ] = useState<Guard>(initialGuard);
  const [ assignments, setAssignments ] = useState<GuardAssignment[]>(initialAssignments);
  const [ clockEvents, setClockEvents ] = useState<GuardClockEvent[]>(initialClockEvents);
  const [ assignOpen, setAssignOpen ] = useState(false);
  const [ assignFormError, setAssignFormError ] = useState<ApiErrorCode | undefined>();
  const [ clockError, setClockError ] = useState<ApiErrorCode | undefined>();
  const [ listError, setListError ] = useState<ApiErrorCode | undefined>();
  const [ page, setPage ] = useState(1);
  const [ isPending, startTransition ] = useTransition();

  const templateById = useMemo(() => new Map(shiftTemplates.map((s) => [ s.id, s ])), [ shiftTemplates ]);

  // The latest event decides the state: an "in" with no later "out" means on duty.
  const latestEvent = useMemo(
    () => [ ...clockEvents ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0],
    [ clockEvents ]
  );
  const onDuty = latestEvent?.eventType === "in";
  const recentEvents = [ ...clockEvents ]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, RECENT_EVENTS);

  const formatDate = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { dateStyle: "medium" });
  const formatInstant = (value: string) =>
    format.dateTime(new Date(value), { dateStyle: "medium", timeStyle: "short", hour12: formatClock === 12 });

  /** Known API codes get their own message; anything else falls back to the generic one. */
  const errorText = (code: ApiErrorCode, scope: "clockErrors" | "listErrors" | "assignmentForm.errors") => {
    const key = `${scope}.${code}`;
    return t.has(key) ? t(key) : t("clockErrors.INTERNAL_ERROR");
  };

  const handleToggleActive = () => {
    startTransition(async () => {
      const result = await setGuardActiveAction(guard.id, !guard.isActive);
      if (result.error || !result.guard) return;
      setGuard(result.guard);
    });
  };

  const handleClock = (eventType: GuardClockEventType) => {
    setClockError(undefined);
    startTransition(async () => {
      const result = await clockGuardAction(guard.id, eventType, todayAssignmentId);
      if (result.error || !result.event) {
        setClockError(result.error ?? "INTERNAL_ERROR");
        return;
      }
      setClockEvents((prev) => [ ...prev, result.event! ]);
    });
  };

  const handleCreateAssignment = (values: ShiftAssignmentFormValues) => {
    setAssignFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("shiftTemplateId", values.shiftTemplateId);
      formData.set("startDate", values.startDate);
      formData.set("endDate", values.endDate);

      const result = await createGuardAssignmentAction(guard.id, formData);
      if (result.error || !result.assignment) {
        setAssignFormError(result.error ?? "INTERNAL_ERROR");
        return;
      }

      setAssignments((prev) => [ ...prev, result.assignment! ]);
      setAssignOpen(false);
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

  const assignmentFields: DynamicFieldConfig<ShiftAssignmentFormValues>[] = [
    {
      name: "shiftTemplateId",
      label: t("assignmentForm.shiftLabel"),
      placeholder: t("assignmentForm.shiftPlaceholder"),
      type: "select",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
      options: shiftTemplates.map((s) => ({ value: s.id, label: `${s.name} (${timeRange(s.startTime, s.endTime)})` })),
    },
    {
      name: "startDate",
      endName: "endDate",
      label: t("assignmentForm.rangeLabel"),
      placeholder: t("assignmentForm.rangePlaceholder"),
      type: "date-range",
      icon: <Icon name="calendar-range" size={18} strokeWidth={1.75} />,
    },
  ];

  const sortedAssignments = [ ...assignments ].sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  const pageCount = Math.max(1, Math.ceil(sortedAssignments.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleAssignments = sortedAssignments.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const showAssignmentActions = canDeleteAssignment;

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
          { icon: <Icon name="calendar-range" size={22} strokeWidth={1.75} />, value: assignments.length, label: t("assignments") },
          onDuty
            ? { dot: "normal", value: 1, label: t("onDuty") }
            : { icon: <Icon name="clock" size={22} strokeWidth={1.75} />, value: 0, label: t("onDuty") },
        ]}
        action={
          (canUpdateGuard || canCreateAssignment) && (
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
              {canCreateAssignment && (
                <PageActionButton
                  onClick={() => setAssignOpen(true)}
                  disabled={shiftTemplates.length === 0 || isPending}
                >
                  {t("addAssignment")}
                </PageActionButton>
              )}
            </div>
          )
        }
      />

      {isOwnRecord && (
        <DataPanel>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <Icon name="log-in" size={18} strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="font-heading text-xl font-bold text-brand-900">{t("clockTitle")}</h2>
                <p className="text-sm text-text-secondary">{t("clockDescription")}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <StatusPill tone={onDuty ? "normal" : "neutral"}>{onDuty ? t("onDuty") : t("offDuty")}</StatusPill>
              <RowActionButton
                icon={onDuty ? "log-out" : "log-in"}
                tone={onDuty ? "danger" : "brand"}
                onClick={() => handleClock(onDuty ? "out" : "in")}
                disabled={isPending}
              >
                {onDuty ? t("clockOut") : t("clockIn")}
              </RowActionButton>
            </div>
          </div>
          {clockError && (
            <p className="rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">
              {errorText(clockError, "clockErrors")}
            </p>
          )}
        </DataPanel>
      )}

      <DataPanel>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="calendar-range" size={18} strokeWidth={1.75} />
          </span>
          <h2 className="font-heading text-xl font-bold text-brand-900">{t("assignments")}</h2>
        </div>

        {listError && (
          <p className="rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">
            {errorText(listError, "listErrors")}
          </p>
        )}

        {sortedAssignments.length === 0 ? (
          <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("empty.assignments")} surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.schedule")}</Th>
                <Th>{t("table.period")}</Th>
                {showAssignmentActions && <Th>{t("table.actions")}</Th>}
              </tr>
            </thead>
            <tbody>
              {visibleAssignments.map((assignment) => {
                const template = templateById.get(assignment.shiftTemplateId);
                return (
                  <tr key={assignment.id} className={staticRowClass}>
                    <td className={tableCellClass}>
                      {template ? (
                        <span className="flex items-center gap-2 whitespace-nowrap text-text-primary">
                          <Icon name="clock" size={16} strokeWidth={1.75} className="text-brand-700" />
                          {template.name} · {timeRange(template.startTime, template.endTime)}
                        </span>
                      ) : (
                        <span className="text-text-secondary">—</span>
                      )}
                    </td>
                    <td className={tableCellClass}>
                      <span className="whitespace-nowrap text-text-primary">
                        {formatDate(assignment.startsOn)} – {formatDate(assignment.endsOn)}
                      </span>
                    </td>
                    {showAssignmentActions && (
                      <td className={tableCellClass}>
                        <button
                          type="button"
                          onClick={() => handleDeleteAssignment(assignment.id)}
                          aria-label={t("deleteAssignment")}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-secondary-50 hover:text-secondary-700"
                        >
                          <Icon name="trash-2" size={16} strokeWidth={1.75} />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}

        {visibleAssignments.length > 0 && pageCount > 1 && (
          <div className="flex items-center justify-end gap-2 text-sm text-text-secondary">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
              className="rounded-element px-3 py-1.5 hover:bg-surface-1 disabled:opacity-40"
            >
              {t("table.previousPage")}
            </button>
            <span>
              {currentPage} / {pageCount}
            </span>
            <button
              type="button"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
              className="rounded-element px-3 py-1.5 hover:bg-surface-1 disabled:opacity-40"
            >
              {t("table.nextPage")}
            </button>
          </div>
        )}
      </DataPanel>

      <DataPanel>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="history" size={18} strokeWidth={1.75} />
          </span>
          <h2 className="font-heading text-xl font-bold text-brand-900">{t("eventsTitle")}</h2>
        </div>

        {recentEvents.length === 0 ? (
          <EmptyState icon={<Icon name="inbox" size={26} strokeWidth={1.5} />} title={t("empty.events")} surface="element" />
        ) : (
          <ul className="flex flex-col">
            {recentEvents.map((event) => (
              <li
                key={event.id}
                className="flex items-center justify-between gap-3 border-b border-border/70 py-3 last:border-b-0"
              >
                <span className="flex items-center gap-2 font-semibold text-brand-900">
                  <Icon
                    name={event.eventType === "in" ? "log-in" : "log-out"}
                    size={16}
                    strokeWidth={1.75}
                    className="text-brand-700"
                  />
                  {event.eventType === "in" ? t("eventIn") : t("eventOut")}
                </span>
                <span className="text-sm whitespace-nowrap text-text-secondary">{formatInstant(event.occurredAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </DataPanel>

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={t("addAssignment")}
        description={t("addAssignmentDescription")}
        icon={<Icon name="calendar-range" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={assignmentFields}
          schema={shiftAssignmentSchema}
          onSubmit={handleCreateAssignment}
          translateError={(message) => t(`assignmentForm.validation.${message}`)}
          submitLabel={t("assignmentForm.submit")}
          submittingLabel={t("assignmentForm.submitting")}
          pending={isPending}
          formError={assignFormError ? errorText(assignFormError, "assignmentForm.errors") : undefined}
        />
      </Modal>
    </div>
  );
}
