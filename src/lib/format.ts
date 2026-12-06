const MONTH_YEAR = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  // The CMS date picker stores month-only dates at 12:00 UTC, so format in UTC to avoid
  // showing the previous month in time zones west of UTC.
  timeZone: 'UTC',
})

/** "2026-07-01T12:00:00.000Z" → "Jul 2026". Returns an empty string for missing or bad input. */
export function formatMonthYear(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : MONTH_YEAR.format(date)
}

/** "Jul 2026 — Present" or "Apr 2021 — Jul 2026". */
export function formatDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
  isCurrent: boolean,
): string {
  const from = formatMonthYear(start)
  const to = isCurrent ? 'Present' : formatMonthYear(end)
  return [from, to].filter(Boolean).join(' — ')
}

/** 1 → "01". Used for section and menu indexes. */
export function formatIndex(position: number): string {
  return String(position).padStart(2, '0')
}

/** (10, "skill") → "10 skills". */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}

/** "https://www.linkedin.com/in/deoco/" → "linkedin.com/in/deoco". */
export function toDisplayUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '')
}

/** Joins the non-empty parts with " · ". */
export function joinWithDots(...parts: Array<string | null | undefined>): string {
  return parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' · ')
}

/** Accepts only absolute http(s) URLs, so CMS values can't become `javascript:` links. */
export function toSafeExternalUrl(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

/**
 * "Senior Frontend Engineer · Gravstein Norge" → the same text with a non-breaking space before
 * each " · ", so a wrapped line never starts with the dot.
 */
export function keepDotsOnLine(text: string): string {
  return text.replace(/ · /g, ' · ')
}

/**
 * "linkedin.com/in/deoco" → { prefix: "linkedin.com/in/", handle: "deoco" }. The page lets the
 * line break only between the two, so the handle stays whole. Text without a "/" is all handle.
 */
export function splitProfilePath(value: string): { prefix: string; handle: string } {
  const cut = value.replace(/\/+$/, '').lastIndexOf('/') + 1
  return { prefix: value.slice(0, cut), handle: value.slice(cut) }
}
