"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

type PendingTask = {
  id: string;
  labelKey: string;
  count: number;
  icon: React.ReactNode;
  tone: { text: string };
};

/** Mock pending-task data — see requisites.md #10. Wire to real counts once each module ships. */
const TASKS: PendingTask[] = [
  {
    id: "pqrs",
    labelKey: "unansweredPqrs",
    count: 3,
    icon: <Icon name="message-square-warning" size={16} strokeWidth={1.75} />,
    tone: { text: "text-state-urgent-text" },
  },
  {
    id: "invoices",
    labelKey: "overdueInvoices",
    count: 2,
    icon: <Icon name="file-warning" size={16} strokeWidth={1.75} />,
    tone: { text: "text-state-attention-text" },
  },
  {
    id: "reservations",
    labelKey: "pendingReservations",
    count: 1,
    icon: <Icon name="calendar-clock" size={16} strokeWidth={1.75} />,
    tone: { text: "text-secondary-700" },
  },
  {
    id: "maintenance",
    labelKey: "openMaintenance",
    count: 4,
    icon: <Icon name="wrench" size={16} strokeWidth={1.75} />,
    tone: { text: "text-brand-700" },
  },
];

export function PendingTasks() {
  const t = useTranslations("AdminPage");

  return (
    <div className="flex h-full flex-col rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
      <div className="flex items-center gap-2.5">
        <span className="h-5 w-1 rounded-full bg-secondary-500" aria-hidden />
        <h2 className="font-heading text-base font-bold text-text-primary">
          {t("pendingTasks.title")}
        </h2>
      </div>

      <ul className="mt-3 flex flex-col gap-1">
        {TASKS.map((task, index) => (
          <motion.li
            key={task.id}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: 0.05 * index, ease: [ 0.22, 1, 0.36, 1 ] }}
          >
            <button
              type="button"
              className="group flex w-full items-center gap-3 rounded-element px-2 py-2 text-left transition-colors duration-150 hover:bg-surface-1"
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60 transition-transform duration-150 group-hover:scale-105",
                  task.tone.text
                )}
              >
                {task.icon}
              </span>
              <span className="flex-1 text-sm font-normal text-text-primary">
                {t(`pendingTasks.${task.labelKey}`, { count: task.count })}
              </span>
            </button>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
