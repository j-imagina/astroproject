"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { registerGuardAction, setGuardActiveAction } from "./actions";
import { registerGuardSchema, type RegisterGuardFormValues } from "./validation";
import type { ApiErrorCode, DocumentType, Guard, Person } from "@/lib/auth/types";

export type GuardEntry = { guard: Guard; person: Person | null };

type SortKey = "name" | "status";
type SortDirection = "asc" | "desc";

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
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const normalizedQuery = query.trim().toLowerCase();
  const sortedGuards = useMemo(() => {
    const filtered = normalizedQuery
      ? guards.filter(
          ({ guard, person }) =>
            guardName(person, "").toLowerCase().includes(normalizedQuery) ||
            (person?.documentNumber ?? "").toLowerCase().includes(normalizedQuery) ||
            (guard.isActive ? t("status.active") : t("status.inactive")).toLowerCase().includes(normalizedQuery)
        )
      : guards;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "status") return (Number(a.guard.isActive) - Number(b.guard.isActive)) * sign;
      return guardName(a.person, "").localeCompare(guardName(b.person, "")) * sign;
    });
  }, [ guards, normalizedQuery, sortKey, sortDirection, t ]);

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

  const columns: { key: SortKey; label: string }[] = [
    { key: "name", label: t("table.name") },
    { key: "status", label: t("table.status") },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">{t("title")}</h1>
          <p className="mt-1 text-sm font-normal text-text-secondary">{t("description")}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-stretch justify-between gap-3">
        <div className="flex flex-wrap items-stretch gap-3">
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-brand-50 text-brand-700">
              <Icon name="shield-check" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{guards.length}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("stats.total")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-secondary-50 text-secondary-700">
              <Icon name="shield-check" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{activeCount}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("stats.active")}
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
          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="flex items-center gap-2 rounded-pill bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
            >
              <Icon name="plus" size={16} strokeWidth={1.75} />
              {t("addGuard")}
            </button>
          )}
        </div>
      </div>

      {guards.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="shield-check" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("empty.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">{t("empty.description")}</p>
        </div>
      ) : visibleGuards.length === 0 ? (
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
                  {t("table.contact")}
                </th>
                {canUpdate && <th scope="col" className="px-4 py-2.5" />}
              </tr>
            </thead>
            <tbody>
              {visibleGuards.map((entry) => (
                <tr
                  key={entry.guard.id}
                  onClick={() => router.push(`/admin/guards/${entry.guard.id}`)}
                  className="cursor-pointer border-b border-border/60 bg-surface-0 last:border-b-0 hover:bg-surface-1"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                        <Icon name="shield-check" size={14} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text-primary">
                          {guardName(entry.person, t("unknownName"))}
                        </p>
                        {entry.person?.documentNumber && (
                          <p className="truncate text-xs font-normal text-text-secondary">
                            {entry.person.documentNumber}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={entry.guard.isActive ? "normal" : "neutral"}>
                      {entry.guard.isActive ? t("status.active") : t("status.inactive")}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {[ entry.person?.phone, entry.person?.email ].filter(Boolean).join(" · ") || "—"}
                  </td>
                  {canUpdate && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(event) => handleToggleActive(event, entry)}
                        className="rounded-pill border border-border/60 px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors duration-150 hover:bg-surface-1"
                      >
                        {entry.guard.isActive ? t("deactivate") : t("activate")}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {visibleGuards.length > 0 && pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs font-normal text-text-secondary">
            {t("table.pageInfo", {
              from: (currentPage - 1) * PAGE_SIZE + 1,
              to: Math.min(currentPage * PAGE_SIZE, sortedGuards.length),
              total: sortedGuards.length,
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
