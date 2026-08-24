import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getCondominium,
  getPeopleDirectory,
  getTowers,
  getUnitsForTower,
  getTourCompleted,
} from "@/lib/auth/dal";
import { listDocumentTypes } from "@/lib/auth/api";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { PersonsView, type TowerWithUnits } from "./persons-view";
import { PERSONS_TOUR_KEY } from "@/lib/tour-keys";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PersonsPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/persons",
    noIndex: true,
  });
}

export default async function PersonsPage({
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

  const condominium = await getCondominium(activeSpace.condominiumId);

  const [ entries, towers, documentTypes, tourCompleted ] = await Promise.all([
    getPeopleDirectory(activeSpace.condominiumId),
    getTowers(activeSpace.condominiumId),
    listDocumentTypes(condominium?.countryId),
    getTourCompleted(PERSONS_TOUR_KEY),
  ]);

  const towersWithUnits: TowerWithUnits[] = await Promise.all(
    towers.map(async (tower) => ({ tower, units: await getUnitsForTower(tower.id) }))
  );

  return (
    <div className="flex-1 px-6 py-8 lg:px-10">
      <PersonsView
        condominiumId={activeSpace.condominiumId}
        initialEntries={entries}
        towers={towersWithUnits}
        documentTypes={documentTypes}
        tourCompleted={tourCompleted}
      />
    </div>
  );
}
