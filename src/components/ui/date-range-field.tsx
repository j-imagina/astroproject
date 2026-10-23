"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useLocale, useFormatter } from "next-intl";
import { Icon } from "./icon";
import { cn } from "@/lib/cn";

export interface DateRangeValue {
  /** ISO date string, "YYYY-MM-DD". */
  start: string | undefined;
  /** ISO date string, "YYYY-MM-DD". */
  end: string | undefined;
}

export interface DateRangeFieldProps {
  label: string;
  icon?: React.ReactNode;
  error?: string;
  placeholder?: string;
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  onBlur?: () => void;
  name?: string;
}

function parseDateOnly(value?: string): Date | undefined {
  if (!value) return undefined;
  const [ year, month, day ] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Picks a start and an end date on one calendar: the first click sets the
 * start, the second sets the end (a click before the start restarts the
 * range). Like DateField it's a custom popover rather than a native picker,
 * so the panel follows the theme in every browser.
 */
export function DateRangeField({ label, icon, error, placeholder, value, onChange, onBlur, name }: DateRangeFieldProps) {
  const id = useId();
  const locale = useLocale();
  const format = useFormatter();
  const [ open, setOpen ] = useState(false);
  const [ openUpward, setOpenUpward ] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const startDate = parseDateOnly(value.start);
  const endDate = parseDateOnly(value.end);
  const today = useMemo(() => startOfDay(new Date()), []);

  const [ viewDate, setViewDate ] = useState(() => startDate ?? today);

  // Same upward flip as DateField: a field near the bottom of a short modal
  // would otherwise open its panel off screen.
  const toggleOpen = () => {
    setOpen((wasOpen) => {
      const next = !wasOpen;
      if (next) {
        setViewDate(startDate ?? today);
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const PANEL_HEIGHT_ESTIMATE = 360;
          const spaceBelow = window.innerHeight - rect.bottom;
          setOpenUpward(spaceBelow < PANEL_HEIGHT_ESTIMATE && rect.top > spaceBelow);
        }
      }
      return next;
    });
  };

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        onBlur?.();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [ open, onBlur ]);

  const weekStartsOn = locale === "es" ? 1 : 0; // Monday for es, Sunday for en

  const weekdayLabels = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: "short" });
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(2024, 0, 7 + i + weekStartsOn); // a known Sunday-anchored week
      return formatter.format(day).slice(0, 2).replace(/^./, (c) => c.toUpperCase());
    });
  }, [ locale, weekStartsOn ]);

  const monthLabel = useMemo(() => {
    const formatted = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(viewDate);
    return formatted.replace(/^./, (c) => c.toUpperCase());
  }, [ locale, viewDate ]);

  const gridDays = useMemo(() => {
    const firstOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const offset = (firstOfMonth.getDay() - weekStartsOn + 7) % 7;
    const gridStart = new Date(firstOfMonth);
    gridStart.setDate(gridStart.getDate() - offset);

    return Array.from({ length: 42 }, (_, i) => {
      const date = new Date(gridStart);
      date.setDate(date.getDate() + i);
      return date;
    });
  }, [ viewDate, weekStartsOn ]);

  const goToMonth = (delta: number) => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const handleSelect = (date: Date) => {
    const iso = toIsoDate(date);

    // Start a new range when none is set, when one is already complete, or
    // when the click lands before the start. Otherwise it closes the range.
    if (!startDate || endDate || date < startDate) {
      onChange({ start: iso, end: undefined });
      return;
    }

    onChange({ start: value.start, end: iso });
    setOpen(false);
    onBlur?.();
  };

  const formatShort = (date: Date) => format.dateTime(date, { dateStyle: "medium" });
  const triggerText = startDate
    ? [ formatShort(startDate), endDate ? formatShort(endDate) : null ].filter(Boolean).join(" – ")
    : placeholder;

  return (
    <div className="flex flex-col gap-1.5" ref={containerRef}>
      <label id={`${id}-label`} className="text-sm font-medium text-text-primary">
        {label}
      </label>
      <div className="relative">
        <button
          type="button"
          id={id}
          name={name}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-labelledby={`${id}-label`}
          onClick={toggleOpen}
          className={cn(
            "flex min-h-13 w-full items-center rounded-element border bg-surface-0 py-3 text-sm outline-none transition-colors",
            icon ? "pl-11" : "pl-4",
            "pr-11",
            startDate ? "text-text-primary" : "text-text-secondary",
            error
              ? "border-text-danger focus:border-text-danger"
              : "border-border focus:border-brand-500 focus:shadow-focus"
          )}
        >
          {icon && (
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-secondary-500">
              {icon}
            </span>
          )}
          <span className="truncate text-left">{triggerText}</span>
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15, ease: [ 0.22, 1, 0.36, 1 ] }}
              role="dialog"
              aria-labelledby={`${id}-label`}
              className={cn(
                "absolute z-20 left-1/2 w-76 -translate-x-1/2 rounded-element border border-border bg-surface-0 p-3 shadow-elevated",
                openUpward ? "bottom-full mb-2" : "top-full mt-2"
              )}
            >
              <div className="flex items-center justify-between px-1 pb-2">
                <button
                  type="button"
                  onClick={() => goToMonth(-1)}
                  aria-label="Previous month"
                  className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary transition-colors hover:bg-surface-1 hover:text-text-primary"
                >
                  <Icon name="chevron-left" size={16} strokeWidth={1.75} />
                </button>
                <span className="text-sm font-semibold text-text-primary">{monthLabel}</span>
                <button
                  type="button"
                  onClick={() => goToMonth(1)}
                  aria-label="Next month"
                  className="flex h-8 w-8 items-center justify-center rounded-element text-text-secondary transition-colors hover:bg-surface-1 hover:text-text-primary"
                >
                  <Icon name="chevron-right" size={16} strokeWidth={1.75} />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {weekdayLabels.map((day, i) => (
                  <span
                    key={`${day}-${i}`}
                    className="flex h-8 items-center justify-center text-[11px] font-semibold text-text-secondary"
                  >
                    {day}
                  </span>
                ))}
                {gridDays.map((date) => {
                  const inCurrentMonth = date.getMonth() === viewDate.getMonth();
                  const isStart = startDate !== undefined && isSameDay(date, startDate);
                  const isEnd = endDate !== undefined && isSameDay(date, endDate);
                  const isInRange = startDate !== undefined && endDate !== undefined && date > startDate && date < endDate;
                  const isToday = isSameDay(date, today);

                  return (
                    <button
                      key={date.toISOString()}
                      type="button"
                      onClick={() => handleSelect(date)}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-element text-sm transition-colors",
                        !inCurrentMonth && "text-text-secondary/50",
                        inCurrentMonth && !isStart && !isEnd && !isInRange && "text-text-primary",
                        isInRange && "bg-brand-50 text-brand-900",
                        !isStart && !isEnd && "hover:bg-surface-1",
                        (isStart || isEnd) && "bg-brand-700 font-semibold text-white",
                        !isStart && !isEnd && isToday && "ring-1 ring-inset ring-brand-500/50"
                      )}
                    >
                      {date.getDate()}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {error && <p className="text-xs font-medium text-text-danger">{error}</p>}
    </div>
  );
}
