"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/cn";

type QuickAction = {
  key: string;
  icon: React.ReactNode;
};

type ActionStyle = "solid" | "outline-brand" | "outline-secondary";

const ACTIONS: (QuickAction & { style: ActionStyle })[] = [
  { key: "registerPayment", icon: <Icon name="credit-card" size={18} strokeWidth={1.75} />, style: "solid" },
  { key: "createAnnouncement", icon: <Icon name="megaphone" size={18} strokeWidth={1.75} />, style: "outline-secondary" },
  { key: "registerResident", icon: <Icon name="user-plus" size={18} strokeWidth={1.75} />, style: "outline-brand" },
  { key: "createPqrs", icon: <Icon name="message-square-warning" size={18} strokeWidth={1.75} />, style: "outline-secondary" },
  { key: "scheduleMaintenance", icon: <Icon name="wrench" size={18} strokeWidth={1.75} />, style: "outline-brand" },
  { key: "createReservation", icon: <Icon name="calendar-plus" size={18} strokeWidth={1.75} />, style: "outline-secondary" },
];

const ACTION_STYLE_CLASSES: Record<ActionStyle, string> = {
  solid: "bg-brand-500 text-white shadow-[0_6px_16px_rgba(80,147,172,0.28)] hover:bg-brand-700 hover:shadow-[0_10px_22px_rgba(80,147,172,0.34)]",
  "outline-brand": "border border-brand-200 bg-surface-0 text-brand-700 hover:bg-brand-50 hover:border-brand-500",
  "outline-secondary": "border border-secondary-500/30 bg-surface-0 text-secondary-700 hover:bg-secondary-50 hover:border-secondary-500",
};

export function QuickActions() {
  const t = useTranslations("AdminPage");
  const [ activeAction, setActiveAction ] = useState<QuickAction | null>(null);

  return (
    <div className="rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
      <div className="flex items-center gap-2.5">
        <span className="h-5 w-1 rounded-full bg-brand-500" aria-hidden />
        <h2 className="font-heading text-base font-bold text-text-primary">
          {t("quickActions.title")}
        </h2>
      </div>

      <div className="mt-4 flex flex-wrap gap-2.5">
        {ACTIONS.map((action) => (
          <motion.button
            key={action.key}
            type="button"
            onClick={() => setActiveAction(action)}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className={cn(
              "flex items-center gap-2 rounded-pill px-4 py-2.5 text-sm font-medium transition-colors",
              ACTION_STYLE_CLASSES[ action.style ]
            )}
          >
            {action.icon}
            {t(`quickActions.${action.key}`)}
          </motion.button>
        ))}
      </div>

      <Modal
        open={activeAction !== null}
        onClose={() => setActiveAction(null)}
        title={activeAction ? t(`quickActions.${activeAction.key}`) : ""}
        icon={<Icon name="sparkles" size={20} strokeWidth={1.75} />}
      >
        <p className="text-sm font-normal text-text-secondary">{t("comingSoon")}</p>
      </Modal>
    </div>
  );
}
