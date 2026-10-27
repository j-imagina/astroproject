/** The condominium's clock format: 12-hour ("1:30 PM") or 24-hour ("13:30"). */
export type ClockFormat = 12 | 24;

/** Formats the time of day of a Date in the condominium's clock format. */
export function formatClockTime(date: Date, formatClock: ClockFormat, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: formatClock === 12 }).format(date);
}

/**
 * Displays a stored "HH:MM" time of day in the condominium's clock format.
 * Values are always stored as 24-hour text; only the display changes.
 */
export function formatTimeOfDay(value: string, formatClock: ClockFormat, locale: string): string {
  const [ hours, minutes ] = value.split(":").map(Number);
  return formatClockTime(new Date(2000, 0, 1, hours, minutes), formatClock, locale);
}

/** A "start–end" range in the condominium's clock format. */
export function formatTimeRange(start: string, end: string, formatClock: ClockFormat, locale: string): string {
  return `${formatTimeOfDay(start, formatClock, locale)}–${formatTimeOfDay(end, formatClock, locale)}`;
}
