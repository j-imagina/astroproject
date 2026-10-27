"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { formatClockTime, formatTimeOfDay, formatTimeRange, type ClockFormat } from "@/lib/format-time";

const DisplayPreferencesContext = createContext<{ formatClock: ClockFormat }>({ formatClock: 12 });

/** Hands the condominium's clock format (from Settings) to every admin screen below it. */
export function DisplayPreferencesProvider({ formatClock, children }: { formatClock: ClockFormat; children: ReactNode }) {
  const value = useMemo(() => ({ formatClock }), [ formatClock ]);
  return <DisplayPreferencesContext.Provider value={value}>{children}</DisplayPreferencesContext.Provider>;
}

/**
 * Time helpers bound to the condominium's clock format and the current locale.
 * Use these for any hour on screen instead of formatting "HH:MM" by hand.
 */
export function useTimeFormat() {
  const { formatClock } = useContext(DisplayPreferencesContext);
  const locale = useLocale();

  return useMemo(
    () => ({
      formatClock,
      clockTime: (date: Date) => formatClockTime(date, formatClock, locale),
      timeOfDay: (value: string) => formatTimeOfDay(value, formatClock, locale),
      timeRange: (start: string, end: string) => formatTimeRange(start, end, formatClock, locale),
    }),
    [ formatClock, locale ]
  );
}
