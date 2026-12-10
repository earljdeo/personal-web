/**
 * Time-zone names for the live clocks (Contact section → Contact details). They are checked when
 * the admin saves and again when the page is built, because `Intl` throws on an unknown zone and
 * a bad value must hide its clock, never break the page.
 */

export const TIME_ZONE_MESSAGE = 'Use a time-zone name such as Asia/Manila or America/New_York'

/** Real zone names stay well under this (the longest IANA name is 32 characters). */
export const TIME_ZONE_MAX_LENGTH = 64

/** The zone as `Intl` spells it ("asia/manila" → "Asia/Manila"), or null when unknown or empty. */
export function toSafeTimeZone(value: string | null | undefined): string | null {
  const zone = value?.trim()
  if (!zone || zone.length > TIME_ZONE_MAX_LENGTH) return null
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: zone }).resolvedOptions().timeZone
  } catch {
    return null
  }
}
