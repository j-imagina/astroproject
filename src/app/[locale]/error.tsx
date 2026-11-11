"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";

/** Unexpected error (500) inside a page. Next passes the error and a reset that re-renders the page. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("ErrorPage");

  useEffect(() => {
    // The digest is the only thing the user can quote to support; the details stay on the server.
    console.error(error);
  }, [ error ]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <div className="relative">
        <p
          aria-hidden
          className="bg-gradient-to-br from-brand-200 via-brand-500 to-brand-900 bg-clip-text font-heading text-[110px] leading-none font-bold tracking-tight text-transparent sm:text-[140px]"
        >
          500
        </p>
        <span className="absolute -right-4 -bottom-2 flex h-14 w-14 items-center justify-center rounded-full bg-state-urgent-bg text-state-urgent-text ring-4 ring-surface-0">
          <Icon name="triangle-alert" size={24} strokeWidth={1.75} />
        </span>
      </div>

      <h1 className="mt-6 font-heading text-2xl font-bold text-brand-900">{t("title")}</h1>
      <p className="mt-2 max-w-md text-sm font-normal text-text-secondary">{t("description")}</p>
      {error.digest && <p className="mt-2 text-xs text-text-secondary">{t("reference", { digest: error.digest })}</p>}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="btn-gradient flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
        >
          <Icon name="refresh-cw" size={16} strokeWidth={1.75} />
          {t("retry")}
        </button>
        <Link href="/admin" className="rounded-full border border-border px-6 py-3 text-sm font-semibold text-brand-900 hover:bg-surface-1">
          {t("home")}
        </Link>
      </div>
    </div>
  );
}
