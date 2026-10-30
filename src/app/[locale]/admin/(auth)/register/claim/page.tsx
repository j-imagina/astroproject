import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { listDocumentTypes } from "@/lib/auth/api";
import { getCountries } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { ClaimProfileForm } from "./claim-profile-form";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ClaimProfilePage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/register/claim",
    noIndex: true,
  });
}

export default async function ClaimProfilePage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const user = await getCurrentUser();

  if (user) {
    redirect({ href: "/admin", locale });
  }

  const [ documentTypes, countries ] = await Promise.all([ listDocumentTypes(), getCountries() ]);

  return <ClaimProfileForm locale={locale} countries={countries} documentTypes={documentTypes} />;
}
