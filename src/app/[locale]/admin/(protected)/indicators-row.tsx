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

const STATE_TONES: Record<IndicatorState, { bg: string; text: string; solid: string }> = {
  normal: { bg: "bg-state-normal-bg", text: "text-state-normal-text", solid: "bg-state-normal-text" },
  attention: { bg: "bg-state-attention-bg", text: "text-state-attention-text", solid: "bg-state-attention-text" },
  urgent: { bg: "bg-state-urgent-bg", text: "text-state-urgent-text", solid: "bg-state-urgent-text" },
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
        <h2 className="font-heading text-lg font-bold text-text-primary">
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
              className="dash-card relative flex flex-col gap-4 rounded-card p-5 transition-shadow duration-200 hover:shadow-elevated"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
                  {indicator.label}
                </span>
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-element text-white shadow-button",
                    tone ? tone.solid : "bg-brand-500"
                  )}
                >
                  {indicator.icon}
                </span>
              </div>
              <p className="font-heading text-4xl font-bold tracking-tight text-text-primary">{indicator.value}</p>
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
