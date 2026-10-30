"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  Avatar,
  DataPanel,
  DataToolbar,
  FilterSelect,
  SearchInput,
  TablePagination,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
} from "@/components/ui/data-panel";
import type { PlatformAdmin } from "@/lib/auth/types";

type SortKey = "name" | "condominiums";
type SortDirection = "asc" | "desc";

const PAGE_SIZE = 10;

/** Client rows have no detail page, so they skip the pointer cursor of `tableRowClass`. */
const staticRowClass = "border-b border-border/70 bg-surface-0 transition-colors last:border-b-0 hover:bg-brand-50/40";

export function ClientsView({ admins }: { admins: PlatformAdmin[] }) {
  const t = useTranslations("ClientsPage");
  const [ query, setQuery ] = useState("");
  const [ sortKey, setSortKey ] = useState<SortKey>("name");
  const [ sortDirection, setSortDirection ] = useState<SortDirection>("asc");
  const [ page, setPage ] = useState(1);

  const normalizedQuery = query.trim().toLowerCase();
  const sortedAdmins = useMemo(() => {
    const filtered = normalizedQuery
      ? admins.filter(
          (admin) =>
            admin.name.toLowerCase().includes(normalizedQuery) ||
            (admin.email ?? "").toLowerCase().includes(normalizedQuery) ||
            admin.condominiums.some((c) => c.name.toLowerCase().includes(normalizedQuery))
        )
      : admins;

    const sign = sortDirection === "asc" ? 1 : -1;
    return [ ...filtered ].sort((a, b) =>
      sortKey === "name"
        ? a.name.localeCompare(b.name) * sign
        : (a.condominiums.length - b.condominiums.length) * sign
    );
  }, [ admins, normalizedQuery, sortKey, sortDirection ]);

  const pageCount = Math.max(1, Math.ceil(sortedAdmins.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleAdmins = sortedAdmins.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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

  const columns: { key: SortKey; label: string }[] = [
    { key: "name", label: t("table.name") },
    { key: "condominiums", label: t("table.condominiums") },
  ];

  const condominiumCount = new Set(admins.flatMap((admin) => admin.condominiums.map((c) => c.id))).size;

  return (
    <div>
      <PageHeader
        tourId="clients-header"
        icon={<Icon name="briefcase-business" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        stats={[
          { icon: <Icon name="users" size={22} strokeWidth={1.75} />, value: admins.length, label: t("stats.total") },
          { icon: <Icon name="building-2" size={22} strokeWidth={1.75} />, value: condominiumCount, label: t("table.condominiums") },
        ]}
      />

      <DataPanel tourId="clients-list">
        <DataToolbar tourId="clients-search">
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
        </DataToolbar>

        {admins.length === 0 ? (
          <EmptyState icon={<Icon name="user-round" size={26} strokeWidth={1.5} />} title={t("empty.title")} description={t("empty.description")} surface="element" />
        ) : visibleAdmins.length === 0 ? (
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
                <Th>{t("table.contact")}</Th>
              </tr>
            </thead>
            <tbody>
              {visibleAdmins.map((admin) => {
                const name = admin.name || t("unknownName");
                return (
                  <tr key={admin.personId} className={staticRowClass}>
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-5">
                        <Avatar name={name} size={56} />
                        <div className="min-w-0">
                          <p className="truncate text-base font-semibold text-brand-900">{name}</p>
                          {admin.documentNumber && (
                            <p className="mt-0.5 truncate text-sm font-normal text-text-secondary">{admin.documentNumber}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      <div className="flex max-w-md flex-wrap gap-2">
                        {admin.condominiums.map((c) => (
                          <span
                            key={c.id}
                            className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700"
                          >
                            <Icon name="building-2" size={13} strokeWidth={1.75} />
                            {c.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      {admin.phone || admin.email ? (
                        <div className="flex flex-col gap-2 text-sm text-text-primary">
                          {admin.phone && (
                            <span className="flex items-center gap-3">
                              <Icon name="phone" size={17} strokeWidth={1.75} className="text-brand-700" />
                              {admin.phone}
                            </span>
                          )}
                          {admin.email && (
                            <span className="flex items-center gap-3">
                              <Icon name="mail" size={17} strokeWidth={1.75} className="text-brand-700" />
                              <span className="truncate">{admin.email}</span>
                            </span>
                          )}
                        </div>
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

        {visibleAdmins.length > 0 && (
          <TablePagination
            summary={t("table.showing", { count: visibleAdmins.length, total: sortedAdmins.length })}
            page={currentPage}
            pageCount={pageCount}
            onPageChange={setPage}
            previousLabel={t("table.previousPage")}
            nextLabel={t("table.nextPage")}
          />
        )}
      </DataPanel>
    </div>
  );
}
