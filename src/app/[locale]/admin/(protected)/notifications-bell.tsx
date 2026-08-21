"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

type NotificationItem = {
  id: string;
  titleKey: string;
  detail: string;
  minutesAgo: number;
  icon: React.ReactNode;
  tone: { text: string };
};

/** Mock notifications — see requisites.md #9. Wire to real events once the underlying modules ship. */
const NOTIFICATIONS: NotificationItem[] = [
  {
    id: "1",
    titleKey: "pqrsCreated",
    detail: "Apto 108",
    minutesAgo: 43,
    icon: <Icon name="message-square-warning" size={16} strokeWidth={1.75} />,
    tone: { text: "text-secondary-700" },
  },
  {
    id: "2",
    titleKey: "invoiceOverdue",
    detail: "Apto 305",
    minutesAgo: 120,
    icon: <Icon name="file-warning" size={16} strokeWidth={1.75} />,
    tone: { text: "text-state-attention-text" },
  },
  {
    id: "3",
    titleKey: "reservationMade",
    detail: "Salón social",
    minutesAgo: 210,
    icon: <Icon name="calendar-check" size={16} strokeWidth={1.75} />,
    tone: { text: "text-brand-700" },
  },
];

export function NotificationsBell() {
  const t = useTranslations("AdminPage");
  const [ open, setOpen ] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const unreadCount = NOTIFICATIONS.length;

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

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("notifications.title")}
        className="relative flex items-center justify-center rounded-element p-2 text-text-secondary transition-colors hover:bg-surface-1 hover:text-text-primary"
      >
        <motion.span
          animate={
            unreadCount > 0 && !open
              ? { rotate: [ 0, -15, 12, -8, 5, 0 ] }
              : { rotate: 0 }
          }
          transition={
            unreadCount > 0 && !open
              ? { duration: 0.6, repeat: Infinity, repeatDelay: 4, ease: "easeInOut" }
              : { duration: 0.15 }
          }
          className="flex items-center justify-center"
        >
          <Icon name="bell" size={18} strokeWidth={1.75} />
        </motion.span>
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary-500 px-1 text-[11px] font-semibold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: [ 0.22, 1, 0.36, 1 ] }}
            role="menu"
            className="absolute left-0 z-30 mt-2 w-80 overflow-hidden rounded-element bg-surface-0 shadow-[0_12px_28px_rgba(43,43,41,0.14)]"
          >
            <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
              <h2 className="font-heading text-sm font-bold text-text-primary">
                {t("notifications.title")}
              </h2>
              {unreadCount > 0 && (
                <span className="rounded-pill bg-secondary-50 px-2 py-0.5 text-[11px] font-medium text-secondary-700">
                  {t("notifications.unread", { count: unreadCount })}
                </span>
              )}
            </div>

            {NOTIFICATIONS.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm font-normal text-text-secondary">
                {t("notifications.empty")}
              </p>
            ) : (
              <ul className="flex max-h-80 flex-col overflow-y-auto py-1.5">
                {NOTIFICATIONS.map((notification) => (
                  <li key={notification.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-surface-1"
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60",
                          notification.tone.text
                        )}
                      >
                        {notification.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-text-primary">
                          {t(`notifications.events.${notification.titleKey}`)}
                        </p>
                        <p className="truncate text-xs font-normal text-text-secondary">
                          {notification.detail}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-normal text-text-secondary">
                        {notification.minutesAgo}m
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
