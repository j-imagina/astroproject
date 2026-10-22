import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getActiveSpace, getCommonAreas, getPermissions } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { CommonAreasView } from "./common-areas-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "CommonAreasPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/common-areas",
    noIndex: true,
  });
}

export default async function CommonAreasPage({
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

  const [ areas, permissions ] = await Promise.all([
    getCommonAreas(activeSpace.condominiumId),
    getPermissions(),
  ]);

  const areaPermissions = permissions.modules[ "common-areas" ];

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <CommonAreasView
        initialAreas={areas}
        condominiumId={activeSpace.condominiumId}
        canCreate={areaPermissions?.create ?? false}
      />
    </div>
  );
}
