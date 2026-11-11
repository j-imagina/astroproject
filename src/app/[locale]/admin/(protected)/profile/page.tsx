import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { DataPanel } from "@/components/ui/data-panel";
import { Icon } from "@/components/ui/icon";
import { getCurrentUser } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import type { Locale } from "@/i18n/routing";
import { ProfileForm } from "./profile-form";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ProfilePage" });
  return buildMetadata({ locale, title: t("title"), description: t("description"), path: "/admin/profile", noIndex: true });
}

export default async function ProfilePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const [ user, t ] = await Promise.all([ getCurrentUser(), getTranslations("ProfilePage") ]);
  if (!user) {
    redirect({ href: "/admin/login", locale });
    return null;
  }

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <PageHeader icon={<Icon name="user-round" size={28} strokeWidth={1.75} />} title={t("title")} description={t("description")} />
      <DataPanel className="mt-8 max-w-3xl">
        {user.person ? (
          <ProfileForm person={user.person} accountEmail={user.email ?? ""} />
        ) : (
          <p className="text-sm text-text-secondary">{t("unlinked")}</p>
        )}
      </DataPanel>
    </div>
  );
}

