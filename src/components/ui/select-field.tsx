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
  /** `field` = form field with a visible label; `filter` = compact table filter, label only for screen readers. */
  variant?: "field" | "filter";
  className?: string;
}

/**
 * A fully custom listbox (button + styled panel), not a native <select>/<option> —
 * native option elements render with the OS's own popup chrome and ignore most
 * CSS, so a themed dropdown needs its own HTML panel instead.
 * Keyboard: ↑/↓ move, Home/End jump, Enter/Space pick, Esc/Tab close.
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
  variant = "field",
  className,
}: SelectFieldProps) {
  const id = useId();
  const [ open, setOpen ] = useState(false);
  const [ activeIndex, setActiveIndex ] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isFilter = variant === "filter";

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = options[ selectedIndex ];

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        onBlur?.();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [ open, onBlur ]);

  const openList = () => {
    setActiveIndex(Math.max(0, selectedIndex));
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    onBlur?.();
  };

  const pick = (index: number) => {
    const option = options[ index ];
    if (option) onChange(option.value);
    close();
    buttonRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!open) {
      if ([ "ArrowDown", "ArrowUp", "Enter", " " ].includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex((index) => Math.min(options.length - 1, index + 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex((index) => Math.max(0, index - 1));
        break;
      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        event.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        pick(activeIndex);
        break;
      case "Escape":
        event.preventDefault();
        close();
        break;
      case "Tab":
        close();
        break;
    }
  };

  return (
    <div className={cn("flex flex-col gap-1.5", isFilter && "w-full sm:w-48", className)} ref={containerRef}>
      <label id={`${id}-label`} className={isFilter ? "sr-only" : "text-sm font-medium text-text-primary"}>
        {label}
      </label>
      <div className="relative">
        <button
          ref={buttonRef}
          type="button"
          id={id}
          name={name}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
          aria-labelledby={`${id}-label`}
          aria-invalid={!!error}
          onClick={() => (open ? close() : openList())}
          onKeyDown={handleKeyDown}
          className={cn(
            "flex w-full items-center rounded-element border bg-surface-0 text-sm outline-none transition-colors",
            isFilter ? "h-11" : "py-3",
            icon ? "pl-11" : "pl-4",
            "pr-11",
            selected ? "text-text-primary" : "text-text-secondary",
            error
              ? "border-text-danger focus:border-text-danger"
              : open
                ? "border-brand-500 shadow-focus"
                : "border-border hover:border-brand-200 focus:border-brand-500 focus:shadow-focus"
          )}
        >
          {icon && (
            <span
              className={cn(
                "pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2",
                isFilter ? "text-brand-700" : "text-secondary-500"
              )}
            >
              {icon}
            </span>
          )}
          <span className="truncate text-left">{selected ? selected.label : placeholder}</span>
          <motion.span
            animate={{ rotate: open ? 180 : 0 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-text-secondary"
          >
            <Icon name="chevron-down" size={isFilter ? 16 : 18} strokeWidth={1.75} />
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
              className="absolute z-30 mt-2 max-h-64 w-full min-w-[200px] overflow-auto rounded-element border border-border/80 bg-surface-0 p-1.5 shadow-[0_14px_32px_rgba(46,94,112,0.16)]"
            >
              {placeholder && !isFilter && (
                <li role="presentation">
                  <span className="block px-3 py-2.5 text-sm text-text-secondary">{placeholder}</span>
                </li>
              )}
              {options.map((option, index) => {
                const isSelected = index === selectedIndex;
                return (
                  <li
                    key={option.value}
                    id={`${id}-option-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    onPointerEnter={() => setActiveIndex(index)}
                    onClick={() => pick(index)}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-2 rounded-[12px] px-3 py-2.5 text-sm transition-colors",
                      isSelected ? "font-semibold text-brand-900" : "text-text-primary",
                      index === activeIndex && "bg-brand-50"
                    )}
                  >
                    <span className="truncate">{option.label}</span>
                    {isSelected && <Icon name="check" size={16} strokeWidth={2} className="shrink-0 text-brand-500" />}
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
