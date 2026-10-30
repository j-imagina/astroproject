"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  DataPanel,
  DataToolbar,
  FilterSelect,
  RowMenuButton,
  SearchInput,
  StatusPill,
  TablePagination,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
  tableRowClass,
} from "@/components/ui/data-panel";
import { createTicketAction } from "./actions";
import { createTicketSchema, type CreateTicketFormValues } from "./validation";
import type { ApiErrorCode, SupportTicket, TicketStatus, TicketType } from "@/lib/auth/types";

type SortKey = "subject" | "type" | "status" | "date";
type SortDirection = "asc" | "desc";
type StatusFilter = TicketStatus | "all";
type TypeFilter = TicketType | "all";

const PAGE_SIZE = 10;

const STATUS_TONE: Record<TicketStatus, "attention" | "info" | "normal" | "neutral"> = {
  open: "attention",
  in_progress: "info",
  resolved: "normal",
  closed: "neutral",
};

const TICKET_TYPES: TicketType[] = [ "request", "complaint", "claim", "suggestion", "compliment" ];
const TICKET_STATUSES: TicketStatus[] = [ "open", "in_progress", "resolved", "closed" ];

export function SupportTicketsView({
  initialTickets,
  messageCounts,
  canCreate,
  defaultStatusFilter,
}: {
  initialTickets: SupportTicket[];
  /** Message count per ticket id, shown as a notification-style badge on each row. */
  messageCounts: Record<string, number>;
  canCreate: boolean;
  defaultStatusFilter: StatusFilter;
}) {
  const t = useTranslations("SupportTicketsPage");
  const format = useFormatter();
  const router = useRouter();
  const [ tickets, setTickets ] = useState<SupportTicket[]>(initialTickets);
  const [ query, setQuery ] = useState("");
  const [ statusFilter, setStatusFilter ] = useState<StatusFilter>(defaultStatusFilter);
  const [ typeFilter, setTypeFilter ] = useState<TypeFilter>("all");
  const [ sortKey, setSortKey ] = useState<SortKey>("date");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("desc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const statusCounts = tickets.reduce(
    (acc, ticket) => ({ ...acc, [ ticket.status ]: (acc[ ticket.status ] ?? 0) + 1 }),
    {} as Partial<Record<TicketStatus, number>>
  );

  const STATUS_TABS: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: t("status.all"), count: tickets.length },
    ...TICKET_STATUSES.map((status) => ({ key: status, label: t(`status.${status}`), count: statusCounts[ status ] ?? 0 })),
  ];

  const normalizedQuery = query.trim().toLowerCase();
  const sortedTickets = useMemo(() => {
    const byStatus = statusFilter === "all" ? tickets : tickets.filter((ticket) => ticket.status === statusFilter);
    const byType = typeFilter === "all" ? byStatus : byStatus.filter((ticket) => ticket.ticketType === typeFilter);
    const filtered = normalizedQuery
      ? byType.filter((ticket) => ticket.subject.toLowerCase().includes(normalizedQuery))
      : byType;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "subject") return a.subject.localeCompare(b.subject) * sign;
      if (sortKey === "type") return a.ticketType.localeCompare(b.ticketType) * sign;
      if (sortKey === "status") return a.status.localeCompare(b.status) * sign;
      return a.createdAt.localeCompare(b.createdAt) * sign;
    });
  }, [ tickets, statusFilter, typeFilter, normalizedQuery, sortKey, sortDirection ]);

  const pageCount = Math.max(1, Math.ceil(sortedTickets.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleTickets = sortedTickets.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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

  const handleCreateTicket = (values: CreateTicketFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("ticketType", values.ticketType);
      formData.set("subject", values.subject);
      formData.set("description", values.description);

      const result = await createTicketAction(formData);
      if (result.error || !result.ticket) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setTickets((prev) => [ result.ticket!, ...prev ]);
      setCreateOpen(false);
      router.push(`/admin/support-tickets/${result.ticket.id}`);
    });
  };

  const ticketFields: DynamicFieldConfig<CreateTicketFormValues>[] = [
    {
      name: "ticketType",
      label: t("form.typeLabel"),
      placeholder: t("form.typePlaceholder"),
      type: "select",
      icon: <Icon name="message-square-warning" size={18} strokeWidth={1.75} />,
      options: TICKET_TYPES.map((type) => ({ value: type, label: t(`type.${type}`) })),
    },
    {
      name: "subject",
      label: t("form.subjectLabel"),
      placeholder: t("form.subjectPlaceholder"),
      type: "text",
      icon: <Icon name="pencil-line" size={18} strokeWidth={1.75} />,
    },
    {
      name: "description",
      label: t("form.descriptionLabel"),
      placeholder: t("form.descriptionPlaceholder"),
      type: "text",
      icon: <Icon name="align-left" size={18} strokeWidth={1.75} />,
    },
  ];

  const columns: { key: SortKey; label: string }[] = [
    { key: "subject", label: t("table.subject") },
    { key: "type", label: t("table.type") },
    { key: "status", label: t("table.status") },
    { key: "date", label: t("table.date") },
  ];

  return (
    <div>
      <PageHeader
        tourId="tickets-header"
        icon={<Icon name="message-square-warning" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { icon: <Icon name="inbox" size={22} strokeWidth={1.75} />, value: tickets.length, label: t("stats.total") },
          { dot: "attention", value: statusCounts.open ?? 0, label: t("stats.open") },
        ]}
        action={canCreate && <PageActionButton onClick={() => setCreateOpen(true)}>{t("addTicket")}</PageActionButton>}
      />

      <DataPanel tourId="tickets-list">
        <DataToolbar tourId="tickets-search">
          <SearchInput value={query} onChange={handleSearch} placeholder={t("searchPlaceholder")} />
          {tickets.length > 0 && (
            <FilterSelect
              icon="circle-dot"
              label={t("table.status")}
              value={statusFilter}
              onChange={handleStatusFilter}
              options={STATUS_TABS.map((tab) => ({ value: tab.key, label: `${tab.label} (${tab.count})` }))}
            />
          )}
          <FilterSelect
            icon="tag"
            label={t("table.type")}
            value={typeFilter}
            onChange={(value) => {
              setTypeFilter(value);
              setPage(1);
            }}
            options={[
              { value: "all", label: t("filters.allTypes") },
              ...TICKET_TYPES.map((type) => ({ value: type, label: t(`type.${type}`) })),
            ]}
          />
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

        {tickets.length === 0 ? (
          <EmptyState icon={<Icon name="message-square-warning" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visibleTickets.length === 0 ? (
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
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {visibleTickets.map((ticket) => (
                <tr
                  key={ticket.id}
                  onClick={() => router.push(`/admin/support-tickets/${ticket.id}`)}
                  className={tableRowClass}
                >
                  <td className={tableCellClass}>
                    <div className="flex items-center gap-4">
                      <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                        <Icon name="message-square-warning" size={22} strokeWidth={1.75} />
                        {(messageCounts[ ticket.id ] ?? 0) > 0 && (
                          <span
                            className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary-500 px-1 text-[11px] font-semibold text-white ring-2 ring-surface-0"
                            aria-label={t("table.messageCount", { count: messageCounts[ ticket.id ] })}
                          >
                            {messageCounts[ ticket.id ] > 9 ? "9+" : messageCounts[ ticket.id ]}
                          </span>
                        )}
                      </span>
                      <p className="truncate text-base font-semibold text-brand-900">{ticket.subject}</p>
                    </div>
                  </td>
                  <td className={cn(tableCellClass, "text-text-primary")}>{t(`type.${ticket.ticketType}`)}</td>
                  <td className={tableCellClass}>
                    <StatusPill tone={STATUS_TONE[ ticket.status ]}>{t(`status.${ticket.status}`)}</StatusPill>
                  </td>
                  <td className={tableCellClass}>
                    <span className="flex items-center gap-3 whitespace-nowrap text-sm text-text-primary">
                      <Icon name="calendar" size={17} strokeWidth={1.75} className="text-brand-700" />
                      {format.dateTime(new Date(ticket.createdAt), { dateStyle: "medium" })}
                    </span>
                  </td>
                  <td className={tableCellClass}>
                    <RowMenuButton
                      label={t("table.openDetail")}
                      onClick={(event) => {
                        event.stopPropagation();
                        router.push(`/admin/support-tickets/${ticket.id}`);
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}

        {visibleTickets.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visibleTickets.length, total: sortedTickets.length })}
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
        title={t("addTicket")}
        description={t("addTicketDescription")}
        icon={<Icon name="message-square-warning" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={ticketFields}
          schema={createTicketSchema}
          onSubmit={handleCreateTicket}
          translateError={(message) => t(`form.validation.${message}`)}
          submitLabel={t("form.submit")}
          submittingLabel={t("form.submitting")}
          pending={isPending}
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
