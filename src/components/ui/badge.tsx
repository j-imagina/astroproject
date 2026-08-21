import { cn } from "@/lib/cn";

export interface BadgeProps {
  icon?: React.ReactNode;
  children: React.ReactNode;
  tone?: "normal" | "attention" | "urgent" | "info" | "teal" | "secondary" | "neutral";
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<BadgeProps["tone"]>, string> = {
  normal: "bg-state-normal-bg text-state-normal-text",
  attention: "bg-state-attention-bg text-state-attention-text",
  urgent: "bg-state-urgent-bg text-state-urgent-text",
  info: "bg-bg-info text-text-info",
  teal: "bg-bg-teal text-text-teal",
  secondary: "bg-secondary-50 text-secondary-700",
  neutral: "bg-surface-1 text-text-secondary",
};

/** Small status pill — HabitApp's shared badge primitive for states, counts, and tags. */
export function Badge({ icon, children, tone = "neutral", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-[11px] font-medium transition-colors duration-150",
        TONE_CLASSES[ tone ],
        className
      )}
    >
      {icon}
      {children}
    </span>
  );
}
