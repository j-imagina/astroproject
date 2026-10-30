import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { CONDOMINIUMS_TOUR_KEY } from "@/lib/tour-keys";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { canAccessPlatform, getCountries, getCondominiums, getCondominiumSummary } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { Forbidden } from "@/components/ui/forbidden";
import { CondominiumsView } from "./condominiums-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "CondominiumsPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/condominiums",
    noIndex: true,
  });
}

export default async function CondominiumsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  await params;

  if (!(await canAccessPlatform())) {
    return <Forbidden />;
  }

  const [ condominiums, countries ] = await Promise.all([ getCondominiums(), getCountries() ]);
  const summaries = await Promise.all(
    condominiums.map((condominium) => getCondominiumSummary(condominium.id))
  );

  const rows = condominiums.map((condominium, index) => ({
    condominium,
    summary: summaries[ index ],
  }));

  const tourCompleted = await getTourCompleted(CONDOMINIUMS_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={CONDOMINIUMS_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="CondominiumsPage.tour"
        prefix="condos"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "list", anchor: "list" },
          { key: "search", anchor: "search" },
          { key: "add", anchor: "header", when: true },
        ]}
      />
      <CondominiumsView rows={rows} countries={countries} />
    </div>
  );
}
