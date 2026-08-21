"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

export type IndicatorState = "normal" | "attention" | "urgent";

export type Indicator = {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  context?: string;
  state?: IndicatorState;
  stateLabel?: string;
};

const STATE_TONES: Record<IndicatorState, { bg: string; text: string }> = {
  normal: { bg: "bg-state-normal-bg", text: "text-state-normal-text" },
  attention: { bg: "bg-state-attention-bg", text: "text-state-attention-text" },
  urgent: { bg: "bg-state-urgent-bg", text: "text-state-urgent-text" },
};

/**
 * Compact indicator strip (requisites.md #1/#7) — not individual oversized
 * cards. Each indicator carries a value, a short context line ("+4 este mes",
 * "96% ocupadas"), and an optional state pill instead of just a bare number.
 */
export function IndicatorsRow({ indicators }: { indicators: Indicator[] }) {
  const t = useTranslations("AdminPage");

  return (
    <div>
      <div className="flex items-center gap-2.5">
        <span className="h-5 w-1 rounded-full bg-brand-500" aria-hidden />
        <h2 className="font-heading text-base font-bold text-text-primary">
          {t("indicators.title")}
        </h2>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {indicators.map((indicator, index) => {
          const tone = indicator.state ? STATE_TONES[ indicator.state ] : null;

          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.35, delay: 0.04 * index, ease: [ 0.22, 1, 0.36, 1 ] }}
              className="relative flex flex-col gap-3 rounded-element bg-surface-0 p-4 ring-1 ring-border/60 shadow-[0_8px_20px_rgba(10,34,41,0.06)] transition-shadow duration-200 hover:shadow-[0_14px_30px_rgba(10,34,41,0.1)]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium tracking-wide text-text-secondary uppercase">
                  {indicator.label}
                </span>
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-border/60",
                    tone ? tone.text : "text-brand-700"
                  )}
                >
                  {indicator.icon}
                </span>
              </div>
              <p className="font-heading text-2xl font-bold text-text-primary">{indicator.value}</p>
              {(indicator.context || tone) && (
                <div className="flex items-center gap-1.5">
                  {tone && indicator.stateLabel && (
                    <span
                      className={cn(
                        "rounded-pill px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase",
                        tone.bg,
                        tone.text
                      )}
                    >
                      {indicator.stateLabel}
                    </span>
                  )}
                  {indicator.context && (
                    <span className="text-xs font-normal text-text-secondary">
                      {indicator.context}
                    </span>
                  )}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
