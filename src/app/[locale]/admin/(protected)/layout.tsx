import { isPlatformSpace } from "@/lib/auth/access";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { countSpaces, getActiveSpace, getCondominiumSettings, getCurrentUser, getMySpaces, getPermissions } from "@/lib/auth/dal";
import { getPerson, getProfileImageUrl } from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { MobileNavProvider } from "./mobile-nav";
import { DisplayPreferencesProvider } from "@/components/ui/display-preferences";
import { AccessProvider } from "@/lib/auth/access-context";
import type { Locale } from "@/i18n/routing";

export default async function AdminLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = (await params) as { locale: Locale };
  const user = await getCurrentUser();

  if (!user) {
    redirect({ href: "/admin/login", locale });
    return null;
  }

  const session = await getSessionCookie();
  const profileImageUrl = user.person && session
    ? await getPerson(session.accessToken, user.person.id)
        .then((person) => person.hasProfileImage ? getProfileImageUrl(session.accessToken, user.person!.id).then((result) => result.url) : undefined)
        .catch(() => undefined)
    : undefined;

  const activeSpace = await getActiveSpace();
  const spaces = await getMySpaces();
  // A super_admin always has the synthetic "App" (platform) option on top of
  // their real spaces — see spaces/page.tsx — so they can pick between it
  // and even a single real space.
  const pickableSpaceCount = countSpaces(spaces) + (user?.isSuperAdmin ? 1 : 0);
  const hasMultipleSpaces = pickableSpaceCount > 1;

  if (!activeSpace && hasMultipleSpaces) {
    redirect({ href: "/admin/spaces", locale });
  }

  // The active space's permissions, provided read-only to the whole admin tree.
  const permissions = await getPermissions();
  const t = await getTranslations("AdminPage");
  // Modules the condominium turned off in Settings are hidden from the nav (and gated per route, see module-gate.tsx).
  const settings =
    activeSpace && !isPlatformSpace(activeSpace) ? await getCondominiumSettings(activeSpace.condominiumId) : null;

  return (
    <AccessProvider role={activeSpace?.role} permissions={permissions}>
    <DisplayPreferencesProvider formatClock={settings?.formatClock ?? 12}>
      <MobileNavProvider>
        {/* The document scrolls; the sidebar is fixed on desktop and the topbar sticks to the top. */}
        <div className="app-canvas flex min-h-screen flex-1 flex-col p-4">
          <Sidebar isSuperAdmin={user?.isSuperAdmin ?? false} activeSpace={activeSpace} settings={settings} />
          <div className="flex min-w-0 flex-1 flex-col gap-5 lg:pl-[270px]">
            <div className="sticky top-0 z-20 -mt-4 bg-gradient-to-b from-[#e7eff5] from-60% to-transparent pt-4 pb-1">
              <Topbar
                locale={locale}
                user={user}
                profileImageUrl={profileImageUrl}
                activeSpace={activeSpace}
                hasMultipleSpaces={hasMultipleSpaces}
                settings={settings}
              />
            </div>
            <main className="flex flex-1 flex-col">
              <div className="flex flex-1 flex-col">{children}</div>
              <footer className="flex flex-wrap items-center justify-between gap-2 px-4 pt-6 pb-1 text-xs text-text-secondary">
                <span>
                  <span className="font-semibold text-brand-900">HabitApp</span>
                  <span className="mx-2">·</span>
                  {t("footer.tagline")}
                </span>
                <span>{t("footer.motto")}</span>
              </footer>
            </main>
          </div>
        </div>
      </MobileNavProvider>
    </DisplayPreferencesProvider>
    </AccessProvider>
  );
}
