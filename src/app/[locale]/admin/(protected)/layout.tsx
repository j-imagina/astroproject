import { redirect } from "@/i18n/navigation";
import { countSpaces, getActiveSpace, getCurrentUser, getMySpaces } from "@/lib/auth/dal";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { MobileNavProvider } from "./mobile-nav";
import type { Locale } from "@/i18n/routing";

export default async function AdminLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = (await params) as { locale: Locale };
  const user = await getCurrentUser();

  if (!user) {
    redirect({ href: "/admin/login", locale });
  }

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

  return (
    <MobileNavProvider>
      <div className="app-canvas flex h-screen flex-1 gap-4 overflow-hidden p-4">
        <Sidebar isSuperAdmin={user?.isSuperAdmin ?? false} activeSpaceRole={activeSpace?.role} />
        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden">
          <Topbar
            locale={locale}
            user={user}
            activeSpace={activeSpace}
            hasMultipleSpaces={hasMultipleSpaces}
          />
          <main className="flex-1 overflow-y-auto pr-1 pb-2">{children}</main>
        </div>
      </div>
    </MobileNavProvider>
  );
}
