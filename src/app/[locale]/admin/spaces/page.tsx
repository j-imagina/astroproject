import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { countSpaces, flattenSpaces, getCurrentUser, getMySpaces } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { SpacesPicker } from "./spaces-picker";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SpacesPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/spaces",
    noIndex: true,
  });
}

export default async function SpacesPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const user = await getCurrentUser();

  if (!user) {
    redirect({ href: "/admin/login", locale });
  }

  const spaces = await getMySpaces();
  const options = flattenSpaces(spaces);

  if (countSpaces(spaces) === 0 && !user?.isSuperAdmin) {
    redirect({ href: "/admin", locale });
  }

  if (user?.isSuperAdmin) {
    const t = await getTranslations({ locale, namespace: "SpacesPage" });
    options.push({ role: "platform", id: "app", condominiumId: "", label: t("appOption") });
  }

  return <SpacesPicker locale={locale} options={options} />;
}
