"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { createPersonAction } from "./actions";
import { createPersonSchema, type CreatePersonFormValues } from "./validation";
import { PersonsTour } from "./persons-tour";
import type { ApiErrorCode, DocumentType, PersonDirectoryEntry, PersonRole, Tower, Unit } from "@/lib/auth/types";

export type TowerWithUnits = { tower: Tower; units: Unit[] };

type SortKey = "name" | "role" | "unit" | "roleSince";
type SortDirection = "asc" | "desc";

const PAGE_SIZE = 10;

const ROLE_BADGE_TONE: Record<PersonRole, "teal" | "secondary" | "neutral" | "info"> = {
  owner: "teal",
  resident: "secondary",
  guard: "neutral",
  admin: "info",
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
  condominiumId,
  initialEntries,
  towers,
  documentTypes,
  tourCompleted,
}: {
  condominiumId: string;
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
  const [ selectedRole, setSelectedRole ] = useState<"resident" | "owner" | "guard" | undefined>();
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

      const result = await createPersonAction(condominiumId, formData);
      if (result.error) {
        setFormError({ code: result.error, fields: result.fields });
        return;
      }

      setCreateOpen(false);
      setSelectedRole(undefined);
      router.refresh();
    });
  };

  const needsUnit = selectedRole === "resident" || selectedRole === "owner";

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
        { value: "guard", label: t("roles.guard") },
      ],
    },
    ...(needsUnit
      ? [
          {
            name: "unitId" as const,
            label: t("personForm.unitLabel"),
            placeholder: t("personForm.unitPlaceholder"),
            type: "select" as const,
            icon: <Icon name="door-closed" size={18} strokeWidth={1.75} />,
            options: allUnits,
          },
        ]
      : []),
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">{t("title")}</h1>
          <p className="mt-1 text-sm font-normal text-text-secondary">{t("description")}</p>
        </div>
        <PersonsTour initiallyCompleted={tourCompleted} />
      </div>

      <div className="mt-5 flex flex-wrap items-stretch justify-between gap-3">
        <div className="flex flex-wrap items-stretch gap-3" data-tour="persons-stats">
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-brand-50 text-brand-700">
              <Icon name="users" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{uniquePersonCount}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("stats.people")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-secondary-50 text-secondary-700">
              <Icon name="key-round" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{roleCounts.owner}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("roles.owner")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-brand-50 text-brand-700">
              <Icon name="user-round" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{roleCounts.resident}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("roles.resident")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-secondary-50 text-secondary-700">
              <Icon name="shield-check" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{roleCounts.guard}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("roles.guard")}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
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
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-pill border border-secondary-500/30 bg-surface-0 px-3.5 py-2 text-sm font-medium text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:border-secondary-500"
          >
            <Icon name="download" size={15} strokeWidth={1.75} />
            {t("exportCsv")}
          </button>
          <button
            type="button"
            data-tour="persons-add"
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 rounded-pill bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
          >
            <Icon name="plus" size={16} strokeWidth={1.75} />
            {t("addPerson")}
          </button>
        </div>
      </div>

      {initialEntries.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-border/60" data-tour="persons-roles">
          {ROLE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleRoleFilter(tab.key)}
              className={cn(
                "relative flex items-center gap-2 px-3 py-2.5 text-sm font-medium transition-colors",
                roleFilter === tab.key ? "text-brand-700" : "text-text-secondary hover:text-text-primary"
              )}
            >
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-pill px-1 text-[10px] font-bold",
                    roleFilter === tab.key ? "bg-brand-500 text-white" : "bg-surface-1 text-text-secondary"
                  )}
                >
                  {tab.count}
                </span>
              )}
              {roleFilter === tab.key && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand-500" />
              )}
            </button>
          ))}
        </div>
      )}

      {initialEntries.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="users" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("empty.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">{t("empty.description")}</p>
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
        <div className="mt-4 overflow-x-auto rounded-element ring-1 ring-border/60" data-tour="persons-table">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-brand-200/60 bg-brand-50">
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={cn(
                      "px-4 py-2.5 text-xs font-semibold text-brand-700 uppercase",
                      column.align === "right" && "text-right"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className={cn(
                        "inline-flex items-center gap-1 transition-colors hover:text-brand-900",
                        column.align === "right" && "flex-row-reverse"
                      )}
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
                  {t("table.contact")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.map((entry) => (
                <tr
                  key={`${entry.personId}-${entry.role}-${entry.condominiumId}`}
                  onClick={() => router.push(`/admin/persons/${entry.personId}`)}
                  className="cursor-pointer border-b border-border/60 bg-surface-0 last:border-b-0 hover:bg-surface-1"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                        <Icon name="user" size={14} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text-primary">{entryName(entry)}</p>
                        {entry.documentNumber && (
                          <p className="truncate text-xs font-normal text-text-secondary">
                            {entry.documentNumber}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={ROLE_BADGE_TONE[ entry.role ]}>{t(`roles.${entry.role}`)}</Badge>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {entry.unitNumber && entry.towerName
                      ? `${entry.towerName} · ${entry.unitNumber}`
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-right text-text-secondary">{formatDate(entry.roleSince)}</td>
                  <td className="px-4 py-3 text-text-secondary">
                    {[ entry.phone, entry.email ].filter(Boolean).join(" · ") || "—"}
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
        onClose={() => {
          setCreateOpen(false);
          setSelectedRole(undefined);
        }}
        title={t("addPerson")}
        description={t("addPersonDescription")}
        icon={<Icon name="user-plus" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={personFields}
          schema={createPersonSchema}
          onSubmit={handleCreatePerson}
          onFieldChange={(name, value) => {
            if (name === "role") setSelectedRole(value as "resident" | "owner" | "guard");
          }}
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
