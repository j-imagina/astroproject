"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useLocale } from "next-intl";
import { Icon } from "./icon";
import { cn } from "@/lib/cn";

export interface TimeFieldProps {
  label: string;
  icon?: React.ReactNode;
  error?: string;
  placeholder?: string;
  /** "HH:MM" (24h), matching native <input type="time"> value format. */
  value: string | undefined;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
  /** Minute increment offered on the minute wheel. Defaults to 1 (every minute). */
  minuteStep?: number;
}

const ITEM_HEIGHT = 40;
const VISIBLE_ITEMS = 5;
const SPACER_HEIGHT = (ITEM_HEIGHT * VISIBLE_ITEMS - ITEM_HEIGHT) / 2;
/** Wheel events this close together (ms) are treated as one physical "click" and only step once. */
const WHEEL_BURST_GAP_MS = 50;

function clampIndex(index: number, length: number): number {
  return Math.min(length - 1, Math.max(0, index));
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function parseTime(value?: string): { hour?: number; minute?: number } {
  if (!value) return {};
  const [ hour, minute ] = value.split(":").map(Number);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return {};
  return { hour, minute };
}

type Period = "AM" | "PM";
const PERIOD_OPTIONS: Period[] = [ "AM", "PM" ];

function hour12FromHour24(hour24: number): number {
  const h = hour24 % 12;
  return h === 0 ? 12 : h;
}

function to24Hour(hour12: number, isPM: boolean): number {
  const h = hour12 % 12;
  return isPM ? h + 12 : h;
}

/** Locale-correct "AM"/"PM" text (e.g. "a. m." in es), read off Intl's own formatted output. */
function dayPeriodLabel(locale: string, isPM: boolean): string {
  const sample = new Date(2024, 0, 1, isPM ? 13 : 1, 0);
  const parts = new Intl.DateTimeFormat(locale, { hour: "numeric", hour12: true }).formatToParts(sample);
  return parts.find((part) => part.type === "dayPeriod")?.value ?? (isPM ? "PM" : "AM");
}

/** One vertically spinnable column (hours, minutes, or AM/PM) of a wheel time picker. */
function WheelColumn<T extends string | number>({
  options,
  value,
  onChange,
  renderLabel,
}: {
  options: T[];
  value: T | undefined;
  onChange: (value: T) => void;
  renderLabel: (value: T) => string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const settleTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wheelBurstTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const rafId = useRef<number | null>(null);
  const pendingIndex = useRef(0);
  const isProgrammaticScroll = useRef(false);
  const drag = useRef<{ startY: number; startScrollTop: number; moved: boolean } | null>(null);
  const [ scrollTop, setScrollTop ] = useState(0);
  const selectedIndex = value !== undefined ? options.indexOf(value) : -1;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || selectedIndex < 0) return;
    el.scrollTop = selectedIndex * ITEM_HEIGHT;
    pendingIndex.current = selectedIndex;
    setScrollTop(el.scrollTop);
  }, [ selectedIndex ]);

  useEffect(
    () => () => {
      clearTimeout(settleTimeout.current);
      clearTimeout(wheelBurstTimeout.current);
      if (rafId.current !== null) cancelAnimationFrame(rafId.current);
    },
    []
  );

  const commitFromScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const index = clampIndex(Math.round(el.scrollTop / ITEM_HEIGHT), options.length);
    pendingIndex.current = index;
    onChange(options[ index ]);
  };

  const handleScroll = () => {
    const el = containerRef.current;
    if (el && rafId.current === null) {
      rafId.current = requestAnimationFrame(() => {
        setScrollTop(el.scrollTop);
        rafId.current = null;
      });
    }
    // Scroll events fired mid-animation from our own scrollToIndex() call
    // don't represent user intent yet — only commit once the drag/native
    // scroll settles, or once our own smooth-scroll has finished.
    if (isProgrammaticScroll.current) return;
    clearTimeout(settleTimeout.current);
    settleTimeout.current = setTimeout(commitFromScroll, 120);
  };

  const scrollToIndex = (index: number) => {
    const el = containerRef.current;
    if (!el) return;
    isProgrammaticScroll.current = true;
    el.scrollTo({ top: index * ITEM_HEIGHT, behavior: "smooth" });
    clearTimeout(settleTimeout.current);
    settleTimeout.current = setTimeout(() => {
      isProgrammaticScroll.current = false;
      commitFromScroll();
    }, 200);
  };

  // React attaches onWheel at the root as a passive listener, so
  // event.preventDefault() inside a React handler is silently ignored and
  // the browser's native scroll-by-deltaY still runs underneath — the exact
  // cause of a single wheel "click" appearing to jump several rows at once
  // (a big native jump, then our own animated correction on top of it). A
  // manually attached, non-passive listener is required to actually block
  // native scrolling. The first event of a "click" steps immediately (no
  // delay, so the animated snap is visible right away); a physical click can
  // still fragment into a rapid burst of a few more events right behind it,
  // so events within WHEEL_BURST_GAP_MS of the last one are swallowed rather
  // than each stepping again.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (wheelBurstTimeout.current) return;
      const direction = event.deltaY > 0 ? 1 : -1;
      pendingIndex.current = clampIndex(pendingIndex.current + direction, options.length);
      scrollToIndex(pendingIndex.current);
      wheelBurstTimeout.current = setTimeout(() => {
        wheelBurstTimeout.current = undefined;
      }, WHEEL_BURST_GAP_MS);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  // Native overflow-y drag-to-scroll works with touch but not with a mouse
  // (mousedown+move doesn't scroll a div by default), so click-and-drag is
  // implemented by hand: track pointer movement and set scrollTop directly.
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    isProgrammaticScroll.current = false;
    clearTimeout(settleTimeout.current);
    drag.current = { startY: event.clientY, startScrollTop: el.scrollTop, moved: false };
    el.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el || !drag.current) return;
    const delta = event.clientY - drag.current.startY;
    if (Math.abs(delta) > 2) drag.current.moved = true;
    const next = drag.current.startScrollTop - delta;
    el.scrollTop = next;
    // Driven directly rather than waiting on the scroll event's rAF-throttled
    // handler, so the numbers' opacity/scale track the pointer every frame
    // instead of visibly stepping.
    setScrollTop(next);
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el || !drag.current) return;
    if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
    const { moved, startScrollTop } = drag.current;
    drag.current = null;

    if (moved) {
      const index = clampIndex(Math.round(el.scrollTop / ITEM_HEIGHT), options.length);
      pendingIndex.current = index;
      scrollToIndex(index);
      return;
    }

    // A tap/click without any drag: figure out which row was tapped from the
    // pointer position instead of relying on that row button's own onClick —
    // once the container holds pointer capture (needed for mouse
    // drag-to-spin above), browsers retarget the mouseup/click compatibility
    // events at the capturing element rather than the button underneath the
    // pointer, so the button's onClick never actually fires.
    const containerHeight = ITEM_HEIGHT * VISIBLE_ITEMS;
    const offsetY = event.clientY - el.getBoundingClientRect().top;
    const centerIndex = Math.round(startScrollTop / ITEM_HEIGHT);
    const tappedIndex = clampIndex(
      centerIndex + Math.round((offsetY - containerHeight / 2) / ITEM_HEIGHT),
      options.length
    );
    pendingIndex.current = tappedIndex;
    scrollToIndex(tappedIndex);
  };

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="h-50 w-16 touch-none snap-y snap-mandatory overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
      style={{
        maskImage: "linear-gradient(to bottom, transparent, black 34%, black 66%, transparent)",
        WebkitMaskImage: "linear-gradient(to bottom, transparent, black 34%, black 66%, transparent)",
        cursor: "grab",
      }}
    >
      <div style={{ height: SPACER_HEIGHT }} />
      {options.map((option, index) => {
        const isSelected = option === value;
        const distance = Math.min(2.5, Math.abs((index * ITEM_HEIGHT - scrollTop) / ITEM_HEIGHT));
        const opacity = Math.max(0.22, 1 - distance * 0.38);
        const scale = Math.max(0.72, 1 - distance * 0.14);

        return (
          <button
            key={option}
            type="button"
            onClick={() => {
              pendingIndex.current = index;
              scrollToIndex(index);
            }}
            style={{ opacity, transform: `scale(${scale})` }}
            className={cn(
              "flex h-10 w-full snap-center items-center justify-center text-lg tabular-nums transition-[color] duration-150",
              isSelected ? "font-semibold text-brand-700" : "text-brand-900/70"
            )}
          >
            {renderLabel(option)}
          </button>
        );
      })}
      <div style={{ height: SPACER_HEIGHT }} />
    </div>
  );
}

/**
 * A fully custom time picker, not a native <input type="time"> — the native
 * control renders OS-specific spinner chrome that ignores almost all CSS.
 * Hour and minute are each a vertically snapping scroll wheel — drag, touch,
 * or trackpad/mouse-wheel scroll "spins" the column to the desired value.
 */
export function TimeField({ label, icon, error, placeholder, value, onChange, onBlur, name, minuteStep = 1 }: TimeFieldProps) {
  const id = useId();
  const locale = useLocale();
  const [ open, setOpen ] = useState(false);
  const [ openUpward, setOpenUpward ] = useState(false);
  const [ use24h, setUse24h ] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Popovers position off their own trigger, so a field near the bottom of a
  // short viewport (e.g. the last field in a modal) opens downward straight
  // off the screen with no way to scroll to the rest of it. Flip upward
  // instead whenever there's more room above the trigger than below it.
  const toggleOpen = () => {
    setOpen((wasOpen) => {
      const next = !wasOpen;
      if (next) {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const PANEL_HEIGHT_ESTIMATE = 380;
          const spaceBelow = window.innerHeight - rect.bottom;
          setOpenUpward(spaceBelow < PANEL_HEIGHT_ESTIMATE && rect.top > spaceBelow);
        }
      }
      return next;
    });
  };

  const { hour: selectedHour, minute: selectedMinute } = parseTime(value);
  const isPM = selectedHour !== undefined ? selectedHour >= 12 : undefined;
  const hour12 = selectedHour !== undefined ? hour12FromHour24(selectedHour) : undefined;
  const period: Period | undefined = isPM === undefined ? undefined : isPM ? "PM" : "AM";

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

  const hourOptions = useMemo(
    () => (use24h ? Array.from({ length: 24 }, (_, i) => i) : Array.from({ length: 12 }, (_, i) => i + 1)),
    [ use24h ]
  );
  const minuteOptions = useMemo(
    () => Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => i * minuteStep),
    [ minuteStep ]
  );

  const commit = (hour: number, minute: number) => onChange(`${pad(hour)}:${pad(minute)}`);

  const handleHourChange = (nextHour: number) => {
    commit(use24h ? nextHour : to24Hour(nextHour, isPM ?? false), selectedMinute ?? 0);
  };

  const handlePeriodChange = (nextPeriod: Period) => {
    commit(to24Hour(hour12 ?? 12, nextPeriod === "PM"), selectedMinute ?? 0);
  };

  const formatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: !use24h }),
    [ locale, use24h ]
  );
  const selectedLabel =
    selectedHour !== undefined && selectedMinute !== undefined
      ? formatter.format(new Date(2024, 0, 1, selectedHour, selectedMinute))
      : undefined;

  const hourLabel = locale === "es" ? "Hora" : "Hour";
  const minuteLabel = locale === "es" ? "Minutos" : "Minutes";
  const periodLabel = locale === "es" ? "Periodo" : "Period";
  const doneLabel = locale === "es" ? "Listo" : "Done";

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
            selectedLabel ? "text-text-primary" : "text-text-secondary",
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
          <span className="truncate text-left">{selectedLabel ?? placeholder}</span>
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
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <div className="flex items-center gap-2">
                  <Icon name="clock" size={15} strokeWidth={1.75} className="text-brand-500" />
                  <span className="text-sm font-semibold text-text-primary">{selectedLabel ?? "--:--"}</span>
                </div>
                <div className="flex items-center gap-0.5 rounded-pill bg-surface-1 p-0.5">
                  <button
                    type="button"
                    onClick={() => setUse24h(false)}
                    className={cn(
                      "rounded-pill px-2 py-1 text-[11px] font-semibold transition-colors",
                      !use24h ? "bg-surface-0 text-brand-700 shadow-sm" : "text-text-secondary"
                    )}
                  >
                    12h
                  </button>
                  <button
                    type="button"
                    onClick={() => setUse24h(true)}
                    className={cn(
                      "rounded-pill px-2 py-1 text-[11px] font-semibold transition-colors",
                      use24h ? "bg-surface-0 text-brand-700 shadow-sm" : "text-text-secondary"
                    )}
                  >
                    24h
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 px-1 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-text-secondary uppercase">
                <span className="w-16 text-center">{hourLabel}</span>
                <span className="w-3" />
                <span className="w-16 text-center">{minuteLabel}</span>
                {!use24h && <span className="w-16 text-center">{periodLabel}</span>}
              </div>

              <div className="relative">
                <div className="pointer-events-none absolute inset-x-0 top-1/2 h-10 -translate-y-1/2 rounded-element bg-brand-50" />
                <div className="relative flex items-center justify-center gap-3">
                  <WheelColumn
                    options={hourOptions}
                    value={use24h ? selectedHour : hour12}
                    onChange={handleHourChange}
                    renderLabel={pad}
                  />
                  <span className="flex w-3 items-center justify-center text-lg font-semibold text-brand-500">:</span>
                  <WheelColumn
                    options={minuteOptions}
                    value={selectedMinute}
                    onChange={(minute) => commit(selectedHour ?? 0, minute)}
                    renderLabel={pad}
                  />
                  {!use24h && (
                    <WheelColumn
                      options={PERIOD_OPTIONS}
                      value={period}
                      onChange={handlePeriodChange}
                      renderLabel={(p) => dayPeriodLabel(locale, p === "PM")}
                    />
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onBlur?.();
                }}
                className="mt-3 flex w-full items-center justify-center rounded-element bg-brand-700 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-brand-900"
              >
                {doneLabel}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {error && <p className="text-xs font-medium text-text-danger">{error}</p>}
    </div>
  );
}
