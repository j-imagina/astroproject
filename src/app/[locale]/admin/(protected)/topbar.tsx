"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { logoutAction, switchSpaceAction } from "@/lib/auth/actions";
import { cn } from "@/lib/cn";
import { LanguageSwitcher } from "./language-switcher";
import { NotificationsBell } from "./notifications-bell";
import { useMobileNav } from "./mobile-nav";
import { getVisibleGroups } from "./sidebar";
import type { Locale } from "@/i18n/routing";
import type { ActiveSpace, AuthUser, CondominiumSettings } from "@/lib/auth/types";

/** Closes a popover on outside pointer-down or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) close();
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [ open, close ]);

  return ref;
}

const menuMotion = {
  initial: { opacity: 0, y: -4, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -4, scale: 0.98 },
  transition: { duration: 0.15, ease: [ 0.22, 1, 0.36, 1 ] as const },
};

/** "Buscar en el condominio…" — jumps to any module visible in the sidebar. ⌘K / Ctrl+K focuses it. */
function ModuleSearch({
  isSuperAdmin,
  activeSpace,
  settings,
}: {
  isSuperAdmin: boolean;
  activeSpace: ActiveSpace | null;
  settings: CondominiumSettings | null;
}) {
  const t = useTranslations("AdminPage");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [ query, setQuery ] = useState("");
  const [ open, setOpen ] = useState(false);
  const containerRef = useDismiss(open, () => setOpen(false));

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const modules = [
    { key: "dashboard", label: t("sidebar.dashboard"), href: "/admin", icon: "house" as const },
    ...getVisibleGroups(isSuperAdmin, activeSpace?.role, settings).flatMap((group) =>
      group.items.map((item) => ({ key: item.key, label: t(`sidebar.items.${item.key}`), href: item.href, icon: item.icon }))
    ),
  ];
  const normalized = query.trim().toLowerCase();
  const results = normalized ? modules.filter((module) => module.label.toLowerCase().includes(normalized)) : modules;

  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    router.push(href);
  };

  return (
    <div ref={containerRef} className="relative hidden w-full max-w-[380px] md:block">
      <Icon
        name="search"
        size={18}
        strokeWidth={1.75}
        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-text-secondary"
      />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && results[ 0 ]) go(results[ 0 ].href);
        }}
        placeholder={t("topbar.searchPlaceholder")}
        aria-label={t("topbar.searchPlaceholder")}
        className="h-11 w-full rounded-full border border-border/80 bg-surface-1/80 pr-16 pl-11 text-sm text-text-primary outline-none transition-colors placeholder:text-text-secondary focus:border-brand-500 focus:bg-surface-0 focus:shadow-focus"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-md border border-border bg-surface-0 px-1.5 py-0.5 font-sans text-[11px] text-text-secondary">
        ⌘ K
      </kbd>

      <AnimatePresence>
        {open && (
          <motion.ul
            {...menuMotion}
            role="listbox"
            className="absolute right-0 left-0 z-30 mt-2 max-h-80 overflow-y-auto rounded-element bg-surface-0 p-1.5 shadow-[0_12px_28px_rgba(43,43,41,0.14)]"
          >
            {results.length === 0 ? (
              <li className="px-3 py-4 text-center text-sm text-text-secondary">{t("topbar.noResults")}</li>
            ) : (
              results.map((module) => (
                <li key={module.key}>
                  <button
                    type="button"
                    onClick={() => go(module.href)}
                    className="flex w-full items-center gap-3 rounded-element px-3 py-2.5 text-left text-sm text-text-primary transition-colors hover:bg-brand-50"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                      <Icon name={module.icon} size={16} strokeWidth={1.75} />
                    </span>
                    {module.label}
                  </button>
                </li>
              ))
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Topbar({
  locale,
  user,
  profileImageUrl,
  activeSpace,
  hasMultipleSpaces,
  settings,
}: {
  locale: Locale;
  user: AuthUser | null;
  profileImageUrl?: string;
  activeSpace: ActiveSpace | null;
  hasMultipleSpaces: boolean;
  settings: CondominiumSettings | null;
}) {
  const t = useTranslations("AdminPage");
  const { open: mobileNavOpen, setOpen: setMobileNavOpen } = useMobileNav();
  const [ userOpen, setUserOpen ] = useState(false);
  const userRef = useDismiss(userOpen, () => setUserOpen(false));

  const displayName = user?.person
    ? `${user.person.firstName} ${user.person.lastName}`
    : user?.email ?? "";
  const initials = (user?.person ? `${user.person.firstName[ 0 ] ?? ""}${user.person.lastName[ 0 ] ?? ""}` : displayName[ 0 ] ?? "?").toUpperCase();

  return (
    <header className="glass-panel relative flex h-[76px] shrink-0 items-center gap-4 rounded-[24px] px-4 sm:px-6">
      <button
        type="button"
        onClick={() => setMobileNavOpen(!mobileNavOpen)}
        aria-label={t(mobileNavOpen ? "sidebar.collapse" : "sidebar.expand")}
        aria-expanded={mobileNavOpen}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-brand-900 transition-colors hover:bg-brand-50 lg:hidden"
      >
        <Icon name="menu" size={20} strokeWidth={1.75} />
      </button>

      <div className="flex flex-1 justify-start">
        <ModuleSearch isSuperAdmin={user?.isSuperAdmin ?? false} activeSpace={activeSpace} settings={settings} />
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <NotificationsBell userId={user?.id} />
        <div className="hidden sm:block">
          <LanguageSwitcher locale={locale} />
        </div>

        <span className="mx-1 hidden h-10 w-px bg-border sm:block" aria-hidden />

        <div className="relative" ref={userRef}>
          <button
            type="button"
            onClick={() => setUserOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={userOpen}
            className="flex items-center gap-3 rounded-full py-1 pr-2 pl-1 text-left transition-colors hover:bg-white/70"
          >
            <span className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand-500 to-brand-900 font-heading text-sm font-bold text-white ring-2 ring-white">
              {profileImageUrl ? <span aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${profileImageUrl}")` }} /> : initials}
            </span>
            <span className="hidden flex-col xl:flex">
              <span className="max-w-[160px] truncate text-sm font-semibold text-brand-900">{displayName}</span>
              <span className="max-w-[160px] truncate text-xs text-text-secondary">
                {activeSpace ? t(`roles.${activeSpace.role}`) : user?.email}
              </span>
            </span>
            <Icon
              name="chevron-down"
              size={16}
              strokeWidth={1.75}
              className={cn("ml-2 hidden text-text-secondary transition-transform sm:block", userOpen && "rotate-180")}
            />
          </button>

          <AnimatePresence>
            {userOpen && (
              <motion.div
                {...menuMotion}
                role="menu"
                className="absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-element bg-surface-0 p-1.5 shadow-[0_12px_28px_rgba(43,43,41,0.14)]"
              >
                <div className="px-3 py-2">
                  <p className="truncate text-sm font-semibold text-text-primary">{displayName}</p>
                  <p className="truncate text-xs text-text-secondary">{user?.email}</p>
                </div>

                <Link
                  href="/admin/profile"
                  role="menuitem"
                  onClick={() => setUserOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-element px-3 py-2.5 text-left text-sm text-text-primary transition-colors hover:bg-brand-50"
                >
                  <Icon name="user-round" size={16} strokeWidth={1.75} />
                  {t("profile")}
                </Link>

                <div className="sm:hidden">
                  <LanguageSwitcher locale={locale} />
                </div>

                {hasMultipleSpaces && (
                  <form action={switchSpaceAction.bind(null, locale)}>
                    <button
                      type="submit"
                      role="menuitem"
                      className="flex w-full items-center gap-2.5 rounded-element px-3 py-2.5 text-left text-sm text-text-primary transition-colors hover:bg-brand-50"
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
