"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { logoutAction, switchSpaceAction } from "@/lib/auth/actions";
import { LanguageSwitcher } from "./language-switcher";
import { NotificationsBell } from "./notifications-bell";
import { useMobileNav } from "./mobile-nav";
import type { Locale } from "@/i18n/routing";
import type { ActiveSpace, AuthUser } from "@/lib/auth/types";

export function Topbar({
  locale,
  user,
  activeSpace,
  hasMultipleSpaces,
}: {
  locale: Locale;
  user: AuthUser | null;
  activeSpace: ActiveSpace | null;
  hasMultipleSpaces: boolean;
}) {
  const t = useTranslations("AdminPage");
  const { open: mobileNavOpen, setOpen: setMobileNavOpen } = useMobileNav();
  const [ open, setOpen ] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [ open ]);

  const displayName = user?.person
    ? `${user.person.firstName} ${user.person.lastName}`
    : user?.email ?? "";

  return (
    <header className="flex h-16 shrink-0 items-center justify-between rounded-card bg-surface-0/80 px-6 shadow-card ring-1 ring-white/70 backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileNavOpen(!mobileNavOpen)}
          aria-label={t(mobileNavOpen ? "sidebar.collapse" : "sidebar.expand")}
          aria-expanded={mobileNavOpen}
          className="flex h-10 w-10 items-center justify-center rounded-element text-text-primary transition-colors hover:bg-surface-1 lg:hidden"
        >
          <Icon name="menu" size={20} strokeWidth={1.75} />
        </button>
        <span className="hidden h-8 w-1 rounded-full bg-brand-500 sm:block" aria-hidden />
        <div className="flex flex-col">
          {activeSpace ? (
            <>
              <span className="text-sm font-bold text-text-primary">{activeSpace.label}</span>
              <span className="text-xs font-normal text-text-secondary">
                {t(`roles.${activeSpace.role}`)}
              </span>
            </>
          ) : (
            <span className="font-heading text-sm font-bold text-text-primary">{t("title")}</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <NotificationsBell userId={user?.id} />
        <LanguageSwitcher locale={locale} />

        <div className="relative" ref={containerRef}>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={open}
            className="flex items-center gap-3 rounded-element py-2 pr-3 pl-3 text-left transition-colors hover:bg-surface-1"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-700 text-white">
              <Icon name="user-round" size={17} strokeWidth={1.75} />
            </span>
            <span className="hidden flex-col sm:flex">
              <span className="max-w-[160px] truncate text-sm font-medium text-text-primary">
                {displayName}
              </span>
              <span className="max-w-[160px] truncate text-xs text-text-secondary">
                {user?.email}
              </span>
            </span>
            <Icon
              name="chevron-down"
              size={16}
              strokeWidth={1.75}
              className={`text-text-secondary transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>

          <AnimatePresence>
            {open && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15, ease: [ 0.22, 1, 0.36, 1 ] }}
              role="menu"
              className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-element bg-surface-0 p-1.5 shadow-[0_12px_28px_rgba(43,43,41,0.14)]"
            >
              <div className="px-3 py-2">
                <p className="truncate text-sm font-medium text-text-primary">{displayName}</p>
                <p className="truncate text-xs text-text-secondary">{user?.email}</p>
              </div>

              {hasMultipleSpaces && (
                <form action={switchSpaceAction.bind(null, locale)}>
                  <button
                    type="submit"
                    role="menuitem"
                    className="flex w-full items-center gap-2.5 rounded-element px-3 py-2.5 text-left text-sm text-text-primary transition-colors hover:bg-surface-1"
                  >
                    <Icon name="refresh-cw" size={16} strokeWidth={1.75} />
                    {t("switchSpace")}
                  </button>
                </form>
              )}

              <form action={logoutAction.bind(null, locale)}>
                <button
                  type="submit"
                  role="menuitem"
                  className="flex w-full items-center gap-2.5 rounded-element px-3 py-2.5 text-left text-sm text-text-danger transition-colors hover:bg-bg-danger"
                >
                  <Icon name="log-out" size={16} strokeWidth={1.75} />
                  {t("logout")}
                </button>
              </form>
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
