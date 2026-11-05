"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";
import { TextField } from "./text-field";

/** Suggested colors. Any other "#rrggbb" can be typed in the custom field. */
export const COLOR_PALETTE = [
  "#0f766e",
  "#2563eb",
  "#7c3aed",
  "#db2777",
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#16a34a",
  "#475569",
] as const;

const HEX = /^#?([0-9a-fA-F]{6})$/;

/** "#rrggbb" in lowercase, or null when the text isn't a full hex color. */
export function normalizeHex(text: string): string | null {
  const match = HEX.exec(text.trim());
  return match ? `#${match[1].toLowerCase()}` : null;
}

/**
 * A field that shows the current color and opens the palette when pressed.
 * Picking a swatch closes it; a valid hex typed in the custom field is applied right away.
 */
export function ColorField({
  label,
  value,
  onChange,
  noneLabel,
  customLabel,
  invalidLabel,
  disabled,
}: {
  label: string;
  /** "#rrggbb", or null for no color. */
  value: string | null;
  onChange: (value: string | null) => void;
  noneLabel: string;
  customLabel: string;
  invalidLabel: string;
  disabled?: boolean;
}) {
  const [ open, setOpen ] = useState(false);
  const [ draft, setDraft ] = useState(value ?? "");
  const root = useRef<HTMLDivElement>(null);
  const invalid = draft.trim() !== "" && normalizeHex(draft) === null;

  // Close when clicking outside the field.
  useEffect(() => {
    if (!open) return;
    const handle = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [ open ]);

  const pick = (color: string | null) => {
    onChange(color);
    setDraft(color ?? "");
    setOpen(false);
  };

  const typeCustom = (text: string) => {
    setDraft(text);
    const hex = normalizeHex(text);
    if (hex) onChange(hex);
  };

  return (
    <div ref={root} className="relative flex flex-col gap-1.5">
      <span className="text-sm font-medium text-text-primary">{label}</span>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 rounded-element border border-border bg-surface-0 px-4 py-3 text-left text-sm text-text-primary transition-colors hover:bg-surface-1 disabled:opacity-60"
      >
        <span
          className={cn("h-5 w-5 shrink-0 rounded-full border border-border", value === null && "bg-surface-1")}
          style={value ? { backgroundColor: value } : undefined}
        />
        <span className="flex-1 truncate">{value ?? noneLabel}</span>
        <Icon name="chevron-down" size={16} strokeWidth={1.75} className="text-text-secondary" />
      </button>

      {open && (
        <div className="mt-2 w-full rounded-element border border-border bg-surface-0 p-4">
          <div role="listbox" aria-label={label} className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              role="option"
              aria-selected={value === null}
              onClick={() => pick(null)}
              className={cn(
                "flex h-7 items-center rounded-pill border px-3 text-xs font-medium transition-colors",
                value === null ? "border-brand-500 text-brand-700" : "border-border text-text-secondary hover:bg-surface-1"
              )}
            >
              {noneLabel}
            </button>
            {COLOR_PALETTE.map((color) => (
              <button
                key={color}
                type="button"
                role="option"
                aria-selected={value === color}
                aria-label={color}
                onClick={() => pick(color)}
                // Size and shape are inline so the swatches show even if the utility classes aren't generated.
                style={{ backgroundColor: color, width: 28, height: 28, borderRadius: 9999 }}
                className={cn(
                  "shrink-0 transition-shadow",
                  value === color ? "ring-2 ring-brand-900 ring-offset-2" : "hover:ring-2 hover:ring-border"
                )}
              />
            ))}
          </div>
          <div className="mt-4">
            <TextField
              label={customLabel}
              placeholder="#0f766e"
              value={draft}
              onChange={typeCustom}
              error={invalid ? invalidLabel : undefined}
            />
          </div>
        </div>
      )}
    </div>
  );
}
