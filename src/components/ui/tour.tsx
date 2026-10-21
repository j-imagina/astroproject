"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "./icon";
import { useMounted } from "./use-mounted";
import { cn } from "@/lib/cn";

export type TourStep = {
  /** CSS selector of the element to spotlight. If omitted, the card centers on screen (e.g. an intro/outro step). */
  target?: string;
  title: string;
  description: string;
};

type Rect = { top: number; left: number; width: number; height: number };

const PADDING = 8;

function measureTarget(selector?: string): Rect | null {
  if (!selector) return null;
  const el = document.querySelector(selector);
  if (!el) return null;

  const box = el.getBoundingClientRect();
  return { top: box.top - PADDING, left: box.left - PADDING, width: box.width + PADDING * 2, height: box.height + PADDING * 2 };
}

/**
 * A reusable, module-agnostic guided-tour overlay: pass a `tourKey` (used to
 * persist completion server-side, see completeTourAction) and a list of
 * steps, each optionally spotlighting a `[data-tour="..."]` element. Renders
 * nothing once dismissed/finished — call `onComplete` to persist that.
 */
export function TourOverlay({
  steps,
  onComplete,
  onDismiss,
  labels,
}: {
  steps: TourStep[];
  onComplete: () => void;
  onDismiss: () => void;
  labels: { next: string; back: string; done: string; skip: string; stepOf: (current: number, total: number) => string };
}) {
  const mounted = useMounted();
  const [ index, setIndex ] = useState(0);
  const [ rect, setRect ] = useState<Rect | null>(null);
  const step = steps[ index ];
  const isLast = index === steps.length - 1;

  const updateRect = useCallback(() => {
    setRect(measureTarget(step?.target));
  }, [ step?.target ]);

  useEffect(() => {
    const frame = requestAnimationFrame(updateRect);
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [ updateRect ]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onDismiss();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [ onDismiss ]);

  if (!mounted || !step) return null;

  const cardPosition = rect
    ? {
        top: Math.min(rect.top + rect.height + 12, window.innerHeight - 220),
        left: Math.min(Math.max(rect.left, 16), window.innerWidth - 336),
      }
    : null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="tour-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] bg-black/50"
        onClick={onDismiss}
      />

      {rect && (
        <motion.div
          key="tour-spotlight"
          initial={false}
          animate={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
          transition={{ duration: 0.25, ease: [ 0.22, 1, 0.36, 1 ] }}
          className="fixed z-[101] rounded-element ring-4 ring-brand-500 shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"
          style={{ pointerEvents: "none" }}
        />
      )}

      <motion.div
        key={`tour-card-${index}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.18 }}
        className="fixed z-[102] w-80 rounded-card bg-surface-0 p-5 shadow-[0_20px_48px_rgba(10,34,41,0.28)] ring-1 ring-border/60"
        style={
          cardPosition
            ? { top: cardPosition.top, left: cardPosition.left }
            : { top: "50%", left: "50%", transform: "translate(-50%, -50%)" }
        }
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label={labels.skip}
          className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-1 hover:text-text-primary"
        >
          <Icon name="x" size={15} strokeWidth={1.75} />
        </button>

        <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-700">
          {labels.stepOf(index + 1, steps.length)}
        </p>
        <h3 className="mt-1.5 font-heading text-base font-bold text-text-primary">{step.title}</h3>
        <p className="mt-1.5 text-sm font-normal text-text-secondary">{step.description}</p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex gap-1">
            {steps.map((_, i) => (
              <span
                key={i}
                className={cn("h-1.5 w-5 rounded-full transition-colors", i === index ? "bg-brand-500" : "bg-surface-2")}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex((i) => i - 1)}
                className="rounded-pill px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-1"
              >
                {labels.back}
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? onComplete() : setIndex((i) => i + 1))}
              className="flex items-center gap-1.5 rounded-pill bg-brand-700 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-900"
            >
              {isLast ? labels.done : labels.next}
              {!isLast && <Icon name="arrow-right" size={13} strokeWidth={2} />}
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}

export function ReplayTourButton({ label, onReplay }: { label: string; onReplay: () => void }) {
  return (
    <button
      type="button"
      onClick={onReplay}
      className="flex items-center gap-2 rounded-pill border border-secondary-500/30 bg-surface-0 px-4 py-2.5 text-sm font-medium text-secondary-700 transition-colors duration-150 hover:border-secondary-500 hover:bg-secondary-50"
    >
      <Icon name="gamepad-2" size={17} strokeWidth={1.75} />
      {label}
    </button>
  );
}
