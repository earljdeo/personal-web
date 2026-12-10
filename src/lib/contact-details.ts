/**
 * Checks for the public contact details (Contact section → Contact details).
 *
 * They run twice: when the admin saves (the Payload `validate` functions in
 * src/fields/contact-details.ts) and again when the page is built (content-mapper.ts), so a
 * value that slipped past the admin, such as an unvalidated draft or an old database row, is
 * hidden instead of becoming a broken or unsafe link.
 */

/** Longest value each field accepts, in characters. */
export const CONTACT_DETAIL_LIMITS = {
  /** The longest address the email standard allows (RFC 5321). */
  email: 254,
  location: 80,
  timezone: 20,
  availability: 60,
  label: 30,
  /** A client stop's zone name on the time-zone line, e.g. "Central European Time". */
  zoneName: 40,
} as const

export const EMAIL_MESSAGE = 'Enter a plain email address, such as name@example.com.'
export const LINKEDIN_MESSAGE =
  'Enter your full LinkedIn profile address, starting with https://www.linkedin.com/'
export const PRIVATE_DETAILS_MESSAGE = 'Don’t add a phone number or street address here'

/**
 * Letters, digits and . _ % + - only, one @, and a domain with a dot. Spaces, line breaks, `?`,
 * `&`, `=`, quotes and angle brackets are refused, so a value can never add headers or a body
 * to the `mailto:` link built from it.
 */
const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/

/** linkedin.com or a subdomain of it, such as www.linkedin.com. */
const LINKEDIN_HOST = /^([a-z0-9-]+\.)*linkedin\.com$/

/** Five digits or more in total looks like a phone number or a street address. */
const MAX_DIGITS = 4

export function isSafeEmail(value: string): boolean {
  return value.length <= CONTACT_DETAIL_LIMITS.email && EMAIL_PATTERN.test(value)
}

/** The trimmed address, or null when it is empty or fails the check. */
export function toSafeEmail(value: string | null | undefined): string | null {
  const email = value?.trim()
  return email && isSafeEmail(email) ? email : null
}

/**
 * The normalized LinkedIn address, or null unless it is an https:// address on linkedin.com
 * (or a subdomain) with a profile path, and no user name, password or port. This refuses
 * `javascript:`, `data:` and `http:` links, and look-alikes such as linkedin.com.example.com or
 * example.com/linkedin.com.
 */
export function toSafeLinkedinUrl(value: string | null | undefined): string | null {
  const raw = value?.trim()
  if (!raw) return null

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }

  if (url.protocol !== 'https:') return null
  if (url.username || url.password || url.port) return null
  if (!LINKEDIN_HOST.test(url.hostname)) return null
  if (url.pathname === '/' || url.pathname === '') return null

  return url.toString()
}

export function hasTooManyDigits(value: string): boolean {
  return (value.match(/\d/g)?.length ?? 0) > MAX_DIGITS
}

/**
 * Location, time zone or availability as shown on the page: trimmed, or empty when it is too
 * long or looks like a phone number or street address.
 */
export function toSafeDetailText(value: string | null | undefined, maxLength: number): string {
  const text = value?.trim() ?? ''
  return text.length <= maxLength && !hasTooManyDigits(text) ? text : ''
}
