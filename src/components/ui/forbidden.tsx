"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Icon } from "./icon";

/**
 * Full-page "you don't have access" state for a route gated by role
 * (e.g. a super_admin-only page visited by a regular admin) — rendered
 * in place, not a redirect, so it's clear this was a permissions
 * decision rather than the page silently bouncing you elsewhere.
 */
export function Forbidden({ backHref = "/admin" }: { backHref?: string }) {
  const t = useTranslations("ForbiddenPage");

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-state-urgent-bg text-state-urgent-text ring-4 ring-state-urgent-text/10">
        <Icon name="shield-alert" size={28} strokeWidth={1.75} />
      </span>
      <h1 className="mt-5 font-heading text-2xl font-bold text-text-primary">{t("title")}</h1>
      <p className="mt-2 max-w-md text-sm font-normal text-text-secondary">{t("description")}</p>
      <Link
        href={backHref}
        className="mt-6 flex items-center gap-2 rounded-pill bg-brand-500 px-5 py-3 text-sm font-medium text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] transition-colors duration-150 hover:bg-brand-700"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("backToAdmin")}
      </Link>
    </div>
  );
}
