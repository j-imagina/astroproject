import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { LoginForm } from "./login-form";
import { LoginIllustration } from "./login-illustration";
import type { Locale } from "@/i18n/routing";

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const user = await getCurrentUser();

  if (user) {
    redirect({ href: "/admin", locale });
  }

  return (
    <div className="flex flex-1 items-stretch bg-surface-1">
      <div className="hidden flex-1 items-center justify-center bg-brand-50 p-12 lg:flex">
        <LoginIllustration />
      </div>
      <div className="flex flex-1 items-center justify-center px-6 py-16">
        <LoginForm locale={locale} />
      </div>
    </div>
  );
}
