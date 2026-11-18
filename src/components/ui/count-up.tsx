"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";

type CountUpProps = { value: number; suffix?: string; currency?: string };

/** Count up to a statistic while respecting the user's reduced motion setting. */
export function CountUp({ value, suffix = "", currency }: CountUpProps) {
  const locale = useLocale();
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || target === 0) {
      setDisplayValue(target);
      return;
    }

    let frame = 0;
    let startTime: number | undefined;
    const animate = (time: number) => {
      startTime ??= time;
      const progress = Math.min((time - startTime) / 900, 1);
      setDisplayValue(target * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [value]);

  const format = (number: number) => new Intl.NumberFormat(locale, {
    ...(currency ? { style: "currency" as const, currency, maximumFractionDigits: 0 } : { maximumFractionDigits: 0 }),
  }).format(number);

  return <span aria-label={`${format(value)}${suffix}`}>{format(Math.round(displayValue))}{suffix}</span>;
}
