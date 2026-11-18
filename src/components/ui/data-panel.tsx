import { cn } from "@/lib/cn";
import { Icon } from "./icon";
import { SelectField } from "./select-field";
import type { IconName } from "lucide-react/dynamic";

/** Big white container that holds a module's filters, table and pagination. */
export function DataPanel({
  children,
  className,
  tourId,
}: {
  children: React.ReactNode;
  className?: string;
  /** Anchor for a guided tour step. */
  tourId?: string;
}) {
  return (
    <section data-tour={tourId} className={cn("dash-card mt-8 rounded-[28px] p-5 sm:p-6", className)}>
      {children}
    </section>
  );
}

/** Row of filters above a table (search + selects). */
export function DataToolbar({
  children,
  className,
  tourId,
}: {
  children: React.ReactNode;
  className?: string;
  tourId?: string;
}) {
  return <div data-tour={tourId} className={cn("flex flex-wrap items-center gap-3", className)}>{children}</div>;
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={cn("relative w-full sm:w-80", className)}>
      <Icon
        name="search"
        size={18}
        strokeWidth={1.75}
        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-text-secondary"
      />
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-element border border-border bg-surface-0 pr-4 pl-11 text-sm text-text-primary outline-none transition-colors placeholder:text-text-secondary focus:border-brand-500 focus:shadow-focus"
      />
    </div>
  );
}

/** Table filter ("◎ Estado ⌄") — the compact `filter` preset of {@link SelectField}. */
export function FilterSelect<T extends string>({
  icon,
  value,
  onChange,
  options,
  label,
  className,
}: {
  icon: IconName;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  label: string;
  className?: string;
}) {
  return (
    <SelectField
      variant="filter"
      label={label}
      icon={<Icon name={icon} size={17} strokeWidth={1.75} />}
      value={value}
      onChange={(next) => onChange(next as T)}
      options={options}
      className={className}
    />
  );
}

/** Rounded bordered frame + <table>. Use with {@link Th}, `tableRowClass` and `tableCellClass`. */
export function TableShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mt-6 overflow-x-auto rounded-element border border-border/80 bg-surface-0", className)}>
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  );
}

export const tableHeadRowClass = "border-b border-border/80 bg-surface-1";
export const tableRowClass =
  "cursor-pointer border-b border-border/70 bg-surface-0 transition-colors last:border-b-0 hover:bg-brand-50/40";
export const tableCellClass = "px-6 py-5 align-middle";

/** Table header cell. When `onSort` is passed it renders as a sort toggle. */
export function Th({
  children,
  onSort,
  sorted,
  align = "left",
  className,
}: {
  children?: React.ReactNode;
  onSort?: () => void;
  /** Current direction when this column is the active sort. */
  sorted?: "asc" | "desc" | false;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "px-6 py-4 text-sm font-medium whitespace-nowrap text-text-primary/80",
        align === "right" ? "text-right" : "text-left",
        className
      )}
    >
      {onSort ? (
        <button type="button" onClick={onSort} className="group inline-flex items-center gap-1.5 transition-colors hover:text-brand-700">
          {children}
          <Icon
            name={sorted ? (sorted === "asc" ? "arrow-up" : "arrow-down") : "arrow-up-down"}
            size={12}
            strokeWidth={2}
            className={sorted ? "text-brand-700" : "text-text-secondary/40 group-hover:text-text-secondary"}
          />
        </button>
      ) : (
        children
      )}
    </th>
  );
}

/** Status pill with a leading dot ("● Activo"). */
export function StatusPill({
  tone,
  children,
}: {
  tone: "normal" | "attention" | "urgent" | "info" | "secondary" | "neutral";
  children: React.ReactNode;
}) {
  const tones = {
    normal: "bg-state-normal-bg text-state-normal-text",
    attention: "bg-state-attention-bg text-state-attention-text",
    urgent: "bg-state-urgent-bg text-state-urgent-text",
    info: "bg-brand-50 text-brand-700",
    secondary: "bg-secondary-50 text-secondary-700",
    neutral: "bg-surface-2 text-text-secondary",
  } as const;

  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap", tones[ tone ])}>
      <span className="h-2 w-2 rounded-full bg-current" />
      {children}
    </span>
  );
}

/** Outlined row action ("⏻ Desactivar"). `danger` is the soft plum/pink variant from the design. */
export function RowActionButton({
  icon,
  children,
  onClick,
  tone = "brand",
  disabled,
}: {
  icon?: IconName;
  children: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  tone?: "brand" | "danger";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-2 rounded-element border px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
        tone === "danger"
          ? "border-secondary-500/25 bg-secondary-50 text-secondary-700 hover:border-secondary-500/50 hover:bg-secondary-50/70"
          : "border-brand-200 bg-brand-50 text-brand-700 hover:border-brand-500/50"
      )}
    >
      {icon && <Icon name={icon} size={17} strokeWidth={2} />}
      {children}
    </button>
  );
}

/** Vertical "⋮" button at the end of a table row. */
export function RowMenuButton({ label, onClick }: { label: string; onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors hover:bg-brand-50"
    >
      <Icon name="ellipsis-vertical" size={18} strokeWidth={2} />
    </button>
  );
}

const AVATAR_TONES = [
  "from-brand-200 to-brand-500 text-white",
  "from-secondary-50 to-secondary-500 text-white",
  "from-[#cfe6df] to-[#4f9a83] text-white",
  "from-[#f3e2c7] to-[#c08a45] text-white",
];

/** Round avatar with the person's initials — tint is stable per name. */
export function Avatar({ name, size = 64, className }: { name: string; size?: number; className?: string }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[ 0 ]?.toUpperCase())
      .join("") || "?";
  const hash = Array.from(name).reduce((acc, char) => acc + char.charCodeAt(0), 0);

  return (
    <span
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-heading font-bold ring-4 ring-surface-0",
        AVATAR_TONES[ hash % AVATAR_TONES.length ],
        className
      )}
    >
      {initials}
    </span>
  );
}

/** "Mostrando 2 de 2 guardias" + square page buttons. Always rendered so the footer matches the design, even with one page. */
export function TablePagination({
  summary,
  page,
  pageCount,
  onPageChange,
  previousLabel,
  nextLabel,
}: {
  summary: React.ReactNode;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  previousLabel: string;
  nextLabel: string;
}) {
  const navButton =
    "flex h-10 w-10 items-center justify-center rounded-element border border-border bg-surface-0 text-text-primary transition-colors duration-150 hover:border-brand-500/50 hover:text-brand-700 disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm font-normal text-text-secondary">{summary}</p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page === 1}
          aria-label={previousLabel}
          className={navButton}
        >
          <Icon name="chevron-left" size={16} strokeWidth={2} />
        </button>
        {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            onClick={() => onPageChange(pageNumber)}
            aria-current={pageNumber === page ? "page" : undefined}
            className={cn(
              "flex h-10 min-w-10 items-center justify-center rounded-element px-2 text-sm font-semibold transition-colors duration-150",
              pageNumber === page
                ? "btn-gradient text-white"
                : "border border-border bg-surface-0 text-text-secondary hover:text-brand-700"
            )}
          >
            {pageNumber}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onPageChange(Math.min(pageCount, page + 1))}
          disabled={page === pageCount}
          aria-label={nextLabel}
          className={navButton}
        >
          <Icon name="chevron-right" size={16} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
