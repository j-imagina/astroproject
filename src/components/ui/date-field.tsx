"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useLocale, useFormatter } from "next-intl";
import { Icon } from "./icon";
import { cn } from "@/lib/cn";

export interface DateFieldProps {
  label: string;
  icon?: React.ReactNode;
  error?: string;
  placeholder?: string;
  /** ISO date string, "YYYY-MM-DD". */
  value: string | undefined;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
  min?: string;
  max?: string;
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
 * A fully custom calendar popover, not a native <input type="date"> — the
 * native picker renders with OS chrome (and a different one per browser)
 * that ignores almost all CSS, so a themed picker needs its own HTML panel.
 * Mirrors the SelectField pattern (trigger button + positioned panel).
 */
export function DateField({ label, icon, error, placeholder, value, onChange, onBlur, name, min, max }: DateFieldProps) {
  const id = useId();
  const locale = useLocale();
  const format = useFormatter();
  const [ open, setOpen ] = useState(false);
  const [ openUpward, setOpenUpward ] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseDateOnly(value);
  const minDate = parseDateOnly(min);
  const maxDate = parseDateOnly(max);
  const today = useMemo(() => startOfDay(new Date()), []);

  const [ viewDate, setViewDate ] = useState(() => selectedDate ?? today);

  // Popovers position off their own trigger, so a field near the bottom of a
  // short viewport (e.g. the last field in a modal) opens downward straight
  // off the screen with no way to scroll to the rest of it. Flip upward
  // instead whenever there's more room above the trigger than below it.
  const toggleOpen = () => {
    setOpen((wasOpen) => {
      const next = !wasOpen;
      if (next) {
        setViewDate(selectedDate ?? today);
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const PANEL_HEIGHT_ESTIMATE = 340;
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
    onChange(toIsoDate(date));
    setOpen(false);
    onBlur?.();
  };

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
            selectedDate ? "text-text-primary" : "text-text-secondary",
            error
              ? "border-text-danger focus:border-text-danger"
              : "border-border focus:border-brand-500"
          )}
        >
          {icon && (
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-secondary-500">
              {icon}
            </span>
          )}
          <span className="truncate text-left">
            {selectedDate ? format.dateTime(selectedDate, { dateStyle: "medium" }) : placeholder}
          </span>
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
                "absolute z-20 left-1/2 w-76 -translate-x-1/2 rounded-element border border-border bg-surface-0 p-3 shadow-[0_12px_32px_rgba(80,147,172,0.16),0_4px_10px_rgba(80,147,172,0.08)]",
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
                  const isSelected = selectedDate && isSameDay(date, selectedDate);
                  const isToday = isSameDay(date, today);
                  const disabled = (minDate && date < minDate) || (maxDate && date > maxDate);

                  return (
                    <button
                      key={date.toISOString()}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleSelect(date)}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-element text-sm transition-colors",
                        !inCurrentMonth && "text-text-secondary/50",
                        inCurrentMonth && !isSelected && "text-text-primary",
                        !isSelected && !disabled && "hover:bg-surface-1",
                        isSelected && "bg-brand-500 font-semibold text-white",
                        !isSelected && isToday && "ring-1 ring-inset ring-brand-500/50",
                        disabled && "cursor-not-allowed opacity-30 hover:bg-transparent"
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
