import { can } from "@/lib/auth/access";
import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { GUARDS_TOUR_KEY } from "@/lib/tour-keys";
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

  
  const tourCompleted = await getTourCompleted(GUARDS_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={GUARDS_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="GuardsPage.tour"
        prefix="guards"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "list", anchor: "list" },
          { key: "search", anchor: "search" },
          { key: "add", anchor: "header", when: can(permissions, "guards", "create") },
          { key: "edit", anchor: "list", when: can(permissions, "guards", "update") },
        ]}
      />
      <GuardsView
        initialGuards={entries}
        condominiumId={activeSpace.condominiumId}
        documentTypes={documentTypes}
        canCreate={can(permissions, "guards", "create")}
        canUpdate={can(permissions, "guards", "update")}
      />
    </div>
  );
}
