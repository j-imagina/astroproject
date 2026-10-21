import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** `brand` for "nothing exists yet", `neutral` for "nothing matches the current search". */
  tone?: "brand" | "neutral";
  /** `card` adds the elevated card shadow; `element` keeps a flat list-panel surface. */
  surface?: "card" | "element";
  /** `inline` is the compact tab-body variant: no surface, plain icon, message only. */
  variant?: "panel" | "inline";
  children?: React.ReactNode;
}

/** Shared placeholder for empty lists, empty search results, and empty detail-page tabs. */
export function EmptyState({
  icon,
  title,
  description,
  tone = "brand",
  surface = "card",
  variant = "panel",
  children,
}: EmptyStateProps) {
  if (variant === "inline") {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
        {icon}
        <p className="text-sm font-medium text-text-secondary">{title}</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "mt-6 flex flex-col items-center gap-3 bg-surface-0 px-6 py-10 text-center ring-1 ring-border/60",
        surface === "card" ? "rounded-card shadow-card" : "rounded-element"
      )}
    >
      <span
        className={cn(
          "flex h-14 w-14 items-center justify-center rounded-full",
          tone === "brand" ? "bg-brand-50 text-brand-700" : "bg-surface-1 text-text-secondary"
        )}
      >
        {icon}
      </span>
      <p className="font-heading text-base font-bold text-text-primary">{title}</p>
      {description && <p className="max-w-sm text-sm font-normal text-text-secondary">{description}</p>}
      {children}
    </div>
  );
}
