/**
 * Validation rules for the contact form. The same rules run in the browser (instant feedback)
 * and in the server action (the real check; browser validation can be bypassed).
 */

export type ContactField = 'name' | 'email' | 'message'
export type ContactInput = Record<ContactField, string>
export type ContactFieldErrors = Partial<Record<ContactField, string>>

export const CONTACT_LIMITS = {
  nameMax: 100,
  emailMax: 254,
  messageMin: 20,
  messageMax: 5000,
} as const

export const CONTACT_ERRORS = {
  nameRequired: 'Enter your name.',
  nameTooLong: `Please keep your name under ${CONTACT_LIMITS.nameMax} characters.`,
  emailInvalid: 'Enter a valid email address, like name@company.com.',
  messageTooShort: `Please write at least ${CONTACT_LIMITS.messageMin} characters so I can help.`,
  messageTooLong: `Please keep your message under ${CONTACT_LIMITS.messageMax.toLocaleString('en-US')} characters.`,
} as const

// Deliberately simple: one "@", no spaces, and a dot in the domain.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Control characters other than tab, line feed and carriage return.
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

export function normalizeContactValue(value: unknown): string {
  return typeof value === 'string' ? value.replace(CONTROL_CHARACTERS, '').trim() : ''
}

/** True for a single, plausible email address (no spaces or line breaks). */
export function isValidEmailAddress(value: string): boolean {
  return value.length <= CONTACT_LIMITS.emailMax && EMAIL_PATTERN.test(value)
}

export function validateContactField(field: ContactField, rawValue: unknown): string | null {
  const value = normalizeContactValue(rawValue)

  switch (field) {
    case 'name':
      if (!value) return CONTACT_ERRORS.nameRequired
      if (value.length > CONTACT_LIMITS.nameMax) return CONTACT_ERRORS.nameTooLong
      return null
    case 'email':
      return isValidEmailAddress(value) ? null : CONTACT_ERRORS.emailInvalid
    case 'message':
      if (value.length < CONTACT_LIMITS.messageMin) return CONTACT_ERRORS.messageTooShort
      if (value.length > CONTACT_LIMITS.messageMax) return CONTACT_ERRORS.messageTooLong
      return null
  }
}

export type ContactValidationResult =
  { ok: true; data: ContactInput } | { ok: false; errors: ContactFieldErrors }

const FIELDS: ContactField[] = ['name', 'email', 'message']

export function validateContactInput(
  input: Partial<Record<ContactField, unknown>>,
): ContactValidationResult {
  const errors: ContactFieldErrors = {}

  for (const field of FIELDS) {
    const error = validateContactField(field, input[field])
    if (error) errors[field] = error
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    data: {
      name: normalizeContactValue(input.name),
      email: normalizeContactValue(input.email).toLowerCase(),
      message: normalizeContactValue(input.message),
    },
  }
}

/** "Please fix 2 fields before sending." */
export function describeErrorCount(count: number): string {
  return `Please fix ${count} ${count === 1 ? 'field' : 'fields'} before sending.`
}
