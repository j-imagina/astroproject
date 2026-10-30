import { isAdminSpace } from "@/lib/auth/access";
import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { SETTINGS_TOUR_KEY } from "@/lib/tour-keys";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getCondominium,
  getCondominiumSettings,
  getCondominiumSummary,
  getCountries,
} from "@/lib/auth/dal";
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

  if (!isAdminSpace(activeSpace)) {
    return <Forbidden />;
  }

  const [ condominium, settings, summary, countries ] = await Promise.all([
    getCondominium(activeSpace.condominiumId),
    getCondominiumSettings(activeSpace.condominiumId),
    getCondominiumSummary(activeSpace.condominiumId),
    getCountries(),
  ]);

  if (!condominium) {
    redirect({ href: "/admin", locale });
    return null;
  }

  const countryFound = countries.find((country) => country.id === condominium.countryId);
  const countryName = countryFound?.name ?? null;
  const countryIsoCode = countryFound?.isoCode;

  const tourCompleted = await getTourCompleted(SETTINGS_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={SETTINGS_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="SettingsPage.tour"
        prefix="settings"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "info" },
          { key: "display" },
          { key: "modules" },
        ]}
      />
      <SettingsView
        condominium={condominium}
        countryName={countryName}
        countryIsoCode={countryIsoCode}
        initialSettings={settings}
        summary={summary}
      />
    </div>
  );
}
