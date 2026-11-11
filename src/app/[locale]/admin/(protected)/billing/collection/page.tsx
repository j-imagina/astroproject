import { redirect } from "@/i18n/navigation";
import { isAdminSpace } from "@/lib/auth/access";
import { getActiveSpace, getCollectionAccounts, getCollectionSettingsFor } from "@/lib/auth/dal";
import { CollectionView } from "./collection-view";
import type { Locale } from "@/i18n/routing";

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const activeSpace = await getActiveSpace();

  // Payment accounts and the switches that decide approvals are the administrator's to set.
  if (!isAdminSpace(activeSpace)) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const [ settings, accounts ] = await Promise.all([
    getCollectionSettingsFor(activeSpace.condominiumId),
    getCollectionAccounts(activeSpace.condominiumId),
  ]);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <CollectionView initialSettings={settings} initialAccounts={accounts} />
    </div>
  );
}
