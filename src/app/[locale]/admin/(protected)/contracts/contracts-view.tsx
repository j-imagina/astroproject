"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { DataPanel, DataToolbar, FilterSelect, SearchInput, StatusPill } from "@/components/ui/data-panel";
import { getContractFileUrlAction, listContractFilesAction } from "./actions";

/** One contract row, owner or resident. Dates are "YYYY-MM-DD"; `endDate` null means open-ended. */
export type ContractRow = {
  id: string;
  kind: "owner" | "resident";
  unitId: string;
  unitLabel: string;
  startDate: string;
  endDate: string | null;
  active: boolean;
  autoRenew?: boolean;
  renewalTermMonths?: number | null;
  lastRenewedAt?: string | null;
  /** The main owner or the main resident, when the API knows one. */
  personName?: string | null;
};

type KindFilter = "all" | "owner" | "resident";
type StatusFilter = "all" | "active" | "ended";

export function ContractsView({
  units,
  contracts,
}: {
  units: { id: string; label: string }[];
  contracts: ContractRow[];
}) {
  const t = useTranslations("ContractsPage");
  const [ kind, setKind ] = useState<KindFilter>("all");
  const [ unitId, setUnitId ] = useState("all");
  const [ status, setStatus ] = useState<StatusFilter>("all");
  const [ query, setQuery ] = useState("");
  const [ busyId, setBusyId ] = useState<string | null>(null);
  const [ cardError, setCardError ] = useState<{ id: string; code: string } | null>(null);
  const [ isPending, startTransition ] = useTransition();

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return contracts
      .filter((c) => (kind === "all" || c.kind === kind))
      .filter((c) => (unitId === "all" || c.unitId === unitId))
      .filter((c) => (status === "all" || (status === "active" ? c.active : !c.active)))
      .filter((c) => (term === "" || c.unitLabel.toLowerCase().includes(term)))
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [ contracts, kind, unitId, status, query ]);

  /**
   * Opens the contract's most recent document in a new tab, with a fresh link.
   * The tab opens first so browsers don't block it after the await.
   */
  const openContract = (contract: ContractRow) => {
    setCardError(null);
    setBusyId(contract.id);
    const tab = window.open("", "_blank");
    startTransition(async () => {
      const table = contract.kind === "owner" ? "owner_contracts" : "resident_contracts";
      const list = await listContractFilesAction(table, contract.id);
      const latest = list.files?.[list.files.length - 1];
      if (list.error || !latest) {
        tab?.close();
        setCardError({ id: contract.id, code: list.error ?? "contract_no_document" });
        setBusyId(null);
        return;
      }
      const link = await getContractFileUrlAction(latest.id);
      setBusyId(null);
      if (!link.url || !tab) {
        tab?.close();
        setCardError({ id: contract.id, code: link.error ?? "INTERNAL_ERROR" });
        return;
      }
      tab.opener = null;
      tab.location.href = link.url;
    });
  };

  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));

  return (
    <div>
      <PageHeader
        icon={<Icon name="file-text" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
      />

      <DataPanel>
        <DataToolbar>
          <SearchInput value={query} onChange={setQuery} placeholder={t("searchPlaceholder")} />
          <FilterSelect
            icon="file-text"
            label={t("filters.kind")}
            value={kind}
            onChange={setKind}
            options={[
              { value: "all", label: t("filters.allKinds") },
              { value: "owner", label: t("kinds.owner") },
              { value: "resident", label: t("kinds.resident") },
            ]}
          />
          <FilterSelect
            icon="house"
            label={t("filters.unit")}
            value={unitId}
            onChange={setUnitId}
            options={[ { value: "all", label: t("filters.allUnits") }, ...units.map((u) => ({ value: u.id, label: u.label })) ]}
          />
          <FilterSelect
            icon="calendar"
            label={t("filters.status")}
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: t("filters.allStatuses") },
              { value: "active", label: t("status.active") },
              { value: "ended", label: t("status.ended") },
            ]}
          />
        </DataToolbar>

        {visible.length === 0 ? (
          <EmptyState icon={<Icon name="file-text" size={26} strokeWidth={1.5} />} title={t("empty")} surface="element" />
        ) : (
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((contract) => (
              <li
                key={contract.id}
                className="relative flex flex-col gap-3 rounded-element border border-border bg-surface-0 p-4 pb-7 transition-shadow hover:shadow-elevated"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-brand-900">
                      {t(`titles.${contract.kind}`, { unit: contract.unitLabel })}
                    </p>
                    <p className="text-sm text-text-secondary">{t(`kinds.${contract.kind}`)}</p>
                    {contract.personName && <p className="truncate text-sm text-text-primary">{contract.personName}</p>}
                  </div>
                  <StatusPill tone={contract.active ? "normal" : "neutral"}>
                    {contract.active ? t("status.active") : t("status.ended")}
                  </StatusPill>
                </div>

                <p className="flex items-center gap-2 text-sm text-text-primary">
                  <Icon name="calendar-range" size={16} strokeWidth={1.75} className="text-brand-700" />
                  {contract.startDate || "—"}
                  {" – "}
                  {contract.endDate ?? t("openEnded")}
                </p>

                <Link
                  href={`/admin/contracts/${contract.id}?kind=${contract.kind}`}
                  className="self-start text-sm font-medium text-brand-700 hover:underline"
                >
                  {t("showMore")}
                </Link>

                <button
                  type="button"
                  onClick={() => openContract(contract)}
                  disabled={isPending && busyId !== contract.id}
                  className="absolute -bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-pill bg-secondary-700 px-5 py-2 text-xs font-semibold whitespace-nowrap text-white shadow-button transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  <Icon name="file-text" size={14} strokeWidth={2} />
                  {busyId === contract.id ? t("loading") : t("viewContract")}
                </button>

                {cardError?.id === contract.id && (
                  <p className="text-xs font-medium text-text-danger">{errorText(cardError.code)}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </DataPanel>
    </div>
  );
}
