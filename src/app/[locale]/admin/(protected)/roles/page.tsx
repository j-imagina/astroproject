import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  getActiveSpace,
  getCondominiumRoles,
  getPeopleDirectory,
  getPermissionCatalog,
  getRoleAssignments,
} from "@/lib/auth/dal";
import { isAdminSpace } from "@/lib/auth/access";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { Forbidden } from "@/components/ui/forbidden";
import { RolesView, type RolePerson } from "./roles-view";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "RolesPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/admin/roles",
    noIndex: true,
  });
}

export default async function RolesPage({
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

  if (!isAdminSpace(activeSpace)) {
    return <Forbidden />;
  }

  const condominiumId = activeSpace.condominiumId;
  const [ catalog, roles, assignments, directory ] = await Promise.all([
    getPermissionCatalog(),
    getCondominiumRoles(condominiumId),
    getRoleAssignments(condominiumId),
    getPeopleDirectory(condominiumId),
  ]);

  // One row per person. Their base type decides their system role when they have no explicit one.
  const peopleById = new Map<string, RolePerson>();
  for (const entry of directory) {
    if (peopleById.has(entry.personId)) continue;
    peopleById.set(entry.personId, {
      id: entry.personId,
      name: `${entry.firstName} ${entry.lastName}`.trim(),
      baseRole: entry.role,
    });
  }
  const people = Array.from(peopleById.values()).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="flex-1 px-2 pt-4 pb-2 sm:px-3">
      <RolesView
        condominiumId={condominiumId}
        catalog={catalog}
        initialRoles={roles}
        initialAssignments={assignments}
        people={people}
      />
    </div>
  );
}
