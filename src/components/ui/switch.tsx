"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/cn";

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative flex h-6 w-11 shrink-0 items-center rounded-pill transition-colors duration-200",
        checked ? "bg-brand-500" : "bg-surface-2",
        disabled && "cursor-not-allowed opacity-60"
      )}
    >
      <motion.span
        className="h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(10,34,41,0.3)]"
        animate={{ x: checked ? 22 : 2 }}
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
      />
    </button>
  );
}
