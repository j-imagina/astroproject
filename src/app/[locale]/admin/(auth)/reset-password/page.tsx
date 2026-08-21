import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { ResetPasswordForm } from "./reset-password-form";
import { InvalidResetLink } from "./invalid-reset-link";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ResetPasswordPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/reset-password",
    noIndex: true,
  });
}

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ token_hash?: string }>;
}) {
  const { locale } = await params;
  const { token_hash: tokenHash } = await searchParams;
  const user = await getCurrentUser();

  if (user) {
    redirect({ href: "/admin", locale });
  }

  if (!tokenHash) {
    return <InvalidResetLink />;
  }

  return <ResetPasswordForm locale={locale} tokenHash={tokenHash} />;
}
