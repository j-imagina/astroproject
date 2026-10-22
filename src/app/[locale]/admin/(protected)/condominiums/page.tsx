import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { canAccessPlatform, getCondominiums, getCondominiumSummary } from "@/lib/auth/dal";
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

  const condominiums = await getCondominiums();
  const summaries = await Promise.all(
    condominiums.map((condominium) => getCondominiumSummary(condominium.id))
  );

  const rows = condominiums.map((condominium, index) => ({
    condominium,
    summary: summaries[ index ],
  }));

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <CondominiumsView rows={rows} />
    </div>
  );
}
