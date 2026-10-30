"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageActionButton, PageHeader } from "@/components/ui/page-header";
import {
  Avatar,
  DataPanel,
  DataToolbar,
  FilterSelect,
  RowActionButton,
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
import { registerGuardAction, setGuardActiveAction } from "./actions";
import { registerGuardSchema, type RegisterGuardFormValues } from "./validation";
import type { ApiErrorCode, DocumentType, Guard, Person } from "@/lib/auth/types";

export type GuardEntry = { guard: Guard; person: Person | null };

type SortKey = "name" | "status";
type SortDirection = "asc" | "desc";
type StatusFilter = "all" | "active" | "inactive";

const PAGE_SIZE = 10;

function guardName(person: Person | null, fallback: string): string {
  if (!person) return fallback;
  return `${person.firstName} ${person.lastName}`.trim();
}

export function GuardsView({
  initialGuards,
  condominiumId,
  documentTypes,
  canCreate,
  canUpdate,
}: {
  initialGuards: GuardEntry[];
  condominiumId: string;
  documentTypes: DocumentType[];
  canCreate: boolean;
  canUpdate: boolean;
}) {
  const t = useTranslations("GuardsPage");
  const router = useRouter();
  const [ guards, setGuards ] = useState<GuardEntry[]>(initialGuards);
  const [ query, setQuery ] = useState("");
  const [ statusFilter, setStatusFilter ] = useState<StatusFilter>("all");
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const normalizedQuery = query.trim().toLowerCase();
  const sortedGuards = useMemo(() => {
    const byStatus =
      statusFilter === "all" ? guards : guards.filter(({ guard }) => guard.isActive === (statusFilter === "active"));
    const filtered = normalizedQuery
      ? byStatus.filter(
          ({ guard, person }) =>
            guardName(person, "").toLowerCase().includes(normalizedQuery) ||
            (person?.documentNumber ?? "").toLowerCase().includes(normalizedQuery) ||
            (guard.isActive ? t("status.active") : t("status.inactive")).toLowerCase().includes(normalizedQuery)
        )
      : byStatus;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "status") return (Number(a.guard.isActive) - Number(b.guard.isActive)) * sign;
      return guardName(a.person, "").localeCompare(guardName(b.person, "")) * sign;
    });
  }, [ guards, statusFilter, normalizedQuery, sortKey, sortDirection, t ]);

  const activeCount = guards.filter(({ guard }) => guard.isActive).length;

  const pageCount = Math.max(1, Math.ceil(sortedGuards.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleGuards = sortedGuards.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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

  const handleRegisterGuard = (values: RegisterGuardFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("documentTypeId", values.documentTypeId);
      formData.set("documentNumber", values.documentNumber);
      formData.set("firstName", values.firstName);
      formData.set("lastName", values.lastName);
      if (values.phone) formData.set("phone", values.phone);
      if (values.email) formData.set("email", values.email);

      const result = await registerGuardAction(condominiumId, formData);
      if (result.error) {
        setFormError({ code: result.error, fields: result.fields });
        return;
      }

      setCreateOpen(false);
      router.refresh();
    });
  };

  const handleToggleActive = (event: React.MouseEvent, entry: GuardEntry) => {
    event.stopPropagation();
    startTransition(async () => {
      const result = await setGuardActiveAction(entry.guard.id, !entry.guard.isActive);
      if (result.error || !result.guard) return;
      setGuards((prev) => prev.map((g) => (g.guard.id === entry.guard.id ? { ...g, guard: result.guard! } : g)));
    });
  };

  const guardFields: DynamicFieldConfig<RegisterGuardFormValues>[] = [
    {
      name: "firstName",
      label: t("form.firstNameLabel"),
      placeholder: t("form.firstNamePlaceholder"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
    },
    {
      name: "lastName",
      label: t("form.lastNameLabel"),
      placeholder: t("form.lastNamePlaceholder"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
    },
    {
      name: "documentTypeId",
      label: t("form.documentTypeLabel"),
      placeholder: t("form.documentTypePlaceholder"),
      type: "select",
      icon: <Icon name="badge-check" size={18} strokeWidth={1.75} />,
      options: documentTypes.map((docType) => ({ value: docType.id, label: docType.name })),
    },
    {
      name: "documentNumber",
      label: t("form.documentNumberLabel"),
      placeholder: t("form.documentNumberPlaceholder"),
      type: "text",
      icon: <Icon name="hash" size={18} strokeWidth={1.75} />,
    },
    {
      name: "phone",
      label: t("form.phoneLabel"),
      type: "tel",
      icon: <Icon name="phone" size={18} strokeWidth={1.75} />,
    },
    {
      name: "email",
      label: t("form.emailLabel"),
      type: "email",
      icon: <Icon name="mail" size={18} strokeWidth={1.75} />,
    },
  ];

  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: "all", label: t("filters.allStatuses") },
    { value: "active", label: t("status.active") },
    { value: "inactive", label: t("status.inactive") },
  ];

  return (
    <div>
      <PageHeader
        tourId="guards-header"
        icon={<Icon name="shield-check" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { icon: <Icon name="users" size={22} strokeWidth={1.75} />, value: guards.length, label: t("stats.total") },
          { dot: "normal", value: activeCount, label: t("stats.active") },
        ]}
        action={
          canCreate && <PageActionButton onClick={() => setCreateOpen(true)}>{t("addGuard")}</PageActionButton>
        }
      />

      <DataPanel tourId="guards-list">
        <DataToolbar tourId="guards-search">
          <SearchInput value={query} onChange={handleSearch} placeholder={t("searchPlaceholder")} />
          <FilterSelect
            icon="circle-dot"
            label={t("table.status")}
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
            options={statusOptions}
          />
          <FilterSelect
            icon="arrow-up-down"
            label={t("filters.sortBy")}
            value={sortKey}
            onChange={(value) => {
              setSortKey(value);
              setSortDirection("asc");
              setPage(1);
            }}
            options={[
              { value: "name", label: t("table.name") },
              { value: "status", label: t("table.status") },
            ]}
          />
        </DataToolbar>

        {guards.length === 0 ? (
          <EmptyState icon={<Icon name="shield-check" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visibleGuards.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("noResults.title")} description={t("noResults.description", { query })} tone="neutral" surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th onSort={() => toggleSort("name")} sorted={sortKey === "name" && sortDirection}>{t("table.name")}</Th>
                <Th onSort={() => toggleSort("status")} sorted={sortKey === "status" && sortDirection}>{t("table.status")}</Th>
                <Th>{t("table.contact")}</Th>
                {canUpdate && <Th>{t("table.actions")}</Th>}
              </tr>
            </thead>
            <tbody>
              {visibleGuards.map((entry) => {
                const name = guardName(entry.person, t("unknownName"));
                return (
                  <tr
                    key={entry.guard.id}
                    onClick={() => router.push(`/admin/guards/${entry.guard.id}`)}
                    className={tableRowClass}
                  >
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-5">
                        <Avatar name={name} size={64} />
                        <div className="min-w-0">
                          <p className="truncate text-base font-semibold text-brand-900">{name}</p>
                          {entry.person?.documentNumber && (
                            <p className="mt-0.5 truncate text-sm font-normal text-text-secondary">
                              {entry.person.documentNumber}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      <StatusPill tone={entry.guard.isActive ? "normal" : "neutral"}>
                        {entry.guard.isActive ? t("status.active") : t("status.inactive")}
                      </StatusPill>
                    </td>
                    <td className={tableCellClass}>
                      {entry.person?.phone || entry.person?.email ? (
                        <div className="flex flex-col gap-2 text-sm text-text-primary">
                          {entry.person?.phone && (
                            <span className="flex items-center gap-3">
                              <Icon name="phone" size={17} strokeWidth={1.75} className="text-brand-700" />
                              {entry.person.phone}
                            </span>
                          )}
                          {entry.person?.email && (
                            <span className="flex items-center gap-3">
                              <Icon name="mail" size={17} strokeWidth={1.75} className="text-brand-700" />
                              <span className="truncate">{entry.person.email}</span>
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-text-secondary">—</span>
                      )}
                    </td>
                    {canUpdate && (
                      <td className={tableCellClass}>
                        <div className="flex items-center justify-between gap-3">
                          <RowActionButton
                            icon="power"
                            tone={entry.guard.isActive ? "danger" : "brand"}
                            onClick={(event) => handleToggleActive(event, entry)}
                            disabled={isPending}
                          >
                            {entry.guard.isActive ? t("deactivate") : t("activate")}
                          </RowActionButton>
                          <RowMenuButton
                            label={t("table.openDetail")}
                            onClick={(event) => {
                              event.stopPropagation();
                              router.push(`/admin/guards/${entry.guard.id}`);
                            }}
                          />
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}

        {visibleGuards.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visibleGuards.length, total: sortedGuards.length })}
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
        title={t("addGuard")}
        description={t("addGuardDescription")}
        icon={<Icon name="shield-check" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={guardFields}
          schema={registerGuardSchema}
          onSubmit={handleRegisterGuard}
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
