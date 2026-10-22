import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getActiveSpace, getGuards, getPerson, getPermissions, getCondominium } from "@/lib/auth/dal";
import { listDocumentTypes } from "@/lib/auth/api";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { GuardsView, type GuardEntry } from "./guards-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "GuardsPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/guards",
    noIndex: true,
  });
}

export default async function GuardsPage({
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

  const [ guards, permissions, condominium ] = await Promise.all([
    getGuards(activeSpace.condominiumId),
    getPermissions(),
    getCondominium(activeSpace.condominiumId),
  ]);

  const documentTypes = await listDocumentTypes(condominium?.countryId);

  const entries: GuardEntry[] = await Promise.all(
    guards.map(async (guard) => {
      const person = await getPerson(guard.personId);
      return { guard, person };
    })
  );

  const guardPermissions = permissions.modules.guards;

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <GuardsView
        initialGuards={entries}
        condominiumId={activeSpace.condominiumId}
        documentTypes={documentTypes}
        canCreate={guardPermissions?.create ?? false}
        canUpdate={guardPermissions?.update ?? false}
      />
    </div>
  );
}
