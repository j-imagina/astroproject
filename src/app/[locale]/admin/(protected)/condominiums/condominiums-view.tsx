"use client";

import { useMemo, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { LocationMapModal } from "@/components/ui/location-map-modal";
import { locationMapLabels } from "@/lib/geo/location-map-labels";
import { useLocationPicker } from "@/lib/geo/use-location-picker";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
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
import { createCondominiumForPlatformAction } from "./actions";
import { createCondominiumSchema, type CreateCondominiumFormValues } from "@/lib/auth/validation";
import {
  CONDOMINIUM_MODULE_KEYS,
  type ApiErrorCode,
  type Condominium,
  type CondominiumSummary,
  type Country,
} from "@/lib/auth/types";

export type CondominiumRow = { condominium: Condominium; summary: CondominiumSummary | null };

type SortKey = "name" | "towers" | "units" | "residents" | "pets";
type SortDirection = "asc" | "desc";
type StatusFilter = "all" | "active" | "inactive";
type ModuleKey = (typeof CONDOMINIUM_MODULE_KEYS)[number];

type ModalStep =
  | { name: "details" }
  | { name: "modules"; details: CreateCondominiumFormValues };

const PAGE_SIZE = 10;

const MODULE_TOGGLES: { key: ModuleKey; icon: Parameters<typeof Icon>[ 0 ][ "name" ] }[] = [
  { key: "parkingEnabled", icon: "square-parking" },
  { key: "vehiclesEnabled", icon: "car" },
  { key: "vehicleAccessEnabled", icon: "log-in" },
  { key: "commonAreasEnabled", icon: "calendar-check" },
  { key: "petsEnabled", icon: "paw-print" },
  { key: "visitorsEnabled", icon: "user-round" },
  { key: "supportTicketsEnabled", icon: "message-square-warning" },
];

export function CondominiumsView({ rows, countries }: { rows: CondominiumRow[]; countries: Country[] }) {
  const t = useTranslations("CondominiumsPage");
  const tOnboarding = useTranslations("AdminPage.onboarding");
  const locale = useLocale();
  const picker = useLocationPicker(null, locale);
  const router = useRouter();
  const [ query, setQuery ] = useState("");
  const [ statusFilter, setStatusFilter ] = useState<StatusFilter>("all");
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);
  const [ createOpen, setCreateOpen ] = useState(false);
  const [ modalStep, setModalStep ] = useState<ModalStep>({ name: "details" });
  const [ modules, setModules ] = useState<Record<ModuleKey, boolean>>({
    petsEnabled: true,
    vehiclesEnabled: true,
    vehicleAccessEnabled: true,
    parkingEnabled: true,
    commonAreasEnabled: true,
    supportTicketsEnabled: true,
    visitorsEnabled: true,
  });
  const [ formError, setFormError ] = useState<ApiErrorCode | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const normalizedQuery = query.trim().toLowerCase();
  const sortedRows = useMemo(() => {
    const byStatus =
      statusFilter === "all"
        ? rows
        : rows.filter(({ condominium }) => (condominium.isActive !== false) === (statusFilter === "active"));
    const filtered = normalizedQuery
      ? byStatus.filter(
          ({ condominium }) =>
            condominium.name.toLowerCase().includes(normalizedQuery) ||
            condominium.location.toLowerCase().includes(normalizedQuery)
        )
      : byStatus;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "name") return a.condominium.name.localeCompare(b.condominium.name) * sign;
      if (sortKey === "towers") return ((a.summary?.towerCount ?? 0) - (b.summary?.towerCount ?? 0)) * sign;
      if (sortKey === "units") return ((a.summary?.unitCount ?? 0) - (b.summary?.unitCount ?? 0)) * sign;
      if (sortKey === "residents") return ((a.summary?.residentCount ?? 0) - (b.summary?.residentCount ?? 0)) * sign;
      return ((a.summary?.petCount ?? 0) - (b.summary?.petCount ?? 0)) * sign;
    });
  }, [ rows, statusFilter, normalizedQuery, sortKey, sortDirection ]);

  const activeCount = rows.filter(({ condominium }) => condominium.isActive !== false).length;

  const pageCount = Math.max(1, Math.ceil(sortedRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = sortedRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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

  const handleDetailsSubmit = (values: CreateCondominiumFormValues) => {
    setFormError(undefined);
    setModalStep({ name: "modules", details: values });
  };

  const handleFinalSubmit = () => {
    if (modalStep.name !== "modules") return;
    const { details } = modalStep;

    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", details.name);
      formData.set("countryId", details.countryId);
      formData.set("location", details.location);
      if (picker.point) {
        formData.set("latitude", String(picker.point.latitude));
        formData.set("longitude", String(picker.point.longitude));
      }
      if (details.areaM2) formData.set("areaM2", String(details.areaM2));
      for (const key of CONDOMINIUM_MODULE_KEYS) {
        formData.set(key, String(modules[ key ]));
      }

      const result = await createCondominiumForPlatformAction(formData);
      if (result?.error) {
        setFormError(result.error);
        return;
      }

      setCreateOpen(false);
      setModalStep({ name: "details" });
      router.refresh();
    });
  };

  const detailFields: DynamicFieldConfig<CreateCondominiumFormValues>[] = [
    {
      name: "name",
      label: tOnboarding("form.nameLabel"),
      placeholder: tOnboarding("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="building-2" size={18} strokeWidth={1.75} />,
    },
    {
      name: "countryId",
      label: tOnboarding("form.countryLabel"),
      placeholder: tOnboarding("form.countryPlaceholder"),
      type: "select",
      icon: <Icon name="globe" size={18} strokeWidth={1.75} />,
      options: countries.map((country) => ({ value: country.id, label: country.name })),
    },
    {
      name: "location",
      label: tOnboarding("form.locationLabel"),
      placeholder: tOnboarding("form.locationPlaceholder"),
      type: "text",
      icon: <Icon name="map-pin" size={18} strokeWidth={1.75} />,
      action: {
        label: tOnboarding("form.saveLocation"),
        icon: <Icon name="map-pin" size={18} strokeWidth={1.75} />,
        loading: picker.locating,
        onClick: (values) =>
          picker.locate(values.location, countries.find((country) => country.id === values.countryId)?.isoCode),
      },
    },
    {
      name: "areaM2",
      label: tOnboarding("form.areaLabel"),
      placeholder: tOnboarding("form.areaPlaceholder"),
      type: "number",
      icon: <Icon name="ruler" size={18} strokeWidth={1.75} />,
    },
  ];

  const columns: { key: SortKey; label: string }[] = [
    { key: "name", label: t("table.name") },
    { key: "towers", label: t("table.towers") },
    { key: "units", label: t("table.units") },
    { key: "residents", label: t("table.residents") },
    { key: "pets", label: t("table.pets") },
  ];

  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: "all", label: t("filters.allStatuses") },
    { value: "active", label: t("status.active") },
    { value: "inactive", label: t("status.inactive") },
  ];

  return (
    <div>
      <PageHeader
        tourId="condos-header"
        icon={<Icon name="building" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { icon: <Icon name="building-2" size={22} strokeWidth={1.75} />, value: rows.length, label: t("stats.total") },
          { dot: "normal", value: activeCount, label: t("stats.active") },
        ]}
        action={<PageActionButton onClick={() => setCreateOpen(true)}>{t("addCondominium")}</PageActionButton>}
      />

      <DataPanel tourId="condos-list">
        <DataToolbar tourId="condos-search">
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
            options={columns.map((column) => ({ value: column.key, label: column.label }))}
          />
        </DataToolbar>

        {rows.length === 0 ? (
          <EmptyState icon={<Icon name="building" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visibleRows.length === 0 ? (
          <EmptyState icon={<Icon name="search-x" size={26} strokeWidth={1.5} />} title={t("noResults.title")} description={t("noResults.description", { query })} tone="neutral" surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                {columns.map((column) => (
                  <Th
                    key={column.key}
                    onSort={() => toggleSort(column.key)}
                    sorted={sortKey === column.key && sortDirection}
                  >
                    {column.label}
                  </Th>
                ))}
                <Th>{t("table.status")}</Th>
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ condominium, summary }) => {
                const isActive = condominium.isActive !== false;
                return (
                  <tr
                    key={condominium.id}
                    onClick={() => router.push(`/admin/condominiums/${condominium.id}`)}
                    className={tableRowClass}
                  >
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-4">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                          <Icon name="building" size={20} strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-base font-semibold text-brand-900">{condominium.name}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm font-normal text-text-secondary">
                            <Icon name="map-pin" size={14} strokeWidth={1.75} className="shrink-0 text-brand-700" />
                            {condominium.location}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={cn(tableCellClass, "font-medium text-text-primary")}>{summary?.towerCount ?? "—"}</td>
                    <td className={cn(tableCellClass, "font-medium text-text-primary")}>{summary?.unitCount ?? "—"}</td>
                    <td className={cn(tableCellClass, "font-medium text-text-primary")}>{summary?.residentCount ?? "—"}</td>
                    <td className={cn(tableCellClass, "font-medium text-text-primary")}>{summary?.petCount ?? "—"}</td>
                    <td className={tableCellClass}>
                      <StatusPill tone={isActive ? "normal" : "neutral"}>
                        {isActive ? t("status.active") : t("status.inactive")}
                      </StatusPill>
                    </td>
                    <td className={tableCellClass}>
                      <RowMenuButton
                        label={t("table.openDetail")}
                        onClick={(event) => {
                          event.stopPropagation();
                          router.push(`/admin/condominiums/${condominium.id}`);
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}

        {visibleRows.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visibleRows.length, total: sortedRows.length })}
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
        onClose={() => {
          setCreateOpen(false);
          setModalStep({ name: "details" });
        }}
        title={modalStep.name === "details" ? t("createForm.title") : tOnboarding("modulesForm.title")}
        description={
          modalStep.name === "details" ? t("createForm.description") : tOnboarding("modulesForm.description")
        }
        icon={<Icon name="building-2" size={20} strokeWidth={1.75} />}
      >
        <AnimatePresence mode="wait">
          {modalStep.name === "details" ? (
            <motion.div
              key="details"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.18 }}
            >
              <DynamicForm
                fields={detailFields}
                schema={createCondominiumSchema}
                onSubmit={handleDetailsSubmit}
                translateError={(message) => tOnboarding(`form.validation.${message}`)}
                submitLabel={tOnboarding("form.next")}
              />
            </motion.div>
          ) : (
            <motion.div
              key="modules"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.18 }}
            >
              <div className="flex flex-col gap-1">
                {MODULE_TOGGLES.map(({ key, icon }) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-element px-2 py-2.5 transition-colors duration-150 hover:bg-brand-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                        <Icon name={icon} size={16} strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-brand-900">
                          {tOnboarding(`modulesForm.modules.${key}.label`)}
                        </p>
                        <p className="text-xs font-normal text-text-secondary">
                          {tOnboarding(`modulesForm.modules.${key}.description`)}
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={modules[ key ]}
                      onChange={(checked) => setModules((prev) => ({ ...prev, [ key ]: checked }))}
                      label={tOnboarding(`modulesForm.modules.${key}.label`)}
                    />
                  </div>
                ))}
              </div>

              {formError && (
                <p className="mt-3 text-sm font-medium text-state-urgent-text">
                  {t(`createForm.errors.${formError}`)}
                </p>
              )}

              <div className="mt-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setModalStep({ name: "details" })}
                  className="rounded-pill px-4 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-1"
                >
                  {tOnboarding("modulesForm.back")}
                </button>
                <button
                  type="button"
                  onClick={handleFinalSubmit}
                  disabled={isPending}
                  className="btn-gradient flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60"
                >
                  {isPending && <Icon name="loader-2" size={15} strokeWidth={2} className="animate-spin" />}
                  {isPending ? tOnboarding("form.submitting") : tOnboarding("form.submit")}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Modal>

      <LocationMapModal
        open={picker.mapOpen}
        onClose={picker.close}
        initialPoint={picker.candidate}
        focus={picker.focus}
        notFound={picker.notFound}
        labels={locationMapLabels((key) => tOnboarding(key))}
        onConfirm={picker.confirm}
      />
    </div>
  );
}
