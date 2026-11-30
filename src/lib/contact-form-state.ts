import type { ContactFieldErrors } from './contact-validation'

/** Result of a contact form submission, returned by the server action. */
export type ContactFormState =
  | { status: 'idle' }
  | { status: 'success' }
  | { status: 'invalid'; errors: ContactFieldErrors }
  | { status: 'rate-limited'; message: string }
  | { status: 'not-configured'; message: string }
  | { status: 'error'; message: string }

/** Name of the hidden honeypot field. People never see it; simple bots fill it in. */
export const HONEYPOT_FIELD = 'website'

export const INITIAL_CONTACT_STATE: ContactFormState = { status: 'idle' }

export const CONTACT_MESSAGES = {
  rateLimited:
    'You have sent several messages in a short time. Please wait a few minutes, or email me directly.',
  notConfigured:
    'Sorry, the contact form isn’t working right now, so your message wasn’t sent. Please email me at the address shown in the Contact section.',
  error:
    'Sorry, your message wasn’t sent. Please try again in a moment, or email me at the address shown in the Contact section.',
} as const
