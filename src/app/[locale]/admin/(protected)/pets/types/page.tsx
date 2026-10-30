import { can } from "@/lib/auth/access";
import { getTourCompleted } from "@/lib/auth/dal";
import { ModuleTour } from "@/components/ui/module-tour";
import { PET_TYPES_TOUR_KEY } from "@/lib/tour-keys";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getActiveSpace, getPermissions, getPetTypes, getPetsForCondominium } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { PetTypesView } from "./types-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PetTypesPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/pets/types",
    noIndex: true,
  });
}

export default async function PetTypesPage({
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

  const [ petTypes, pets, permissions ] = await Promise.all([
    getPetTypes(activeSpace.condominiumId),
    getPetsForCondominium(activeSpace.condominiumId),
    getPermissions(),
  ]);

    if (!can(permissions, "pet-types", "read")) {
    redirect({ href: "/admin/pets", locale });
    return null;
  }

  // Shown in the delete confirmation: how many pets lose their type if it goes.
  const petCounts: Record<string, number> = {};
  for (const pet of pets) {
    if (pet.petTypeId) petCounts[ pet.petTypeId ] = (petCounts[ pet.petTypeId ] ?? 0) + 1;
  }

  const tourCompleted = await getTourCompleted(PET_TYPES_TOUR_KEY);

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <ModuleTour
        tourKey={PET_TYPES_TOUR_KEY}
        initiallyCompleted={tourCompleted}
        namespace="PetTypesPage.tour"
        prefix="pettypes"
        steps={[
          { key: "intro", anchor: "header" },
          { key: "list", anchor: "list" },
          { key: "add", anchor: "header", when: can(permissions, "pet-types", "create") },
          { key: "edit", anchor: "list", when: can(permissions, "pet-types", "update") },
          { key: "delete", anchor: "list", when: can(permissions, "pet-types", "delete") },
        ]}
      />
      <PetTypesView
        condominiumId={activeSpace.condominiumId}
        initialPetTypes={petTypes}
        petCounts={petCounts}
        canCreate={can(permissions, "pet-types", "create")}
        canUpdate={can(permissions, "pet-types", "update")}
        canDelete={can(permissions, "pet-types", "delete")}
      />
    </div>
  );
}
