import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";

export async function InvalidResetLink() {
  const t = await getTranslations("ResetPasswordPage");

  return (
    <main className="w-full max-w-md rounded-card bg-surface-0 p-8 text-center shadow-[0_8px_24px_rgba(80,147,172,0.10),0_2px_6px_rgba(80,147,172,0.06)]">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-element bg-bg-danger text-text-danger">
        <Icon name="alert-triangle" size={24} strokeWidth={1.75} />
      </div>

      <h1 className="mt-4 font-heading text-2xl font-semibold text-text-primary">
        {t("invalidLinkTitle")}
      </h1>

      <p className="mt-3 text-sm leading-relaxed text-text-secondary">
        {t("invalidLinkDescription")}
      </p>

      <Link
        href="/admin/forgot-password"
        className="mt-6 inline-block font-medium text-brand-700 hover:underline"
      >
        {t("requestNewLink")}
      </Link>
    </main>
  );
}
