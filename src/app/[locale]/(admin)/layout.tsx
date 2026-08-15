import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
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

  return <>{children}</>;
}
