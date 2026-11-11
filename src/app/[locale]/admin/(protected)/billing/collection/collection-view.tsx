"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageHeader } from "@/components/ui/page-header";
import { DataPanel, RowActionButton, StatusPill, TableShell, Th, tableCellClass, tableHeadRowClass, tableRowClass } from "@/components/ui/data-panel";
import { Switch } from "@/components/ui/switch";
import type { CollectionAccount, CollectionSettings } from "@/lib/auth/types";
import { saveCollectionAccountAction, setCollectionAccountActiveAction, setCollectionSettingAction } from "./actions";
import { collectionAccountSchema, type CollectionAccountFormValues } from "./validation";

type Modal = { kind: "create" } | { kind: "edit"; account: CollectionAccount } | null;

export function CollectionView({
  initialSettings,
  initialAccounts,
}: {
  initialSettings: CollectionSettings | null;
  initialAccounts: CollectionAccount[];
}) {
  const t = useTranslations("CollectionPage");
  const [ settings, setSettings ] = useState<CollectionSettings | null>(initialSettings);
  const [ accounts, setAccounts ] = useState<CollectionAccount[]>(initialAccounts);
  const [ modal, setModal ] = useState<Modal>(null);
  const [ formError, setFormError ] = useState<string | undefined>();
  const [ listError, setListError ] = useState<string | undefined>();
  const [ isPending, startTransition ] = useTransition();

  /** Known codes get their own message; anything else falls back to the generic one. */
  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));

  const toggleSetting = (key: keyof CollectionSettings, value: boolean) => {
    setListError(undefined);
    startTransition(async () => {
      const result = await setCollectionSettingAction({ [key]: value });
      if (result.error || !result.settings) {
        setListError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      setSettings(result.settings);
    });
  };

  const toggleAccount = (account: CollectionAccount) => {
    setListError(undefined);
    startTransition(async () => {
      const result = await setCollectionAccountActiveAction(account.id, !account.isActive);
      if (result.error || !result.account) {
        setListError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      const saved = result.account;
      setAccounts((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
    });
  };

  const saveAccount = (values: CollectionAccountFormValues) => {
    if (!modal) return;
    setFormError(undefined);
    startTransition(async () => {
      const result = await saveCollectionAccountAction(modal.kind === "edit" ? modal.account.id : null, values);
      if (result.error || !result.account) {
        setFormError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      const saved = result.account;
      setAccounts((prev) => (modal.kind === "edit" ? prev.map((a) => (a.id === saved.id ? saved : a)) : [ ...prev, saved ]));
      setModal(null);
    });
  };

  const fields: DynamicFieldConfig<CollectionAccountFormValues>[] = [
    {
      name: "kind",
      label: t("form.kindLabel"),
      placeholder: t("form.kindPlaceholder"),
      type: "select",
      icon: <Icon name="wallet" size={18} strokeWidth={1.75} />,
      options: [
        { value: "bank_account", label: t("kinds.bank_account") },
        { value: "digital_wallet", label: t("kinds.digital_wallet") },
        { value: "other", label: t("kinds.other") },
      ],
    },
    { name: "name", label: t("form.nameLabel"), placeholder: t("form.namePlaceholder"), icon: <Icon name="tag" size={18} strokeWidth={1.75} /> },
    { name: "holderName", label: t("form.holderLabel"), placeholder: t("form.holderPlaceholder"), icon: <Icon name="user" size={18} strokeWidth={1.75} /> },
    { name: "accountNumber", label: t("form.numberLabel"), placeholder: t("form.numberPlaceholder"), icon: <Icon name="banknote" size={18} strokeWidth={1.75} /> },
    { name: "instructions", label: t("form.instructionsLabel"), placeholder: t("form.instructionsPlaceholder"), icon: <Icon name="file-text" size={18} strokeWidth={1.75} /> },
  ];

  return (
    <div>
      <PageHeader icon={<Icon name="wallet" size={28} strokeWidth={1.75} />} title={t("title")} description={t("description")} />

      {listError && <p className="mb-4 rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">{listError}</p>}

      <DataPanel>
        <h2 className="font-heading text-xl font-bold text-brand-900">{t("settingsTitle")}</h2>
        {settings ? (
          <div className="mt-4 flex flex-col gap-3">
            <SettingRow label={t("settings.automatedPayments")} hint={t("settings.automatedPaymentsHint")}>
              <Switch
                label={t("settings.automatedPayments")}
                checked={settings.automatedPaymentsEnabled}
                disabled={isPending}
                onChange={(value) => toggleSetting("automatedPaymentsEnabled", value)}
              />
            </SettingRow>
            <SettingRow label={t("settings.receiptsTrusted")} hint={t("settings.receiptsTrustedHint")}>
              <Switch
                label={t("settings.receiptsTrusted")}
                checked={settings.receiptsTrusted}
                disabled={isPending}
                onChange={(value) => toggleSetting("receiptsTrusted", value)}
              />
            </SettingRow>
          </div>
        ) : (
          <p className="mt-4 text-sm text-text-secondary">{t("settings.unavailable")}</p>
        )}
      </DataPanel>

      <DataPanel>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-xl font-bold text-brand-900">{t("accountsTitle")}</h2>
          <RowActionButton
            icon="plus"
            tone="brand"
            onClick={() => {
              setFormError(undefined);
              setModal({ kind: "create" });
            }}
            disabled={isPending}
          >
            {t("add")}
          </RowActionButton>
        </div>

        {accounts.length === 0 ? (
          <EmptyState icon={<Icon name="wallet" size={26} strokeWidth={1.5} />} title={t("empty")} surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.name")}</Th>
                <Th>{t("table.holder")}</Th>
                <Th>{t("table.number")}</Th>
                <Th>{t("table.active")}</Th>
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id} className={tableRowClass}>
                  <td className={tableCellClass}>
                    <span className="font-semibold text-brand-900">{account.name}</span>
                    <p className="text-xs text-text-secondary">{t(`kinds.${account.kind}`)}</p>
                  </td>
                  <td className={tableCellClass}>{account.holderName}</td>
                  <td className={tableCellClass}>{account.accountNumber}</td>
                  <td className={tableCellClass}>
                    <StatusPill tone={account.isActive ? "normal" : "neutral"}>
                      {account.isActive ? t("active") : t("inactive")}
                    </StatusPill>
                  </td>
                  <td className={tableCellClass}>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(undefined);
                          setModal({ kind: "edit", account });
                        }}
                        disabled={isPending}
                        aria-label={t("edit")}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                      >
                        <Icon name="pencil" size={16} strokeWidth={1.75} />
                      </button>
                      <RowActionButton icon={account.isActive ? "eye-off" : "eye"} tone="brand" onClick={() => toggleAccount(account)} disabled={isPending}>
                        {account.isActive ? t("deactivate") : t("activate")}
                      </RowActionButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </DataPanel>

      <Modal
        open={modal !== null}
        onClose={() => setModal(null)}
        title={modal?.kind === "edit" ? t("edit") : t("add")}
        description={t("form.description")}
        icon={<Icon name="wallet" size={20} strokeWidth={1.75} />}
      >
        {modal && (
          <DynamicForm
            key={modal.kind === "edit" ? modal.account.id : "create"}
            fields={fields}
            schema={collectionAccountSchema}
            onSubmit={saveAccount}
            translateError={(message) => t(`validation.${message}`)}
            submitLabel={modal.kind === "edit" ? t("form.saveChanges") : t("form.submit")}
            submittingLabel={t("form.submitting")}
            pending={isPending}
            formError={formError}
            defaultValues={
              modal.kind === "edit"
                ? {
                    kind: modal.account.kind,
                    name: modal.account.name,
                    holderName: modal.account.holderName,
                    accountNumber: modal.account.accountNumber,
                    instructions: modal.account.instructions ?? "",
                  }
                : { kind: "bank_account", name: "", holderName: "", accountNumber: "", instructions: "" }
            }
          />
        )}
      </Modal>
    </div>
  );
}

/** A switch with its meaning written next to it, so the state is never a bare toggle. */
function SettingRow({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-element border border-border bg-surface-0 p-4">
      <div>
        <p className="font-semibold text-brand-900">{label}</p>
        <p className="text-sm text-text-secondary">{hint}</p>
      </div>
      {children}
    </div>
  );
}
