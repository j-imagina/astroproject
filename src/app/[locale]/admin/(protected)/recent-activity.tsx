"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

type ActivityEvent = {
  id: string;
  eventKey: string;
  detail: string;
  minutesAgo: number;
  icon: React.ReactNode;
  tone: { text: string };
};

/** Mock timeline data — see requisites.md #9. Wire to real events once billing/PQRS/reservations ship. */
const EVENTS: ActivityEvent[] = [
  {
    id: "1",
    eventKey: "paymentRegistered",
    detail: "Apto 402",
    minutesAgo: 8,
    icon: <Icon name="credit-card" size={16} strokeWidth={1.75} />,
    tone: { text: "text-brand-700" },
  },
  {
    id: "2",
    eventKey: "reservationMade",
    detail: "Salón social",
    minutesAgo: 21,
    icon: <Icon name="calendar-check" size={16} strokeWidth={1.75} />,
    tone: { text: "text-brand-700" },
  },
  {
    id: "3",
    eventKey: "pqrsCreated",
    detail: "Apto 108",
    minutesAgo: 43,
    icon: <Icon name="message-square-warning" size={16} strokeWidth={1.75} />,
    tone: { text: "text-secondary-700" },
  },
];

export function RecentActivity() {
  const t = useTranslations("AdminPage");
  const [ expandedId, setExpandedId ] = useState<string | null>(null);

  return (
    <div className="flex flex-col rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="h-5 w-1 rounded-full bg-brand-500" aria-hidden />
          <h2 className="font-heading text-base font-bold text-text-primary">
            {t("recentActivity.title")}
          </h2>
        </div>
        <button
          type="button"
          className="rounded-pill border border-brand-200 px-2.5 py-1 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-50 hover:border-brand-500"
        >
          {t("recentActivity.viewAll")}
        </button>
      </div>

      <ul className="mt-2 flex flex-col gap-0.5">
        {EVENTS.map((event) => {
          const isExpanded = expandedId === event.id;
          return (
            <li key={event.id}>
              <button
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : event.id)}
                aria-expanded={isExpanded}
                className="group flex w-full items-center gap-3 rounded-element px-2 py-3 text-left transition-colors duration-150 hover:bg-surface-1"
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 transition-transform duration-150 group-hover:scale-105",
                    event.tone.text
                  )}
                >
                  {event.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text-primary">
                    {t(`recentActivity.events.${event.eventKey}`)}
                  </p>
                  <p className="truncate text-xs font-normal text-text-secondary">{event.detail}</p>
                </div>
                <span className="shrink-0 text-xs font-normal text-text-secondary">
                  {event.minutesAgo}m
                </span>
                <motion.span
                  animate={{ rotate: isExpanded ? 90 : 0 }}
                  transition={{ duration: 0.15 }}
                  className="shrink-0 text-text-secondary"
                >
                  <Icon name="chevron-right" size={14} strokeWidth={2} />
                </motion.span>
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: [ 0.22, 1, 0.36, 1 ] }}
                    className="overflow-hidden"
                  >
                    <p className="pb-3 pl-14 text-xs font-normal text-text-secondary">
                      {t(`recentActivity.events.${event.eventKey}`)} — {event.detail}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
