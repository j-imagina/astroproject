"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { DataPanel, RowActionButton, StatusPill } from "@/components/ui/data-panel";
import { Switch } from "@/components/ui/switch";
import type { PaymentAccount } from "@/lib/auth/types";
import { disconnectPaymentAccountAction, setPaymentMethodsAction } from "./actions";

/** Shows the account's public identifier only as its last four characters. The rest never reaches the browser. */
export function PaymentAccountsView({ initialAccounts }: { initialAccounts: PaymentAccount[] }) {
  const t = useTranslations("PaymentAccountsPage");
  const [ accounts, setAccounts ] = useState<PaymentAccount[]>(initialAccounts);
  const [ error, setError ] = useState<string | undefined>();
  const [ isPending, startTransition ] = useTransition();

  /** Known codes get their own message; anything else falls back to the generic one. */
  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));

  const replace = (saved: PaymentAccount) => setAccounts((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));

  const toggleMethod = (account: PaymentAccount, code: string, enabled: boolean) => {
    setError(undefined);
    startTransition(async () => {
      const result = await setPaymentMethodsAction(account.id, { [code]: enabled });
      if (result.error || !result.account) {
        setError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      replace(result.account);
    });
  };

  const disconnect = (account: PaymentAccount) => {
    if (!window.confirm(t("confirmDisconnect", { provider: account.provider }))) return;
    setError(undefined);
    startTransition(async () => {
      const result = await disconnectPaymentAccountAction(account.id);
      if (result.error || !result.account) {
        setError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      replace(result.account);
    });
  };

  return (
    <div>
      <PageHeader icon={<Icon name="wallet" size={28} strokeWidth={1.75} />} title={t("title")} description={t("description")} />

      {error && <p className="mb-4 rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">{error}</p>}

      <DataPanel>
        {accounts.length === 0 ? (
          <EmptyState icon={<Icon name="wallet" size={26} strokeWidth={1.5} />} title={t("empty")} surface="element" />
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {accounts.map((account) => (
              <li key={account.id} className="flex flex-col gap-4 rounded-element border border-border bg-surface-0 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-brand-900">{account.provider}</p>
                  <div className="flex flex-wrap gap-2">
                    <StatusPill tone={account.environment === "production" ? "normal" : "attention"}>
                      {t(`environment.${account.environment}`)}
                    </StatusPill>
                    <StatusPill tone={account.verified ? "normal" : "neutral"}>
                      {account.verified ? t("verified") : t("notVerified")}
                    </StatusPill>
                  </div>
                </div>

                <div className="text-sm text-text-secondary">
                  {account.credential.connected && account.credential.maskedCredential
                    ? t("credential.connected", { last4: account.credential.maskedCredential.slice(-4) })
                    : t("credential.none")}
                </div>

                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-brand-900">{t("methodsTitle")}</h3>
                  {account.methods.map((method) => (
                    <div key={method.code} className="flex items-center justify-between gap-3 rounded-element px-2 py-2 hover:bg-surface-1">
                      <span className="text-sm text-text-primary">{method.name}</span>
                      <Switch
                        label={method.name}
                        checked={method.enabled}
                        disabled={isPending}
                        onChange={(value) => toggleMethod(account, method.code, value)}
                      />
                    </div>
                  ))}
                </div>

                {account.credential.connected && (
                  <div>
                    <RowActionButton icon="x" tone="brand" onClick={() => disconnect(account)} disabled={isPending}>
                      {t("disconnect")}
                    </RowActionButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <p className="mt-4 flex items-center gap-2 text-sm text-text-secondary">
          <Icon name="info" size={16} strokeWidth={1.75} />
          {t("connectNote")}
        </p>
      </DataPanel>
    </div>
  );
}
