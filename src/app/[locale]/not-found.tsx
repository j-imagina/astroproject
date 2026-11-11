"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";

/** Page not found (404). Shown for unknown addresses under the locale. */
export default function NotFound() {
  const t = useTranslations("NotFoundPage");

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <div className="relative">
        <p
          aria-hidden
          className="bg-gradient-to-br from-brand-200 via-brand-500 to-brand-900 bg-clip-text font-heading text-[110px] leading-none font-bold tracking-tight text-transparent sm:text-[140px]"
        >
          404
        </p>
        <span className="absolute -right-4 -bottom-2 flex h-14 w-14 items-center justify-center rounded-full bg-state-attention-bg text-state-attention-text ring-4 ring-surface-0">
          <Icon name="map-pin-off" size={24} strokeWidth={1.75} />
        </span>
      </div>

      <h1 className="mt-6 font-heading text-2xl font-bold text-brand-900">{t("title")}</h1>
      <p className="mt-2 max-w-md text-sm font-normal text-text-secondary">{t("description")}</p>

      <Link
        href="/admin"
        className="btn-gradient mt-6 flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
      >
        <Icon name="house" size={16} strokeWidth={1.75} />
        {t("home")}
      </Link>
    </div>
  );
}
