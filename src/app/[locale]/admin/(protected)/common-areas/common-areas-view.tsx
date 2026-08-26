"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { createCommonAreaAction } from "./actions";
import { commonAreaSchema, type CommonAreaFormValues } from "./validation";
import type { ApiErrorCode, CommonArea } from "@/lib/auth/types";

type SortKey = "name" | "reservation";
type SortDirection = "asc" | "desc";

const PAGE_SIZE = 10;

export function CommonAreasView({
  initialAreas,
  condominiumId,
  canCreate,
}: {
  initialAreas: CommonArea[];
  condominiumId: string;
  canCreate: boolean;
}) {
  const t = useTranslations("CommonAreasPage");
  const router = useRouter();
  const [ areas, setAreas ] = useState<CommonArea[]>(initialAreas);
  const [ query, setQuery ] = useState("");
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ createRequiresExtraFee, setCreateRequiresExtraFee ] = useState<string | undefined>();
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const normalizedQuery = query.trim().toLowerCase();
  const sortedAreas = useMemo(() => {
    const filtered = normalizedQuery
      ? areas.filter(
          (area) =>
            area.name.toLowerCase().includes(normalizedQuery) ||
            (area.description ?? "").toLowerCase().includes(normalizedQuery)
        )
      : areas;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "reservation") return (Number(a.requiresReservation) - Number(b.requiresReservation)) * sign;
      return a.name.localeCompare(b.name) * sign;
    });
  }, [ areas, normalizedQuery, sortKey, sortDirection ]);

  const reservableCount = areas.filter((area) => area.requiresReservation).length;

  const pageCount = Math.max(1, Math.ceil(sortedAreas.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleAreas = sortedAreas.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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

  const handleCreateArea = (values: CommonAreaFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      if (values.description) formData.set("description", values.description);
      if (values.opensAt) formData.set("opensAt", values.opensAt);
      if (values.closesAt) formData.set("closesAt", values.closesAt);
      if (values.requiresReservation !== undefined) {
        formData.set("requiresReservation", values.requiresReservation ? "yes" : "no");
      }
      if (values.requiresExtraFee !== undefined) {
        formData.set("requiresExtraFee", values.requiresExtraFee ? "yes" : "no");
      }
      if (values.requiresExtraFee && values.reservationFee !== undefined) {
        formData.set("reservationFee", String(values.reservationFee));
      }

      const result = await createCommonAreaAction(condominiumId, formData);
      if (result.error || !result.area) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setAreas((prev) => [ ...prev, result.area! ]);
      setCreateOpen(false);
    });
  };

  const areaFields: DynamicFieldConfig<CommonAreaFormValues>[] = [
    {
      name: "name",
      label: t("form.nameLabel"),
      placeholder: t("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="trees" size={18} strokeWidth={1.75} />,
    },
    {
      name: "description",
      label: t("form.descriptionLabel"),
      placeholder: t("form.descriptionPlaceholder"),
      type: "text",
      icon: <Icon name="align-left" size={18} strokeWidth={1.75} />,
    },
    {
      name: "opensAt",
      label: t("form.opensAtLabel"),
      placeholder: t("form.opensAtPlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    {
      name: "closesAt",
      label: t("form.closesAtLabel"),
      placeholder: t("form.closesAtPlaceholder"),
      type: "time",
      icon: <Icon name="clock" size={18} strokeWidth={1.75} />,
    },
    {
      name: "requiresReservation",
      label: t("form.requiresReservationLabel"),
      placeholder: t("form.yesNoPlaceholder"),
      type: "select",
      icon: <Icon name="calendar-check" size={18} strokeWidth={1.75} />,
      options: [
        { value: "yes", label: t("form.yes") },
        { value: "no", label: t("form.no") },
      ],
    },
    {
      name: "requiresExtraFee",
      label: t("form.requiresExtraFeeLabel"),
      placeholder: t("form.yesNoPlaceholder"),
      type: "select",
      icon: <Icon name="coins" size={18} strokeWidth={1.75} />,
      options: [
        { value: "yes", label: t("form.yes") },
        { value: "no", label: t("form.no") },
      ],
    },
    {
      name: "reservationFee",
      label: t("form.reservationFeeLabel"),
      placeholder: t("form.reservationFeePlaceholder"),
      type: "number",
      icon: <Icon name="banknote" size={18} strokeWidth={1.75} />,
    },
  ];

  const columns: { key: SortKey; label: string }[] = [
    { key: "name", label: t("table.name") },
    { key: "reservation", label: t("table.reservation") },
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
              <Icon name="trees" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{areas.length}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("stats.total")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-secondary-50 text-secondary-700">
              <Icon name="calendar-check" size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-text-primary">{reservableCount}</p>
              <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                {t("stats.reservable")}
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
              onClick={() => {
                setCreateRequiresExtraFee(undefined);
                setCreateOpen(true);
              }}
              className="flex items-center gap-2 rounded-pill bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
            >
              <Icon name="plus" size={16} strokeWidth={1.75} />
              {t("addArea")}
            </button>
          )}
        </div>
      </div>

      {areas.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="trees" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("empty.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">{t("empty.description")}</p>
        </div>
      ) : visibleAreas.length === 0 ? (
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
                  {t("table.hours")}
                </th>
                <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-brand-700 uppercase">
                  {t("table.fee")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleAreas.map((area) => (
                <tr
                  key={area.id}
                  onClick={() => router.push(`/admin/common-areas/${area.id}`)}
                  className="cursor-pointer border-b border-border/60 bg-surface-0 last:border-b-0 hover:bg-surface-1"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                        <Icon name="trees" size={14} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text-primary">{area.name}</p>
                        {area.description && (
                          <p className="truncate text-xs font-normal text-text-secondary">{area.description}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={area.requiresReservation ? "attention" : "neutral"}>
                      {area.requiresReservation ? t("form.yes") : t("form.no")}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {area.opensAt && area.closesAt ? `${area.opensAt}–${area.closesAt}` : t("table.allDay")}
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {area.requiresExtraFee && area.reservationFee
                      ? t("table.feeValue", { fee: area.reservationFee })
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {visibleAreas.length > 0 && pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs font-normal text-text-secondary">
            {t("table.pageInfo", {
              from: (currentPage - 1) * PAGE_SIZE + 1,
              to: Math.min(currentPage * PAGE_SIZE, sortedAreas.length),
              total: sortedAreas.length,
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
        title={t("addArea")}
        description={t("addAreaDescription")}
        icon={<Icon name="trees" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={areaFields.filter((field) => field.name !== "reservationFee" || createRequiresExtraFee === "yes")}
          schema={commonAreaSchema}
          onSubmit={handleCreateArea}
          translateError={(message) => t(`form.validation.${message}`)}
          submitLabel={t("form.submit")}
          submittingLabel={t("form.submitting")}
          pending={isPending}
          onFieldChange={(name, value) => {
            if (name === "requiresExtraFee") setCreateRequiresExtraFee(value);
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
