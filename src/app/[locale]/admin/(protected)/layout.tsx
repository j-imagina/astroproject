import { redirect } from "@/i18n/navigation";
import { countSpaces, getActiveSpace, getCurrentUser, getMySpaces } from "@/lib/auth/dal";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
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
  const hasMultipleSpaces = countSpaces(spaces) > 1;

  if (!activeSpace && hasMultipleSpaces) {
    redirect({ href: "/admin/spaces", locale });
  }

  return (
    <div className="flex h-screen flex-1 overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          locale={locale}
          user={user}
          activeSpace={activeSpace}
          hasMultipleSpaces={hasMultipleSpaces}
        />
        <main className="flex-1 overflow-y-auto bg-surface-2">{children}</main>
      </div>
    </div>
  );
}
