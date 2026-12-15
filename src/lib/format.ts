/** Display helpers shared across pages. All return "—" for missing values. */

const DASH = "—";

/** Format a date ("2026-03-05") or timestamp as "5 Mar 2026". */
export function formatDate(value: string | null | undefined): string {
  if (!value) return DASH;
  // Date-only values are calendar dates, not instants: read them as UTC so
  // the day never shifts with the viewer's time zone.
  const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return DASH;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** 82 -> "82", 82.5 -> "82.5", 82.456 -> "82.46". */
export function formatMarks(value: number | null | undefined): string {
  if (value === null || value === undefined) return DASH;
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

/** 82.456 -> "82.5%". */
export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined) return DASH;
  return `${Number(value.toFixed(1))}%`;
}
