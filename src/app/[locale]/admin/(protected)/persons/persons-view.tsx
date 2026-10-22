"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageActionButton, PageHeader, StatChip } from "@/components/ui/page-header";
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
import { cn } from "@/lib/cn";
import { createPersonAction } from "./actions";
import { createPersonSchema, type CreatePersonFormValues } from "./validation";
import { PersonsTour } from "./persons-tour";
import type { ApiErrorCode, DocumentType, PersonDirectoryEntry, PersonRole, Tower, Unit } from "@/lib/auth/types";

export type TowerWithUnits = { tower: Tower; units: Unit[] };

type SortKey = "name" | "role" | "unit" | "roleSince";
type SortDirection = "asc" | "desc";

const PAGE_SIZE = 10;

const ROLE_PILL_TONE: Record<PersonRole, "normal" | "attention" | "neutral" | "info"> = {
  owner: "info",
  resident: "normal",
  guard: "neutral",
  admin: "attention",
};

function entryName(entry: PersonDirectoryEntry): string {
  return `${entry.firstName} ${entry.lastName}`.trim();
}

function compareEntries(
  a: PersonDirectoryEntry,
  b: PersonDirectoryEntry,
  key: SortKey,
  direction: SortDirection
): number {
  const sign = direction === "asc" ? 1 : -1;

  if (key === "name") return entryName(a).localeCompare(entryName(b)) * sign;
  if (key === "role") return a.role.localeCompare(b.role) * sign;
  if (key === "unit") return (a.unitNumber ?? "").localeCompare(b.unitNumber ?? "") * sign;
  return (a.roleSince ?? "").localeCompare(b.roleSince ?? "") * sign;
}

export function PersonsView({
  initialEntries,
  towers,
  documentTypes,
  tourCompleted,
}: {
  initialEntries: PersonDirectoryEntry[];
  towers: TowerWithUnits[];
  documentTypes: DocumentType[];
  tourCompleted: boolean;
}) {
  const t = useTranslations("PersonsPage");
  const format = useFormatter();
  const router = useRouter();
  const [ query, setQuery ] = useState("");
  const [ roleFilter, setRoleFilter ] = useState<PersonRole | "all">("all");
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const roleCounts = useMemo(() => {
    const counts: Record<PersonRole, number> = { owner: 0, resident: 0, guard: 0, admin: 0 };
    for (const entry of initialEntries) counts[ entry.role ] += 1;
    return counts;
  }, [ initialEntries ]);

  const uniquePersonCount = useMemo(
    () => new Set(initialEntries.map((entry) => entry.personId)).size,
    [ initialEntries ]
  );

  const normalizedQuery = query.trim().toLowerCase();
  const sortedEntries = useMemo(() => {
    const byRole = roleFilter === "all" ? initialEntries : initialEntries.filter((e) => e.role === roleFilter);
    const filtered = normalizedQuery
      ? byRole.filter(
          (entry) =>
            entryName(entry).toLowerCase().includes(normalizedQuery) ||
            (entry.documentNumber ?? "").toLowerCase().includes(normalizedQuery) ||
            (entry.unitNumber ?? "").toLowerCase().includes(normalizedQuery)
        )
      : byRole;
    return [ ...filtered ].sort((a, b) => compareEntries(a, b, sortKey, sortDirection));
  }, [ initialEntries, roleFilter, normalizedQuery, sortKey, sortDirection ]);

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

  const handleRoleFilter = (role: PersonRole | "all") => {
    setRoleFilter(role);
    setPage(1);
  };

  const formatDate = (value?: string) =>
    value ? format.dateTime(new Date(value), { dateStyle: "medium" }) : "—";

  const columns: { key: SortKey; label: string; align?: "right" }[] = [
    { key: "name", label: t("table.name") },
    { key: "role", label: t("table.role") },
    { key: "unit", label: t("table.unit") },
    { key: "roleSince", label: t("table.since"), align: "right" },
  ];

  const ROLE_TABS: { key: PersonRole | "all"; label: string; count: number }[] = [
    { key: "all", label: t("roles.all"), count: initialEntries.length },
    { key: "owner", label: t("roles.owner"), count: roleCounts.owner },
    { key: "resident", label: t("roles.resident"), count: roleCounts.resident },
    { key: "guard", label: t("roles.guard"), count: roleCounts.guard },
    { key: "admin", label: t("roles.admin"), count: roleCounts.admin },
  ];

  const handleExportCsv = () => {
    const header = [ t("table.name"), t("table.document"), t("table.role"), t("table.unit"), t("table.since"), t("table.contact") ];
    const rows = sortedEntries.map((entry) => [
      entryName(entry),
      entry.documentNumber ?? "",
      t(`roles.${entry.role}`),
      entry.unitNumber && entry.towerName ? `${entry.towerName} · ${entry.unitNumber}` : "",
      formatDate(entry.roleSince),
      [ entry.phone, entry.email ].filter(Boolean).join(" / "),
    ]);
    const csv = [ header, ...rows ]
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([ `﻿${csv}` ], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "personas.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const allUnits = useMemo(
    () =>
      towers.flatMap(({ tower, units }) =>
        units.map((unit) => ({
          value: unit.id,
          label: `${tower.name} · ${t("unitLabel", { number: unit.number })}`,
        }))
      ),
    [ towers, t ]
  );

  const handleCreatePerson = (values: CreatePersonFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("role", values.role);
      if (values.unitId) formData.set("unitId", values.unitId);
      formData.set("documentTypeId", values.documentTypeId);
      formData.set("documentNumber", values.documentNumber);

      const result = await createPersonAction(formData);
      if (result.error) {
        setFormError({ code: result.error, fields: result.fields });
        return;
      }

      setCreateOpen(false);
      router.refresh();
    });
  };

  const personFields: DynamicFieldConfig<CreatePersonFormValues>[] = [
    {
      name: "role",
      label: t("personForm.roleLabel"),
      placeholder: t("personForm.rolePlaceholder"),
      type: "select",
      icon: <Icon name="user-check" size={18} strokeWidth={1.75} />,
      options: [
        { value: "resident", label: t("roles.resident") },
        { value: "owner", label: t("roles.owner") },
      ],
    },
    {
      name: "unitId",
      label: t("personForm.unitLabel"),
      placeholder: t("personForm.unitPlaceholder"),
      type: "select",
      icon: <Icon name="door-closed" size={18} strokeWidth={1.75} />,
      options: allUnits,
    },
    {
      name: "documentTypeId",
      label: t("personForm.documentTypeLabel"),
      placeholder: t("personForm.documentTypePlaceholder"),
      type: "select",
      icon: <Icon name="badge-check" size={18} strokeWidth={1.75} />,
      options: documentTypes.map((docType) => ({
        value: docType.id,
        label: docType.code && t.has(`personForm.documentTypes.${docType.code}`)
          ? t(`personForm.documentTypes.${docType.code}`)
          : docType.name,
      })),
    },
    {
      name: "documentNumber",
      label: t("personForm.documentNumberLabel"),
      placeholder: t("personForm.documentNumberPlaceholder"),
      type: "text",
      icon: <Icon name="hash" size={18} strokeWidth={1.75} />,
    },
  ];

  return (
    <div>
      <PageHeader
        icon={<Icon name="users" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        action={
          <>
            <div className="flex flex-wrap items-center gap-4" data-tour="persons-stats">
              <StatChip
                stat={{ icon: <Icon name="users" size={22} strokeWidth={1.75} />, value: uniquePersonCount, label: t("stats.people") }}
              />
              <StatChip
                stat={{ icon: <Icon name="key-round" size={22} strokeWidth={1.75} />, value: roleCounts.owner, label: t("roles.owner") }}
              />
              <StatChip
                stat={{ icon: <Icon name="user-round" size={22} strokeWidth={1.75} />, value: roleCounts.resident, label: t("roles.resident") }}
              />
            </div>
            <PersonsTour initiallyCompleted={tourCompleted} />
            <div data-tour="persons-add">
              <PageActionButton onClick={() => setCreateOpen(true)}>{t("addPerson")}</PageActionButton>
            </div>
          </>
        }
      />

      <DataPanel>
        <DataToolbar>
          <SearchInput value={query} onChange={handleSearch} placeholder={t("searchPlaceholder")} />
          <FilterSelect
            icon="arrow-up-down"
            label={t("filters.sortBy")}
            value={sortKey}
            onChange={(value) => {
              setSortKey(value);
              setSortDirection("asc");
              setPage(1);
            }}
            options={columns.map((column) => ({ value: column.key, label: column.label }))}
          />
          <div className="sm:ml-auto">
            <RowActionButton icon="download" onClick={handleExportCsv}>
              {t("exportCsv")}
            </RowActionButton>
          </div>
        </DataToolbar>

        {initialEntries.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2" data-tour="persons-roles">
            {ROLE_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleRoleFilter(tab.key)}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors duration-150",
                  roleFilter === tab.key
                    ? "bg-brand-50 font-semibold text-brand-900 ring-1 ring-brand-200/60"
                    : "font-medium text-text-secondary hover:bg-surface-1 hover:text-text-primary"
                )}
              >
                {tab.label}
                {tab.count > 0 && (
                  <span
                    className={cn(
                      "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
                      roleFilter === tab.key ? "btn-gradient text-white" : "bg-surface-2 text-text-secondary"
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {initialEntries.length === 0 ? (
          <EmptyState icon={<Icon name="users" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visibleEntries.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("noResults.title")} description={t("noResults.description", { query })} tone="neutral" surface="element" />
        ) : (
          <div data-tour="persons-table">
            <TableShell>
              <thead>
                <tr className={tableHeadRowClass}>
                  {columns.map((column) => (
                    <Th
                      key={column.key}
                      align={column.align}
                      onSort={() => toggleSort(column.key)}
                      sorted={sortKey === column.key && sortDirection}
                    >
                      {column.label}
                    </Th>
                  ))}
                  <Th>{t("table.contact")}</Th>
                  <Th>
                    <span className="sr-only">{t("table.actions")}</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {visibleEntries.map((entry) => {
                  const name = entryName(entry);
                  return (
                    <tr
                      key={`${entry.personId}-${entry.role}-${entry.condominiumId}`}
                      onClick={() => router.push(`/admin/persons/${entry.personId}`)}
                      className={tableRowClass}
                    >
                      <td className={tableCellClass}>
                        <div className="flex items-center gap-4">
                          <Avatar name={name} size={52} />
                          <div className="min-w-0">
                            <p className="truncate text-base font-semibold text-brand-900">{name}</p>
                            {entry.documentNumber && (
                              <p className="mt-0.5 truncate text-sm font-normal text-text-secondary">
                                {entry.documentNumber}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className={tableCellClass}>
                        <StatusPill tone={ROLE_PILL_TONE[ entry.role ]}>{t(`roles.${entry.role}`)}</StatusPill>
                      </td>
                      <td className={cn(tableCellClass, "text-text-primary")}>
                        {entry.unitNumber && entry.towerName ? (
                          <span className="flex items-center gap-2.5 whitespace-nowrap">
                            <Icon name="door-closed" size={17} strokeWidth={1.75} className="text-brand-700" />
                            {entry.towerName} · {entry.unitNumber}
                          </span>
                        ) : (
                          <span className="text-text-secondary">—</span>
                        )}
                      </td>
                      <td className={cn(tableCellClass, "text-right whitespace-nowrap text-text-secondary")}>
                        {formatDate(entry.roleSince)}
                      </td>
                      <td className={tableCellClass}>
                        {entry.phone || entry.email ? (
                          <div className="flex flex-col gap-2 text-sm text-text-primary">
                            {entry.phone && (
                              <span className="flex items-center gap-3">
                                <Icon name="phone" size={17} strokeWidth={1.75} className="text-brand-700" />
                                {entry.phone}
                              </span>
                            )}
                            {entry.email && (
                              <span className="flex items-center gap-3">
                                <Icon name="mail" size={17} strokeWidth={1.75} className="text-brand-700" />
                                <span className="truncate">{entry.email}</span>
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-text-secondary">—</span>
                        )}
                      </td>
                      <td className={cn(tableCellClass, "text-right")}>
                        <RowMenuButton
                          label={t("table.openDetail")}
                          onClick={(event) => {
                            event.stopPropagation();
                            router.push(`/admin/persons/${entry.personId}`);
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableShell>
          </div>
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
        onClose={() => setCreateOpen(false)}
        title={t("addPerson")}
        description={t("addPersonDescription")}
        icon={<Icon name="user-plus" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={personFields}
          schema={createPersonSchema}
          onSubmit={handleCreatePerson}
          translateError={(message) => t(`personForm.validation.${message}`)}
          submitLabel={t("personForm.submit")}
          submittingLabel={t("personForm.submitting")}
          pending={isPending}
          formError={
            formError
              ? formError.fields?.length
                ? t("personForm.errors.VALIDATION_ERROR_FIELDS", {
                    fields: formError.fields
                      .map((field) =>
                        t.has(`personForm.fieldNames.${field}`)
                          ? t(`personForm.fieldNames.${field}`)
                          : field
                      )
                      .join(", "),
                  })
                : t(`personForm.errors.${formError.code}`)
              : undefined
          }
        />
      </Modal>
    </div>
  );
}
