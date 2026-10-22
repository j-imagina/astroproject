"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/lib/seo/site-config";
import { Icon } from "./icon";

/**
 * Full-page "you don't have access" (403) state for a route gated by role
 * (e.g. a super_admin-only page visited by a regular admin) or by a module the
 * condominium turned off — rendered in place, not a redirect, so it's clear
 * this was a permissions decision rather than the page silently bouncing you
 * elsewhere.
 */
export function Forbidden({
  backHref = "/admin",
  variant = "role",
}: {
  backHref?: string;
  /** `module` = the condominium turned this module off in Settings, rather than a role restriction. */
  variant?: "role" | "module";
}) {
  const t = useTranslations("ForbiddenPage");
  const isModule = variant === "module";
  const email = siteConfig.supportEmail;

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <div className="relative">
        <p
          aria-hidden
          className="bg-gradient-to-br from-brand-200 via-brand-500 to-brand-900 bg-clip-text font-heading text-[110px] leading-none font-bold tracking-tight text-transparent sm:text-[140px]"
        >
          403
        </p>
        <span className="absolute -right-4 -bottom-2 flex h-14 w-14 items-center justify-center rounded-full bg-state-urgent-bg text-state-urgent-text ring-4 ring-surface-0">
          <Icon name={isModule ? "power-off" : "shield-alert"} size={24} strokeWidth={1.75} />
        </span>
      </div>

      <p className="mt-6 text-xs font-semibold tracking-[0.12em] text-text-secondary uppercase">{t("code")}</p>
      <h1 className="mt-1 font-heading text-2xl font-bold text-brand-900">
        {t(isModule ? "moduleTitle" : "title")}
      </h1>
      <p className="mt-2 max-w-md text-sm font-normal text-text-secondary">
        {t(isModule ? "moduleDescription" : "description")}
      </p>

      <Link
        href={backHref}
        className="btn-gradient mt-6 flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("backToAdmin")}
      </Link>

      <p className="mt-8 flex max-w-md flex-wrap items-center justify-center gap-x-1.5 text-sm text-text-secondary">
        <Icon name="life-buoy" size={16} strokeWidth={1.75} className="text-brand-500" />
        {t.rich(isModule ? "moduleHelp" : "help", {
          email: () => (
            <a href={`mailto:${email}`} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
              {email}
            </a>
          ),
        })}
      </p>
    </div>
  );
}
