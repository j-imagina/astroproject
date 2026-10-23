import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getActiveSpace, getCondominium, getCondominiumSettings, getCondominiumSummary, getLanguages } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { Forbidden } from "@/components/ui/forbidden";
import { SettingsView } from "./settings-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SettingsPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/settings",
    noIndex: true,
  });
}

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const activeSpace = await getActiveSpace();

  if (!activeSpace) {
    redirect({ href: "/admin", locale });
    return null;
  }

  if (activeSpace.role !== "admin") {
    return <Forbidden />;
  }

  const [ condominium, settings, summary, languages ] = await Promise.all([
    getCondominium(activeSpace.condominiumId),
    getCondominiumSettings(activeSpace.condominiumId),
    getCondominiumSummary(activeSpace.condominiumId),
    getLanguages(),
  ]);

  if (!condominium) {
    redirect({ href: "/admin", locale });
    return null;
  }

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <SettingsView condominium={condominium} initialSettings={settings} summary={summary} languages={languages} />
    </div>
  );
}
