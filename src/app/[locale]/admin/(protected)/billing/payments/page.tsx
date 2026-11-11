import { redirect } from "@/i18n/navigation";
import { isAdminSpace } from "@/lib/auth/access";
import { getActiveSpace, getPaymentAccounts } from "@/lib/auth/dal";
import { PaymentAccountsView } from "./payment-accounts-view";
import type { Locale } from "@/i18n/routing";

export default async function PaymentAccountsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const activeSpace = await getActiveSpace();

  // Gateway accounts receive the condominium's money, so only its administrator manages them.
  if (!isAdminSpace(activeSpace)) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const accounts = await getPaymentAccounts(activeSpace.condominiumId);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <PaymentAccountsView initialAccounts={accounts} />
    </div>
  );
}
