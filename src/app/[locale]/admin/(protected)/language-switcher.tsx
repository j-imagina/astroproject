"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Icon } from "@/components/ui/icon";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  es: "Español",
};

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const [ open, setOpen ] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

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

  const handleSelect = (nextLocale: Locale) => {
    setOpen(false);
    if (nextLocale === locale) return;
    router.replace(pathname, { locale: nextLocale });
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Change language"
        className="flex h-11 items-center gap-2 rounded-full border border-border/80 bg-surface-0 px-3.5 text-sm font-semibold text-brand-900 transition-colors hover:border-brand-200 hover:bg-brand-50"
      >
        <Icon name="globe" size={18} strokeWidth={1.75} className="text-brand-700" />
        <span className="hidden sm:inline">{locale.toUpperCase()}</span>
        <Icon
          name="chevron-down"
          size={14}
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
            className="absolute right-0 z-30 mt-2 w-40 overflow-hidden rounded-element bg-surface-0 p-1.5 shadow-[0_12px_28px_rgba(43,43,41,0.14)]"
          >
            {routing.locales.map((option) => {
              const isSelected = option === locale;
              return (
                <button
                  key={option}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => handleSelect(option)}
                  className={`flex w-full items-center justify-between gap-2 rounded-element px-3 py-2.5 text-left text-sm transition-colors ${
                    isSelected
                      ? "bg-brand-50 font-medium text-brand-700"
                      : "text-text-primary hover:bg-surface-1"
                  }`}
                >
                  {LOCALE_LABELS[ option ]}
                  {isSelected && <Icon name="check" size={16} strokeWidth={2} className="text-brand-500" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
