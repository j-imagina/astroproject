import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";
import { CountUp } from "./count-up";

export type PageStat = {
  value: React.ReactNode;
  label: React.ReactNode;
  /** Icon shown inside the stat's round badge. Ignored when `dot` is set. */
  icon?: React.ReactNode;
  /** Shows a colored status dot + the value inside the badge instead of an icon (e.g. "● 2 Activos"). */
  dot?: "normal" | "attention" | "urgent";
};

const DOT_TONES: Record<NonNullable<PageStat["dot"]>, { bg: string; dot: string; text: string }> = {
  normal: { bg: "bg-state-normal-bg", dot: "bg-state-normal-text", text: "text-state-normal-text" },
  attention: { bg: "bg-state-attention-bg", dot: "bg-state-attention-text", text: "text-state-attention-text" },
  urgent: { bg: "bg-state-urgent-bg", dot: "bg-state-urgent-text", text: "text-state-urgent-text" },
};

/** Small white stat tile shown next to a page title ("2 Guardias", "● 2 Activos"). */
export function StatChip({ stat }: { stat: PageStat }) {
  const tone = stat.dot ? DOT_TONES[ stat.dot ] : null;

  return (
    <div className="dash-card flex min-w-[150px] items-center gap-3.5 rounded-element px-4 py-3 sm:min-w-[190px]">
      <span
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
          tone ? cn(tone.bg, tone.text) : "bg-brand-50 text-brand-700"
        )}
      >
        {tone ? (
          <span className="flex items-center gap-1 text-sm font-semibold">
            <span className={cn("h-2 w-2 rounded-full", tone.dot)} />
            {typeof stat.value === "number" ? <CountUp value={stat.value} /> : stat.value}
          </span>
        ) : (
          stat.icon
        )}
      </span>
      <div className="min-w-0">
        <p className="font-heading text-2xl leading-none font-bold text-text-primary">
          {typeof stat.value === "number" ? <CountUp value={stat.value} /> : stat.value}
        </p>
        <p className="mt-1 truncate text-xs font-medium text-text-secondary">{stat.label}</p>
      </div>
    </div>
  );
}

/** Large gradient pill for a page's main action ("+ Agregar guardia"). */
export function PageActionButton({
  children,
  onClick,
  icon = "plus",
  className,
  type = "button",
  disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  icon?: "plus" | null;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "btn-gradient flex h-14 items-center justify-center gap-2.5 rounded-full px-7 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60",
        className
      )}
    >
      {icon && <Icon name={icon} size={20} strokeWidth={2} />}
      {children}
    </button>
  );
}

/**
 * Shared header for every module page: optional back link, round gradient
 * icon, big title + description, stat tiles and the primary action on the right.
 */
export function PageHeader({
  icon,
  title,
  description,
  backHref,
  backLabel,
  stats,
  action,
  badge,
  tourId,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  backHref?: string;
  backLabel?: React.ReactNode;
  stats?: PageStat[];
  action?: React.ReactNode;
  /** Optional pill next to the title (e.g. a status badge on detail pages). */
  badge?: React.ReactNode;
  /** Anchor for a guided tour step. */
  tourId?: string;
}) {
  return (
    <div data-tour={tourId}>
      {backHref && (
        <Link
          href={backHref}
          className="inline-flex items-center gap-2.5 text-sm font-semibold text-brand-900 transition-colors hover:text-brand-500"
        >
          <Icon name="arrow-left" size={16} strokeWidth={2} />
          {backLabel}
        </Link>
      )}

      <div className={cn("flex flex-wrap items-center justify-between gap-5", backHref && "mt-5")}>
        <div className="flex min-w-0 items-center gap-4">
          <span className="btn-gradient flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full text-white">
            {icon}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-heading text-3xl leading-tight font-bold tracking-tight text-brand-900 sm:text-[34px]">
                {title}
              </h1>
              {badge}
            </div>
            {description && <p className="mt-0.5 text-sm font-normal text-text-secondary">{description}</p>}
          </div>
        </div>

        {(stats?.length || action) && (
          <div className="flex flex-wrap items-center gap-4">
            {stats?.map((stat, index) => <StatChip key={index} stat={stat} />)}
            {action}
          </div>
        )}
      </div>
    </div>
  );
}
