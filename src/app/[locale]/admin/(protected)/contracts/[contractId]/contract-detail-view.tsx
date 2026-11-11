"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { DataPanel } from "@/components/ui/data-panel";
import type { FileItem } from "@/lib/auth/types";
import type { ContractRow } from "../contracts-view";
import { deleteContractFileAction, getContractFileUrlAction, uploadContractFileAction } from "../actions";

const ACCEPTED_FILES = "image/jpeg,image/png,image/webp,application/pdf";

export function ContractDetailView({
  contract,
  occupants,
  initialFiles,
  documentPrefix,
}: {
  contract: ContractRow;
  occupants: { name: string; isPrimary: boolean; isMinor: boolean }[];
  initialFiles: FileItem[];
  /** Name each upload starts with, e.g. propiedad-torre-a-101-juan-perez. */
  documentPrefix: string;
}) {
  const t = useTranslations("ContractsPage");
  const format = useFormatter();
  const [ files, setFiles ] = useState<FileItem[]>(initialFiles);
  const [ docError, setDocError ] = useState<string | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const formatDate = (value: string) => format.dateTime(new Date(`${value}T00:00:00`), { dateStyle: "medium" });
  const entity = contract.kind === "owner" ? "owner_contracts" : "resident_contracts";

  const upload = (file: File) => {
    setDocError(undefined);
    startTransition(async () => {
      const form = new FormData();
      form.set("file", file);
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "bin";
      form.set("fileName", `${documentPrefix}.${extension}`);
      const result = await uploadContractFileAction(entity, contract.id, form);
      if (result.error || !result.file) {
        setDocError(result.error ?? "INTERNAL_ERROR");
        return;
      }
      const saved = result.file;
      setFiles((prev) => [ ...prev, saved ]);
    });
  };

  /** A new signed link each time. The tab is opened first so browsers don't block it after the await. */
  const view = (file: FileItem) => {
    setDocError(undefined);
    const tab = window.open("", "_blank");
    startTransition(async () => {
      const result = await getContractFileUrlAction(file.id);
      if (!result.url || !tab) {
        tab?.close();
        setDocError(result.error ?? "INTERNAL_ERROR");
        return;
      }
      tab.opener = null;
      tab.location.href = result.url;
    });
  };

  const remove = (file: FileItem) => {
    setDocError(undefined);
    startTransition(async () => {
      const result = await deleteContractFileAction(file.id);
      if (result.error) { setDocError(result.error); return; }
      setFiles((prev) => prev.filter((item) => item.id !== file.id));
    });
  };

  const errorText = (code: string) => (t.has(`docs.errors.${code}`) ? t(`docs.errors.${code}`) : t("docs.errors.INTERNAL_ERROR"));

  return (
    <div>
      <PageHeader
        icon={<Icon name="file-text" size={28} strokeWidth={1.75} />}
        title={t(`titles.${contract.kind}`, { unit: contract.unitLabel })}
        description={t(`kinds.${contract.kind}`)}
        backHref="/admin/contracts"
        backLabel={t("back")}
      />

      <div className="mt-8 grid gap-5 xl:grid-cols-2">
        <DataPanel>
          <dl className="grid gap-3 text-sm">
            <Row label={t("status.label")} value={contract.active ? t("status.active") : t("status.ended")} />
            <Row label={contract.kind === "owner" ? t("details.acquiredOn") : t("details.startDate")} value={contract.startDate ? formatDate(contract.startDate) : "—"} />
            <Row label={contract.kind === "owner" ? t("details.soldOn") : t("details.endDate")} value={contract.endDate ? formatDate(contract.endDate) : t("openEnded")} />
            {contract.kind === "resident" && (
              <>
                <Row label={t("details.autoRenew")} value={contract.autoRenew ? t("yes") : t("no")} />
                {contract.renewalTermMonths && (
                  <Row label={t("details.renewalTerm")} value={t("renewalMonths", { count: contract.renewalTermMonths })} />
                )}
                {contract.lastRenewedAt && (
                  <Row label={t("details.lastRenewedAt")} value={formatDate(contract.lastRenewedAt.slice(0, 10))} />
                )}
              </>
            )}
          </dl>

          {contract.kind === "resident" && (
            <div className="mt-6 flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-brand-900">{t("details.occupants")}</h3>
              {occupants.length === 0 && <span className="text-sm text-text-secondary">{t("noOccupants")}</span>}
              {occupants.map((o, i) => (
                <span key={i} className="text-sm text-text-primary">
                  {o.name}
                  {o.isPrimary && <span className="ml-2 text-xs text-brand-700">{t("primary")}</span>}
                  {o.isMinor && <span className="ml-2 text-xs text-text-secondary">{t("minor")}</span>}
                </span>
              ))}
            </div>
          )}
        </DataPanel>

        <DataPanel>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-heading text-xl font-bold text-brand-900">{t("docs.title")}</h2>
            <label className="cursor-pointer rounded-element border border-border px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-surface-1">
              {t("docs.upload")}
              <input
                type="file"
                accept={ACCEPTED_FILES}
                className="sr-only"
                disabled={isPending}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) upload(file);
                  event.target.value = "";
                }}
              />
            </label>
          </div>

          {docError && <p className="mt-3 text-xs font-medium text-text-danger">{errorText(docError)}</p>}

          <div className="mt-4 flex flex-col gap-2">
            {files.length === 0 && <span className="text-sm text-text-secondary">{t("docs.empty")}</span>}
            {files.map((file, index) => (
              <div key={file.id} className="flex items-center justify-between gap-3 rounded-element border border-border px-3 py-2 text-sm">
                <span className="truncate text-text-primary">
                  <span className="font-medium">{file.fileName ?? t("docs.document", { n: index + 1 })}</span>
                  {" · "}
                  {file.mimeType === "application/pdf" ? "PDF" : t("docs.image")} ·{" "}
                  {format.dateTime(new Date(file.createdAt), { dateStyle: "medium", timeStyle: "short" })} ·{" "}
                  {Math.max(1, Math.round(file.sizeBytes / 1024))} KB
                </span>
                <button
                  type="button"
                  onClick={() => view(file)}
                  disabled={isPending}
                  className="font-medium text-brand-700 hover:underline disabled:opacity-60"
                >
                  {t("docs.view")}
                </button>
                <button type="button" onClick={() => remove(file)} disabled={isPending} className="font-medium text-text-danger hover:underline disabled:opacity-60">{t("docs.delete")}</button>
              </div>
            ))}
          </div>
        </DataPanel>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-text-secondary">{label}</dt>
      <dd className="text-right text-text-primary">{value}</dd>
    </div>
  );
}
