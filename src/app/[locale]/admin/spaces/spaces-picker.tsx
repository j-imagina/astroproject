"use client";

import { useTransition } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { selectSpaceAction } from "@/lib/auth/actions";
import type { ActiveSpace, SpaceRole } from "@/lib/auth/types";
import type { Locale } from "@/i18n/routing";

const ROLE_ICON: Record<SpaceRole, React.ReactNode> = {
  admin: <Icon name="building-2" size={20} strokeWidth={1.75} />,
  owner: <Icon name="key-round" size={20} strokeWidth={1.75} />,
  resident: <Icon name="user" size={20} strokeWidth={1.75} />,
  guard: <Icon name="shield" size={20} strokeWidth={1.75} />,
  platform: <Icon name="layout-grid" size={20} strokeWidth={1.75} />,
};

export function SpacesPicker({
  locale,
  options,
}: {
  locale: Locale;
  options: ActiveSpace[];
}) {
  const t = useTranslations("SpacesPage");
  const [ isPending, startTransition ] = useTransition();

  const handleSelect = (space: ActiveSpace) => {
    startTransition(() => selectSpaceAction(locale, space));
  };

  return (
    <main className="app-canvas flex min-h-screen flex-1 items-center justify-center px-4 py-16">
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [ 0.22, 1, 0.36, 1 ] }}
        className="dash-card w-full max-w-lg rounded-[28px] p-6 sm:p-8"
      >
        <div className="flex items-center gap-4">
          <span className="btn-gradient flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full text-white">
            <Icon name="layout-grid" size={28} strokeWidth={1.75} />
          </span>
          <h1 className="font-heading text-3xl leading-tight font-bold tracking-tight text-brand-900">{t("title")}</h1>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-text-secondary">{t("description")}</p>

        <div className="mt-6 flex flex-col gap-3">
          {options.map((option) => (
            <button
              key={`${option.role}-${option.id}`}
              type="button"
              disabled={isPending}
              onClick={() => handleSelect(option)}
              className="group flex items-center gap-4 rounded-[18px] border border-border/70 bg-surface-0 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:bg-brand-50/40 disabled:pointer-events-none disabled:opacity-60"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                {ROLE_ICON[ option.role ]}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-base font-semibold text-brand-900">{option.label}</span>
                <span className="text-sm text-text-secondary">{t(`roles.${option.role}`)}</span>
              </span>
              <Icon
                name="chevron-right"
                size={18}
                strokeWidth={2}
                className="shrink-0 text-text-secondary transition-colors group-hover:text-brand-700"
              />
            </button>
          ))}
        </div>
      </motion.div>
    </main>
  );
}
