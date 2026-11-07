"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { TextField } from "./text-field";

const HEX = /^#?([0-9a-fA-F]{6})$/;

/** "#rrggbb" in lowercase, or null when the text isn't a full hex color. */
export function normalizeHex(text: string): string | null {
  const match = HEX.exec(text.trim());
  return match ? `#${match[1].toLowerCase()}` : null;
}

/** h in degrees (0-360), s and v in 0-1. */
type Hsv = { h: number; s: number; v: number };

function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    const c = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

function hexToHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  return { h: (h + 360) % 360, s: max === 0 ? 0 : d / max, v: max };
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Pointer handlers that report the press/drag position as 0-1 fractions of the element. */
function dragHandlers(onDrag: (x: number, y: number) => void) {
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    onDrag(clamp((event.clientX - rect.left) / rect.width), clamp((event.clientY - rect.top) / rect.height));
  };
  return {
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      move(event);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
    },
  };
}

function Thumb({ style, color }: { style: CSSProperties; color?: string }) {
  return (
    <span
      className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
      style={{ ...style, backgroundColor: color }}
    />
  );
}

/** Space the palette needs before it is worth opening below the input. */
const PANEL_MIN_HEIGHT = 320;
const GAP = 8;

type Placement = { left: number; width: number; top?: number; bottom?: number; maxHeight: number };

/**
 * A hex text input. The swatch at its start opens a floating picker, rendered in a portal
 * so it is never clipped by a scrolling modal. Drag in the saturation area and the hue bar,
 * or type a "#rrggbb" directly. Empty text means no color.
 */
export function ColorField({
  label,
  value,
  onChange,
  noneLabel,
  acceptLabel,
  cancelLabel,
  invalidLabel,
  disabled,
}: {
  label: string;
  /** "#rrggbb", or null for no color. */
  value: string | null;
  onChange: (value: string | null) => void;
  noneLabel: string;
  acceptLabel: string;
  cancelLabel: string;
  invalidLabel: string;
  disabled?: boolean;
}) {
  const [ open, setOpen ] = useState(false);
  // The color when the picker opened; Cancel and Escape go back to it.
  const [ snapshot, setSnapshot ] = useState<string | null>(null);
  const [ placement, setPlacement ] = useState<Placement | null>(null);
  const [ draft, setDraft ] = useState(value ?? "");
  const [ hsv, setHsv ] = useState<Hsv>(() => (value ? hexToHsv(value) : { h: 200, s: 0.7, v: 0.8 }));
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const invalid = draft.trim() !== "" && normalizeHex(draft) === null;

  // Position the palette against the input, flipping above it when there's no room below.
  const place = () => {
    const input = root.current?.querySelector("input");
    if (!input) return;
    const rect = input.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - GAP;
    const spaceAbove = rect.top - GAP;
    const upward = spaceBelow < PANEL_MIN_HEIGHT && spaceAbove > spaceBelow;
    setPlacement({
      left: rect.left,
      width: rect.width,
      ...(upward
        ? { bottom: window.innerHeight - rect.top + GAP, maxHeight: spaceAbove }
        : { top: rect.bottom + GAP, maxHeight: spaceBelow }),
    });
  };

  // Place before paint so the palette never flashes in the wrong spot; keep it attached while scrolling.
  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [ open ]);

  // Click outside keeps the current color; Escape reverts to the snapshot.
  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onChange(snapshot);
      setDraft(snapshot ?? "");
      if (snapshot) setHsv(hexToHsv(snapshot));
      setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [ open, snapshot, onChange ]);

  const togglePicker = () => {
    if (!open) setSnapshot(value);
    setOpen(!open);
  };

  const cancel = () => {
    onChange(snapshot);
    setDraft(snapshot ?? "");
    if (snapshot) setHsv(hexToHsv(snapshot));
    setOpen(false);
  };

  const drag = (next: Hsv) => {
    const hex = hsvToHex(next);
    setHsv(next);
    setDraft(hex);
    onChange(hex);
  };

  const clear = () => {
    onChange(null);
    setDraft("");
  };

  const typeCustom = (text: string) => {
    setDraft(text);
    if (text.trim() === "") {
      onChange(null);
      return;
    }
    const hex = normalizeHex(text);
    if (hex) {
      setHsv(hexToHsv(hex));
      onChange(hex);
    }
  };

  const hueColor = `hsl(${hsv.h} 100% 50%)`;

  return (
    <div ref={root} className="relative">
      <TextField
        label={label}
        placeholder={noneLabel}
        value={draft}
        onChange={typeCustom}
        disabled={disabled}
        error={invalid ? invalidLabel : undefined}
        leading={
          <button
            type="button"
            disabled={disabled}
            aria-label={label}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={togglePicker}
            className="flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-surface-1 disabled:opacity-60"
          >
            <span
              className={cn("h-5 w-5 rounded-full border border-border", value === null && "bg-surface-1")}
              style={value ? { backgroundColor: value } : undefined}
            />
          </button>
        }
      />

      {open && placement && createPortal(
        <motion.div
          ref={panel}
          initial={{ opacity: 0, y: -4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.15, ease: [ 0.22, 1, 0.36, 1 ] }}
          style={{ position: "fixed", ...placement, width: 232, overflowY: "auto" }}
          className="z-60 flex flex-col gap-3 rounded-element border border-border/80 bg-surface-0 p-3 shadow-[0_14px_32px_rgba(46,94,112,0.16)]"
        >
          <div>
            <button
              type="button"
              aria-pressed={value === null}
              onClick={clear}
              className={cn(
                "flex h-7 items-center rounded-pill border px-3 text-xs font-medium transition-colors",
                value === null ? "border-brand-500 text-brand-700" : "border-border text-text-secondary hover:bg-surface-1"
              )}
            >
              {noneLabel}
            </button>
          </div>

          {/* Inline styles keep the gradients and sizes working even if utility classes aren't generated. */}
          <div
            role="group"
            aria-label={label}
            {...dragHandlers((x, y) => drag({ h: hsv.h, s: x, v: 1 - y }))}
            className="relative h-24 w-full shrink-0 cursor-crosshair touch-none rounded-element"
            style={{
              background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueColor})`,
            }}
          >
            <Thumb
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
              color={hsvToHex(hsv)}
            />
          </div>

          <div
            role="slider"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            {...dragHandlers((x) => drag({ ...hsv, h: x * 360 }))}
            className="relative h-3 w-full shrink-0 cursor-pointer touch-none rounded-pill"
            style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
          >
            <Thumb style={{ left: `${(hsv.h / 360) * 100}%`, top: "50%" }} color={hueColor} />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={cancel}
              className="h-8 rounded-pill border border-border px-4 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-1"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-8 rounded-pill bg-brand-500 px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-700"
            >
              {acceptLabel}
            </button>
          </div>
        </motion.div>,
        document.body
      )}
    </div>
  );
}
