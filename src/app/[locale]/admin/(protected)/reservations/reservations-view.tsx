"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { timeTo12Format } from "@/lib/time";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  Avatar,
  DataPanel,
  DataToolbar,
  FilterSelect,
  SearchInput,
  StatusPill,
  TablePagination,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
  tableRowClass,
} from "@/components/ui/data-panel";
import { createReservationAction, getAvailabilityAction } from "./actions";
import { createReservationSchema, type CreateReservationFormValues } from "./validation";
import type { ApiErrorCode, AvailabilitySlot, CommonAreaReservation, ReservationStatus } from "@/lib/auth/types";
import { toMoneyFormat } from "@/lib/money";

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

  const timeFormat = (start: string, end: string) => {
    const [ sHour, sMinute ] = start.split(":").map(Number);
    const [ eHour, eMinute ] = end.split(":").map(Number);

    const startDate = new Date(0, 0, 0, sHour, sMinute);
    const endDate = new Date(0, 0, 0, eHour, eMinute);

    return `${timeTo12Format(startDate)} – ${timeTo12Format(endDate)}`;
  }

  return (
    <div>
      <PageHeader
        icon={<Icon name="calendar-check" size={28} strokeWidth={1.75} />}
        title={isAdmin ? t("title") : t("titleSelf")}
        description={isAdmin ? t("description") : t("descriptionSelf")}
        stats={[
          { icon: <Icon name="calendar-clock" size={22} strokeWidth={1.75} />, value: entries.length, label: t("stats.total") },
          { dot: "normal", value: statusCounts.reserved ?? 0, label: t("status.reserved") },
        ]}
        action={canCreate && <PageActionButton onClick={() => setCreateOpen(true)}>{t("addReservation")}</PageActionButton>}
      />

      <DataPanel>
        <DataToolbar>
          <SearchInput value={query} onChange={handleSearch} placeholder={t("searchPlaceholder")} />
          {isAdmin && entries.length > 0 && (
            <FilterSelect
              icon="circle-dot"
              label={t("table.status")}
              value={statusFilter}
              onChange={handleStatusFilter}
              options={STATUS_TABS.map((tab) => ({ value: tab.key, label: `${tab.label} (${tab.count})` }))}
            />
          )}
          <FilterSelect
            icon="arrow-up-down"
            label={t("filters.sortBy")}
            value={sortKey}
            onChange={(value) => {
              setSortKey(value);
              setSortDirection(value === "date" ? "desc" : "asc");
              setPage(1);
            }}
            options={columns.map((column) => ({ value: column.key, label: column.label }))}
          />
        </DataToolbar>

        {entries.length === 0 ? (
          <EmptyState icon={<Icon name="calendar-clock" size={26} strokeWidth={1.5} />} title={isAdmin ? t("empty.title") : t("empty.titleSelf")} description={isAdmin ? t("empty.description") : t("empty.descriptionSelf")} surface="element" />
        ) : visibleEntries.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("noResults.title")} description={t("noResults.description", { query })} tone="neutral" surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                {columns.map((column) => (
                  <Th key={column.key} onSort={() => toggleSort(column.key)} sorted={sortKey === column.key && sortDirection}>
                    {column.label}
                  </Th>
                ))}
                <Th>{t("table.fee")}</Th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.map((entry) => {
                const areaContent = (
                  <>
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                      <Icon name="trees" size={22} strokeWidth={1.75} />
                    </span>
                    <span className="truncate text-base font-semibold">{entry.areaName ?? t("unknownArea")}</span>
                  </>
                );
                const personName = entry.personName ?? t("unknownPerson");
                return (
                  <tr key={entry.reservation.id} className={cn(tableRowClass, "cursor-default")}>
                    <td className={tableCellClass}>
                      {isAdmin ? (
                        <Link
                          href={`/admin/common-areas/${entry.areaId}`}
                          className="flex items-center gap-4 text-brand-900 transition-colors hover:text-brand-500"
                        >
                          {areaContent}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-4 text-brand-900">{areaContent}</div>
                      )}
                    </td>
                    {isAdmin && (
                      <td className={tableCellClass}>
                        <div className="flex items-center gap-3">
                          <Avatar name={personName} size={40} />
                          <span className="truncate text-sm font-medium text-text-primary">{personName}</span>
                        </div>
                      </td>
                    )}
                    <td className={tableCellClass}>
                      <div className="flex flex-col gap-1.5 text-sm text-text-primary">
                        <span className="flex items-center gap-3 whitespace-nowrap">
                          <Icon name="calendar" size={17} strokeWidth={1.75} className="text-brand-700" />
                          {formatDate(entry.reservation.reservationDate)}
                        </span>
                        <span className="flex items-center gap-3 whitespace-nowrap text-text-secondary">
                          <Icon name="clock" size={17} strokeWidth={1.75} className="text-brand-700" />
                          {timeFormat(entry.reservation.startTime, entry.reservation.endTime)}
                        </span>
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill tone={STATUS_TONE[ entry.reservation.status ]}>
                        {t(`status.${entry.reservation.status}`)}
                      </StatusPill>
                    </td>
                    <td className={tableCellClass}>
                      {entry.reservation.fee !== undefined ? (
                        <span className="text-text-primary">{toMoneyFormat(entry.reservation.fee, "COP")}</span>
                      ) : (
                        <span className="text-text-secondary">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}

        {visibleEntries.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visibleEntries.length, total: sortedEntries.length })}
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
