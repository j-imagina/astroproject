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
    <main className="flex flex-1 items-center justify-center bg-surface-1 px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [ 0.22, 1, 0.36, 1 ] }}
        className="w-full max-w-lg rounded-card bg-surface-0 p-8 shadow-[0_8px_24px_rgba(80,147,172,0.10),0_2px_6px_rgba(80,147,172,0.06)]"
      >
        <h1 className="font-heading text-2xl font-semibold text-text-primary">{t("title")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">{t("description")}</p>

        <div className="mt-6 flex flex-col gap-3">
          {options.map((option) => (
            <button
              key={`${option.role}-${option.id}`}
              type="button"
              disabled={isPending}
              onClick={() => handleSelect(option)}
              className="flex items-center gap-4 rounded-element border border-border bg-surface-0 p-4 text-left transition-colors hover:border-brand-500 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-element bg-brand-50 text-brand-500">
                {ROLE_ICON[ option.role ]}
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-text-primary">{option.label}</span>
                <span className="text-xs text-text-secondary">{t(`roles.${option.role}`)}</span>
              </span>
            </button>
          ))}
        </div>
      </motion.div>
    </main>
  );
}
