/**
 * Displays a stored "HH:MM" time of day in the condominium's clock format.
 * Values are always stored as 24-hour text; only the display changes.
 */
export function formatTimeOfDay(value: string, formatClock: 12 | 24, locale: string): string {
  const [ hours, minutes ] = value.split(":").map(Number);
  const date = new Date(2000, 0, 1, hours, minutes);
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: formatClock === 12 }).format(date);
}

/** A "start–end" range in the condominium's clock format. */
export function formatTimeRange(start: string, end: string, formatClock: 12 | 24, locale: string): string {
  return `${formatTimeOfDay(start, formatClock, locale)}–${formatTimeOfDay(end, formatClock, locale)}`;
}
