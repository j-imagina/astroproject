"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Icon } from "./icon";
import { cn } from "@/lib/cn";

export interface FloorGridFieldProps {
  label: string;
  icon?: React.ReactNode;
  error?: string;
  placeholder?: string;
  /** Total selectable floors, rendered as a numeric grid (1..maxFloor). */
  maxFloor: number;
  value: string | undefined;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
}

/**
 * A calendar-style grid of floor numbers instead of a scrolling list —
 * scans faster than a listbox once a tower has more than a handful of floors.
 */
export function FloorGridField({
  label,
  icon,
  error,
  placeholder,
  maxFloor,
  value,
  onChange,
  onBlur,
  name,
}: FloorGridFieldProps) {
  const id = useId();
  const [ open, setOpen ] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  const floors = Array.from({ length: maxFloor }, (_, index) => index + 1);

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
          role="combobox"
          aria-haspopup="grid"
          aria-expanded={open}
          aria-controls={`${id}-grid`}
          aria-labelledby={`${id}-label`}
          aria-invalid={!!error}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex w-full items-center rounded-element border bg-surface-0 py-3 text-sm outline-none transition-colors",
            icon ? "pl-11" : "pl-4",
            "pr-11",
            value ? "text-text-primary" : "text-text-secondary",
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
          <span className="truncate text-left">{value ? value : placeholder}</span>
          <motion.span
            animate={{ rotate: open ? 180 : 0 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-text-secondary"
          >
            <Icon name="chevron-down" size={18} strokeWidth={1.75} />
          </motion.span>
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15, ease: [ 0.22, 1, 0.36, 1 ] }}
              id={`${id}-grid`}
              role="grid"
              aria-labelledby={`${id}-label`}
              className="absolute z-20 mt-2 max-h-64 w-full overflow-auto rounded-element border border-border bg-surface-1 p-3 shadow-[0_12px_32px_rgba(80,147,172,0.16),0_4px_10px_rgba(80,147,172,0.08)]"
            >
              <div className="grid grid-cols-5 gap-2">
                {floors.map((floor) => {
                  const floorValue = String(floor);
                  const isSelected = floorValue === value;
                  return (
                    <motion.button
                      key={floor}
                      type="button"
                      role="gridcell"
                      aria-selected={isSelected}
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => {
                        onChange(floorValue);
                        setOpen(false);
                        onBlur?.();
                      }}
                      className={cn(
                        "flex aspect-square items-center justify-center rounded-full text-sm font-semibold transition-colors",
                        isSelected
                          ? "bg-brand-500 text-white"
                          : "bg-surface-0 text-text-primary hover:bg-brand-50 hover:text-brand-700"
                      )}
                    >
                      {floor}
                    </motion.button>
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
