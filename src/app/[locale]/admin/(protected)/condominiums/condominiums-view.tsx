"use client";

import { useMemo, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { createCondominiumForPlatformAction } from "./actions";
import { createCondominiumSchema, type CreateCondominiumFormValues } from "@/lib/auth/validation";
import { CONDOMINIUM_MODULE_KEYS, type ApiErrorCode, type Condominium, type CondominiumSummary } from "@/lib/auth/types";

export type CondominiumRow = { condominium: Condominium; summary: CondominiumSummary | null };

type SortKey = "name" | "towers" | "units" | "residents" | "pets";
type SortDirection = "asc" | "desc";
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

export function CondominiumsView({ rows }: { rows: CondominiumRow[] }) {
  const t = useTranslations("CondominiumsPage");
  const tOnboarding = useTranslations("AdminPage.onboarding");
  const router = useRouter();
  const [ query, setQuery ] = useState("");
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
    const filtered = normalizedQuery
      ? rows.filter(
          ({ condominium }) =>
            condominium.name.toLowerCase().includes(normalizedQuery) ||
            condominium.location.toLowerCase().includes(normalizedQuery)
        )
      : rows;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) => {
      if (sortKey === "name") return a.condominium.name.localeCompare(b.condominium.name) * sign;
      if (sortKey === "towers") return ((a.summary?.towerCount ?? 0) - (b.summary?.towerCount ?? 0)) * sign;
      if (sortKey === "units") return ((a.summary?.unitCount ?? 0) - (b.summary?.unitCount ?? 0)) * sign;
      if (sortKey === "residents") return ((a.summary?.residentCount ?? 0) - (b.summary?.residentCount ?? 0)) * sign;
      return ((a.summary?.petCount ?? 0) - (b.summary?.petCount ?? 0)) * sign;
    });
  }, [ rows, normalizedQuery, sortKey, sortDirection ]);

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
      formData.set("location", details.location);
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
      name: "location",
      label: tOnboarding("form.locationLabel"),
      placeholder: tOnboarding("form.locationPlaceholder"),
      type: "text",
      icon: <Icon name="map-pin" size={18} strokeWidth={1.75} />,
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

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">{t("title")}</h1>
          <p className="mt-1 text-sm font-normal text-text-secondary">{t("description")}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-stretch justify-between gap-3">
        <div className="flex items-center gap-3 rounded-element bg-surface-0 px-4 py-3 ring-1 ring-border/60">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-element bg-brand-50 text-brand-700">
            <Icon name="building" size={18} strokeWidth={1.75} />
          </span>
          <div>
            <p className="font-heading text-lg font-bold text-text-primary">{rows.length}</p>
            <p className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
              {t("stats.total")}
            </p>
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
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 rounded-pill bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
          >
            <Icon name="plus" size={16} strokeWidth={1.75} />
            {t("addCondominium")}
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-card bg-surface-0 px-6 py-16 text-center shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="building" size={26} strokeWidth={1.5} />
          </span>
          <p className="font-heading text-base font-bold text-text-primary">{t("empty.title")}</p>
          <p className="max-w-sm text-sm font-normal text-text-secondary">{t("empty.description")}</p>
        </div>
      ) : visibleRows.length === 0 ? (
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
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ condominium, summary }) => (
                <tr
                  key={condominium.id}
                  onClick={() => router.push(`/admin/condominiums/${condominium.id}`)}
                  className="cursor-pointer border-b border-border/60 bg-surface-0 last:border-b-0 hover:bg-surface-1"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                        <Icon name="building" size={14} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text-primary">{condominium.name}</p>
                        <p className="truncate text-xs font-normal text-text-secondary">{condominium.location}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">{summary?.towerCount ?? "—"}</td>
                  <td className="px-4 py-3 text-text-secondary">{summary?.unitCount ?? "—"}</td>
                  <td className="px-4 py-3 text-text-secondary">{summary?.residentCount ?? "—"}</td>
                  <td className="px-4 py-3 text-text-secondary">{summary?.petCount ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {visibleRows.length > 0 && pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs font-normal text-text-secondary">
            {t("table.pageInfo", {
              from: (currentPage - 1) * PAGE_SIZE + 1,
              to: Math.min(currentPage * PAGE_SIZE, sortedRows.length),
              total: sortedRows.length,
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
                    className="flex items-center justify-between gap-3 rounded-element px-2 py-2.5 transition-colors duration-150 hover:bg-surface-1"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 text-brand-700">
                        <Icon name={icon} size={16} strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-text-primary">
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
                  className="flex items-center gap-2 rounded-pill bg-brand-500 px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPending && <Icon name="loader-2" size={15} strokeWidth={2} className="animate-spin" />}
                  {isPending ? tOnboarding("form.submitting") : tOnboarding("form.submit")}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Modal>
    </div>
  );
}
