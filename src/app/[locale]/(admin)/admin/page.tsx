import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { LogoutButton } from "./logout-button";
import { DashboardCard, DashboardIcon } from "./dashboard-card";
import type { Locale } from "@/i18n/routing";

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("AdminPage");
  const user = await getCurrentUser();

  return (
    <div className="flex flex-1 flex-col gap-6 bg-surface-1 px-6 py-16">
      <DashboardCard>
        <div>
          <DashboardIcon />
          <h1 className="font-heading text-2xl font-semibold text-text-primary">
            {t("title")}
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            {t("signedInAs", { email: user?.email ?? "" })}
          </p>
        </div>

        <LogoutButton locale={locale} />
      </DashboardCard>
    </div>
  );
}
