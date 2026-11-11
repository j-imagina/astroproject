import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { safeAdminReturnTo } from "@/lib/auth/return-to";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { LoginForm } from "./login-form";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "LoginPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/login",
    noIndex: true,
  });
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { locale } = await params;
  const { returnTo } = await searchParams;
  const user = await getCurrentUser();

  if (user) {
    redirect({ href: safeAdminReturnTo(returnTo) ?? "/admin", locale });
  }

  return <LoginForm locale={locale} returnTo={returnTo} />;
}
