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
import { createCommonAreaAction } from "./actions";
import { commonAreaSchema, type CommonAreaFormValues } from "./validation";
import type { ApiErrorCode, CommonArea } from "@/lib/auth/types";

type SortKey = "name" | "reservation";
type SortDirection = "asc" | "desc";
type ReservationFilter = "all" | "required" | "notRequired";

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
  const [ reservationFilter, setReservationFilter ] = useState<ReservationFilter>("all");
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ createRequiresExtraFee, setCreateRequiresExtraFee ] = useState<string | undefined>();
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const normalizedQuery = query.trim().toLowerCase();
  const sortedAreas = useMemo(() => {
    const byReservation =
      reservationFilter === "all"
        ? areas
        : areas.filter((area) => area.requiresReservation === (reservationFilter === "required"));
    const filtered = normalizedQuery
      ? byReservation.filter(
          (area) =>
            area.name.toLowerCase().includes(normalizedQuery) ||
            (area.description ?? "").toLowerCase().includes(normalizedQuery)
        )
      : byReservation;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "reservation") return (Number(a.requiresReservation) - Number(b.requiresReservation)) * sign;
      return a.name.localeCompare(b.name) * sign;
    });
  }, [ areas, reservationFilter, normalizedQuery, sortKey, sortDirection ]);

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

  const reservationOptions: { value: ReservationFilter; label: string }[] = [
    { value: "all", label: t("filters.allReservation") },
    { value: "required", label: t("filters.withReservation") },
    { value: "notRequired", label: t("filters.withoutReservation") },
  ];

  return (
    <div>
      <PageHeader
        tourId="areas-header"
        icon={<Icon name="trees" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { icon: <Icon name="trees" size={22} strokeWidth={1.75} />, value: areas.length, label: t("stats.total") },
          { icon: <Icon name="calendar-check" size={22} strokeWidth={1.75} />, value: reservableCount, label: t("stats.reservable") },
        ]}
        action={
          canCreate && (
            <PageActionButton
              onClick={() => {
                setCreateRequiresExtraFee(undefined);
                setCreateOpen(true);
              }}
            >
              {t("addArea")}
            </PageActionButton>
          )
        }
      />

      <DataPanel tourId="areas-list">
        <DataToolbar tourId="areas-search">
          <SearchInput value={query} onChange={handleSearch} placeholder={t("searchPlaceholder")} />
          <FilterSelect
            icon="calendar-check"
            label={t("table.reservation")}
            value={reservationFilter}
            onChange={(value) => {
              setReservationFilter(value);
              setPage(1);
            }}
            options={reservationOptions}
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
              { value: "reservation", label: t("table.reservation") },
            ]}
          />
        </DataToolbar>

        {areas.length === 0 ? (
          <EmptyState icon={<Icon name="trees" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visibleAreas.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("noResults.title")} description={t("noResults.description", { query })} tone="neutral" surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th onSort={() => toggleSort("name")} sorted={sortKey === "name" && sortDirection}>{t("table.name")}</Th>
                <Th onSort={() => toggleSort("reservation")} sorted={sortKey === "reservation" && sortDirection}>{t("table.reservation")}</Th>
                <Th>{t("table.hours")}</Th>
                <Th>{t("table.fee")}</Th>
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {visibleAreas.map((area) => (
                <tr
                  key={area.id}
                  onClick={() => router.push(`/admin/common-areas/${area.id}`)}
                  className={tableRowClass}
                >
                  <td className={tableCellClass}>
                    <div className="flex items-center gap-4">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                        <Icon name="trees" size={22} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-brand-900">{area.name}</p>
                        {area.description && (
                          <p className="mt-0.5 truncate text-sm font-normal text-text-secondary">{area.description}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    <StatusPill tone={area.requiresReservation ? "attention" : "neutral"}>
                      {area.requiresReservation ? t("form.yes") : t("form.no")}
                    </StatusPill>
                  </td>
                  <td className={tableCellClass}>
                    <span className="flex items-center gap-3 text-sm whitespace-nowrap text-text-primary">
                      <Icon name="clock" size={17} strokeWidth={1.75} className="text-brand-700" />
                      {area.opensAt && area.closesAt ? `${area.opensAt}–${area.closesAt}` : t("table.allDay")}
                    </span>
                  </td>
                  <td className={tableCellClass}>
                    {area.requiresExtraFee && area.reservationFee ? (
                      <span className="text-text-primary">{t("table.feeValue", { fee: area.reservationFee })}</span>
                    ) : (
                      <span className="text-text-secondary">—</span>
                    )}
                  </td>
                  <td className={tableCellClass}>
                    <RowMenuButton
                      label={t("table.openDetail")}
                      onClick={(event) => {
                        event.stopPropagation();
                        router.push(`/admin/common-areas/${area.id}`);
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}

        {visibleAreas.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visibleAreas.length, total: sortedAreas.length })}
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
