import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { canAccessPlatform, getAllAdmins } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { Forbidden } from "@/components/ui/forbidden";
import { ClientsView } from "./clients-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ClientsPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/clients",
    noIndex: true,
  });
}

export default async function ClientsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  await params;

  if (!(await canAccessPlatform())) {
    return <Forbidden />;
  }

  const admins = await getAllAdmins();

  return (
    <div className="flex-1 px-6 py-8 lg:px-10">
      <ClientsView admins={admins} />
    </div>
  );
}
