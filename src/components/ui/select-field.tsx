"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Icon } from "./icon";
import { cn } from "@/lib/cn";

export interface SelectFieldOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  label: string;
  icon?: React.ReactNode;
  error?: string;
  placeholder?: string;
  options: SelectFieldOption[];
  value: string | undefined;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
}

/**
 * A fully custom listbox (button + styled panel), not a native <select>/<option> —
 * native option elements render with the OS's own popup chrome and ignore most
 * CSS, so a themed dropdown needs its own HTML panel instead.
 */
export function SelectField({
  label,
  icon,
  error,
  placeholder,
  options,
  value,
  onChange,
  onBlur,
  name,
}: SelectFieldProps) {
  const id = useId();
  const [ open, setOpen ] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((option) => option.value === value);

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
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-labelledby={`${id}-label`}
          aria-invalid={!!error}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex w-full items-center rounded-element border bg-surface-0 py-3 text-sm outline-none transition-colors",
            icon ? "pl-11" : "pl-4",
            "pr-11",
            selected ? "text-text-primary" : "text-text-secondary",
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
          <span className="truncate text-left">{selected ? selected.label : placeholder}</span>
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
            <motion.ul
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15, ease: [ 0.22, 1, 0.36, 1 ] }}
              id={`${id}-listbox`}
              role="listbox"
              aria-labelledby={`${id}-label`}
              className="absolute z-20 mt-2 max-h-64 w-full overflow-auto rounded-element border border-border bg-surface-0 p-1.5 shadow-[0_12px_32px_rgba(80,147,172,0.16),0_4px_10px_rgba(80,147,172,0.08)]"
            >
              {placeholder && (
                <li role="presentation">
                  <span className="block px-3 py-2.5 text-sm text-text-secondary">
                    {placeholder}
                  </span>
                </li>
              )}
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <li key={option.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(option.value);
                        setOpen(false);
                        onBlur?.();
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-element px-3 py-2.5 text-left text-sm transition-colors",
                        isSelected
                          ? "bg-brand-50 text-brand-700 font-medium"
                          : "text-text-primary hover:bg-surface-1"
                      )}
                    >
                      <span className="truncate">{option.label}</span>
                      {isSelected && (
                        <Icon name="check" size={16} strokeWidth={2} className="shrink-0 text-brand-500" />
                      )}
                    </button>
                  </li>
                );
              })}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
      {error && <p className="text-xs font-medium text-text-danger">{error}</p>}
    </div>
  );
}
