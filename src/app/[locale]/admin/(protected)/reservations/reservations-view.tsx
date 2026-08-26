"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { createReservationAction, getAvailabilityAction } from "./actions";
import { createReservationSchema, type CreateReservationFormValues } from "./validation";
import type { ApiErrorCode, AvailabilitySlot, CommonAreaReservation, ReservationStatus } from "@/lib/auth/types";

export type ReservationEntry = {
  reservation: CommonAreaReservation;
  areaId: string;
  areaName?: string;
  personName?: string;
};

type CommonAreaOption = { id: string; name: string };
type PersonOption = { id: string; name: string };

type SortKey = "date" | "area" | "person" | "status";
type SortDirection = "asc" | "desc";
type StatusFilter = ReservationStatus | "all";

const PAGE_SIZE = 10;

const STATUS_TONE: Record<ReservationStatus, "attention" | "normal" | "neutral" | "urgent"> = {
  reserved: "attention",
  completed: "normal",
  cancelled: "neutral",
  no_show: "urgent",
};

const RESERVATION_STATUSES: ReservationStatus[] = [ "reserved", "completed", "cancelled", "no_show" ];

export function ReservationsView({
  initialEntries,
  areas,
  people,
  isAdmin,
  canCreate,
}: {
  initialEntries: ReservationEntry[];
  areas: CommonAreaOption[];
  people: PersonOption[];
  isAdmin: boolean;
  canCreate: boolean;
}) {
  const t = useTranslations("ReservationsPage");
  const format = useFormatter();
  const [ entries, setEntries ] = useState<ReservationEntry[]>(initialEntries);
  const [ query, setQuery ] = useState("");
  const [ statusFilter, setStatusFilter ] = useState<StatusFilter>("reserved");
  const [ sortKey, setSortKey ] = useState<SortKey>("date");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("desc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const [ checkAreaId, setCheckAreaId ] = useState<string | undefined>();
  const [ checkDate, setCheckDate ] = useState<string | undefined>();
  const [ availability, setAvailability ] = useState<AvailabilitySlot[] | null>(null);
  const [ isCheckingAvailability, setIsCheckingAvailability ] = useState(false);
  const availabilityRequestId = useRef(0);

  // Triggered directly from the area/date fields' onFieldChange below, not a
  // useEffect watching them — the fetch only ever needs to happen in
  // response to that specific interaction, so there's nothing to derive
  // reactively here. requestId guards against an older, slower request
  // overwriting a newer one's result if area/date change again mid-flight.
  const checkAvailability = (areaId: string | undefined, date: string | undefined) => {
    setAvailability(null);
    if (!areaId || !date) return;

    const requestId = ++availabilityRequestId.current;
    setIsCheckingAvailability(true);
    getAvailabilityAction(areaId, date).then((result) => {
      if (availabilityRequestId.current !== requestId) return;
      setAvailability(result.slots ?? []);
      setIsCheckingAvailability(false);
    });
  };

  const statusCounts = entries.reduce(
    (acc, entry) => ({ ...acc, [ entry.reservation.status ]: (acc[ entry.reservation.status ] ?? 0) + 1 }),
    {} as Partial<Record<ReservationStatus, number>>
  );

  const STATUS_TABS: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: t("status.all"), count: entries.length },
    { key: "reserved", label: t("status.reserved"), count: statusCounts.reserved ?? 0 },
    { key: "completed", label: t("status.completed"), count: statusCounts.completed ?? 0 },
    { key: "cancelled", label: t("status.cancelled"), count: statusCounts.cancelled ?? 0 },
    { key: "no_show", label: t("status.no_show"), count: statusCounts.no_show ?? 0 },
  ];

  const normalizedQuery = query.trim().toLowerCase();
  const sortedEntries = useMemo(() => {
    const byStatus =
      isAdmin && statusFilter !== "all" ? entries.filter((entry) => entry.reservation.status === statusFilter) : entries;

    const filtered = normalizedQuery
      ? byStatus.filter(
          (entry) =>
            (entry.areaName ?? "").toLowerCase().includes(normalizedQuery) ||
            (entry.personName ?? "").toLowerCase().includes(normalizedQuery)
        )
      : byStatus;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "area") return (a.areaName ?? "").localeCompare(b.areaName ?? "") * sign;
      if (sortKey === "person") return (a.personName ?? "").localeCompare(b.personName ?? "") * sign;
      if (sortKey === "status") return a.reservation.status.localeCompare(b.reservation.status) * sign;
      return a.reservation.reservationDate.localeCompare(b.reservation.reservationDate) * sign;
    });
  }, [ entries, isAdmin, statusFilter, normalizedQuery, sortKey, sortDirection ]);

  const pageCount = Math.max(1, Math.ceil(sortedEntries.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleEntries = sortedEntries.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const handleStatusFilter = (status: StatusFilter) => {
    setStatusFilter(status);
    setPage(1);
  };

  const handleCreate = (values: CreateReservationFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("commonAreaId", values.commonAreaId);
      formData.set("reservationDate", values.reservationDate);
      formData.set("startTime", values.startTime);
      formData.set("endTime", values.endTime);
      if (isAdmin) {
        if (values.personId) formData.set("personId", values.personId);
        if (values.status) formData.set("status", values.status);
        if (values.fee !== undefined) formData.set("fee", String(values.fee));
      }

      const result = await createReservationAction(formData);
      if (result.error || !result.reservation) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      const area = areas.find((a) => a.id === result.reservation!.commonAreaId);
      const person = people.find((p) => p.id === result.reservation!.personId);
      setEntries((prev) => [
        { reservation: result.reservation!, areaId: result.reservation!.commonAreaId, areaName: area?.name, personName: person?.name },
        ...prev,
      ]);
      setCreateOpen(false);
      setCheckAreaId(undefined);
      setCheckDate(undefined);
    });
  };

  const closeCreate = () => {
    setCreateOpen(false);
    setCheckAreaId(undefined);
    setCheckDate(undefined);
  };

  const reservationFields: DynamicFieldConfig<CreateReservationFormValues>[] = [
    {
      name: "commonAreaId",
      label: t("form.areaLabel"),
      placeholder: t("form.areaPlaceholder"),
      type: "select",
      icon: <Icon name="trees" size={18} strokeWidth={1.75} />,
      options: areas.map((area) => ({ value: area.id, label: area.name })),
    },
    {
      name: "reservationDate",
      label: t("form.dateLabel"),
      placeholder: t("form.datePlaceholder"),
      type: "date",
      icon: <Icon name="calendar" size={18} strokeWidth={1.75} />,
    },
    {
      name: "startTime",
      label: t("form.startTimeLabel"),
      placeholder: t("form.startTimePlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    {
      name: "endTime",
      label: t("form.endTimeLabel"),
      placeholder: t("form.endTimePlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    ...(isAdmin
      ? ([
          {
            name: "personId",
            label: t("form.personLabel"),
            placeholder: t("form.personPlaceholder"),
            type: "select",
            icon: <Icon name="user" size={18} strokeWidth={1.75} />,
            options: people.map((person) => ({ value: person.id, label: person.name })),
          },
          {
            name: "status",
            label: t("form.statusLabel"),
            placeholder: t("form.statusPlaceholder"),
            type: "select",
            icon: <Icon name="list-checks" size={18} strokeWidth={1.75} />,
            options: RESERVATION_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) })),
          },
          {
            name: "fee",
            label: t("form.feeLabel"),
            placeholder: t("form.feePlaceholder"),
            type: "number",
            icon: <Icon name="banknote" size={18} strokeWidth={1.75} />,
          },
        ] satisfies DynamicFieldConfig<CreateReservationFormValues>[])
      : []),
  ];

  const columns: { key: SortKey; label: string }[] = isAdmin
    ? [
        { key: "area", label: t("table.area") },
        { key: "person", label: t("table.person") },
        { key: "date", label: t("table.date") },
        { key: "status", label: t("table.status") },
      ]
    : [
        { key: "area", label: t("table.area") },
        { key: "date", label: t("table.date") },
        { key: "status", label: t("table.status") },
      ];

  const formatDate = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { dateStyle: "medium" });

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">
            {isAdmin ? t("title") : t("titleSelf")}
          </h1>
          <p className="mt-1 text-sm font-normal text-text-secondary">
            {isAdmin ? t("description") : t("descriptionSelf")}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative w-full sm:w-64">
          <Icon
            name="search"
            size={16}
            strokeWidth={1.75}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary"
          />
          <input
            type="text"
            value={query}
            onChange={(event) => handleSearch(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="w-full rounded-pill border border-border bg-surface-0 py-2 pl-9 pr-3 text-sm text-text-primary outline-none transition-colors placeholder:text-text-secondary focus:border-brand-500"
          />
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 rounded-pill bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
          >
            <Icon name="plus" size={16} strokeWidth={1.75} />
            {t("addReservation")}
          </button>
        )}
      </div>

      {isAdmin && entries.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-border/60">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleStatusFilter(tab.key)}
              className={cn(
                "relative flex items-center gap-2 px-3 py-2.5 text-sm font-medium transition-colors",
                statusFilter === tab.key ? "text-brand-700" : "text-text-secondary hover:text-text-primary"
              )}
            >
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-pill px-1 text-[10px] font-bold",
                    statusFilter === tab.key ? "bg-brand-500 text-white" : "bg-surface-1 text-text-secondary"
                  )}
                >
                  {tab.count}
                </span>
              )}
              {statusFilter === tab.key && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand-500" />
              )}
            </button>
          ))}
        </div>
      )}

      {entries.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="calendar-clock" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">
            {isAdmin ? t("empty.title") : t("empty.titleSelf")}
          </p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">
            {isAdmin ? t("empty.description") : t("empty.descriptionSelf")}
          </p>
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-1 text-text-secondary">
            <Icon name="search-x" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("noResults.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">
            {t("noResults.description", { query })}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-element ring-1 ring-border/60">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-brand-200/60 bg-brand-50">
                {columns.map((column) => (
                  <th key={column.key} scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-brand-700 uppercase">
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className="inline-flex items-center gap-1 transition-colors hover:text-brand-900"
                    >
                      {column.label}
                      <Icon
                        name={
                          sortKey === column.key
                            ? sortDirection === "asc"
                              ? "arrow-up"
                              : "arrow-down"
                            : "arrow-up-down"
                        }
                        size={12}
                        strokeWidth={2}
                        className={sortKey === column.key ? "text-brand-900" : "text-brand-700/50"}
                      />
                    </button>
                  </th>
                ))}
                <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-brand-700 uppercase">
                  {t("table.fee")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.map((entry) => (
                <tr
                  key={entry.reservation.id}
                  className="border-b border-border/60 bg-surface-0 last:border-b-0 hover:bg-surface-1"
                >
                  <td className="px-4 py-3">
                    {isAdmin ? (
                      <Link
                        href={`/admin/common-areas/${entry.areaId}`}
                        className="flex items-center gap-2.5 font-medium text-text-primary transition-colors hover:text-brand-700"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                          <Icon name="trees" size={14} strokeWidth={1.75} />
                        </span>
                        <span className="truncate">{entry.areaName ?? t("unknownArea")}</span>
                      </Link>
                    ) : (
                      <div className="flex items-center gap-2.5 font-medium text-text-primary">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                          <Icon name="trees" size={14} strokeWidth={1.75} />
                        </span>
                        <span className="truncate">{entry.areaName ?? t("unknownArea")}</span>
                      </div>
                    )}
                  </td>
                  {isAdmin && <td className="px-4 py-3 text-text-secondary">{entry.personName ?? t("unknownPerson")}</td>}
                  <td className="px-4 py-3">
                    <div>
                      <p className="text-text-primary">{formatDate(entry.reservation.reservationDate)}</p>
                      <p className="text-xs text-text-secondary">
                        {entry.reservation.startTime}–{entry.reservation.endTime}
                      </p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={STATUS_TONE[ entry.reservation.status ]}>
                      {t(`status.${entry.reservation.status}`)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {entry.reservation.fee !== undefined ? t("table.feeValue", { fee: entry.reservation.fee }) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {visibleEntries.length > 0 && pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs font-normal text-text-secondary">
            {t("table.pageInfo", {
              from: (currentPage - 1) * PAGE_SIZE + 1,
              to: Math.min(currentPage * PAGE_SIZE, sortedEntries.length),
              total: sortedEntries.length,
            })}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              aria-label={t("table.previousPage")}
              className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary transition-colors duration-150 hover:bg-surface-1 hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
            >
              <Icon name="chevron-left" size={16} strokeWidth={1.75} />
            </button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setPage(pageNumber)}
                aria-current={pageNumber === currentPage ? "page" : undefined}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-element text-sm font-medium transition-colors duration-150",
                  pageNumber === currentPage
                    ? "bg-brand-500 text-white"
                    : "text-text-secondary hover:bg-surface-1 hover:text-text-primary"
                )}
              >
                {pageNumber}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage((prev) => Math.min(pageCount, prev + 1))}
              disabled={currentPage === pageCount}
              aria-label={t("table.nextPage")}
              className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary transition-colors duration-150 hover:bg-surface-1 hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
            >
              <Icon name="chevron-right" size={16} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={closeCreate}
        title={t("addReservation")}
        description={t("addReservationDescription")}
        icon={<Icon name="calendar-check" size={20} strokeWidth={1.75} />}
      >
        {checkAreaId && checkDate && (
          <div className="mb-4 rounded-element bg-surface-1 px-4 py-3 text-sm">
            <p className="flex items-center gap-1.5 font-medium text-text-primary">
              <Icon name="calendar-search" size={15} strokeWidth={1.75} />
              {t("availability.title")}
            </p>
            {isCheckingAvailability ? (
              <p className="mt-1 text-text-secondary">{t("availability.loading")}</p>
            ) : availability && availability.length > 0 ? (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {availability.map((slot, index) => (
                  <li key={index}>
                    <Badge tone="urgent">
                      {slot.startTime.slice(0, 5)}–{slot.endTime.slice(0, 5)}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-text-secondary">{t("availability.free")}</p>
            )}
          </div>
        )}

        <DynamicForm
          fields={reservationFields}
          schema={createReservationSchema}
          onSubmit={handleCreate}
          translateError={(message) => t(`form.validation.${message}`)}
          submitLabel={t("form.submit")}
          submittingLabel={t("form.submitting")}
          pending={isPending}
          onFieldChange={(name, value) => {
            const nextAreaId = name === "commonAreaId" ? value || undefined : checkAreaId;
            const nextDate = name === "reservationDate" ? value || undefined : checkDate;
            if (name === "commonAreaId") setCheckAreaId(nextAreaId);
            if (name === "reservationDate") setCheckDate(nextDate);
            if (name === "commonAreaId" || name === "reservationDate") checkAvailability(nextAreaId, nextDate);
          }}
          formError={
            formError
              ? formError.fields?.length
                ? t("form.errors.VALIDATION_ERROR_FIELDS", { fields: formError.fields.join(", ") })
                : t(`form.errors.${formError.code}`)
              : undefined
          }
        />
      </Modal>
    </div>
  );
}
