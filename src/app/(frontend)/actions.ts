'use server'

import { headers } from 'next/headers'

import { sendContactAlert } from '@/lib/contact-alert'
import { CONTACT_MESSAGES, HONEYPOT_FIELD, type ContactFormState } from '@/lib/contact-form-state'
import { validateContactInput } from '@/lib/contact-validation'
import { createRateLimiter, getClientIp } from '@/lib/rate-limit'

// 5 messages per visitor per 10 minutes (per server instance; see rate-limit.ts).
const contactLimiter = createRateLimiter({ limit: 5, windowMs: 10 * 60 * 1000 })

/**
 * Sends a contact message to the site owner by email. Never trusts the browser: validates on the
 * server, ignores honeypot hits and rate-limits by IP.
 *
 * Nothing is stored. The three validated fields (name, email, message) go only to Resend, the
 * email service, which delivers them to CONTACT_NOTIFY_EMAIL with Reply-To set to the visitor.
 * They go to no other third party. The database and Payload are not used at all, so a message
 * never wakes the database.
 *
 * The action waits for Resend's answer and reports it honestly: "Message sent" only when Resend
 * accepted the email. Because nothing is saved, a failed send would otherwise be a lost message.
 */
export async function submitContactMessage(
  _previousState: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  // Pretend success to bots so they don't retry, but send nothing.
  if (String(formData.get(HONEYPOT_FIELD) ?? '').trim() !== '') return { status: 'success' }

  const result = validateContactInput({
    name: formData.get('name'),
    email: formData.get('email'),
    message: formData.get('message'),
  })
  if (!result.ok) return { status: 'invalid', errors: result.errors }

  if (!contactLimiter.check(getClientIp(await headers()))) {
    return { status: 'rate-limited', message: CONTACT_MESSAGES.rateLimited }
  }

  const sent = await sendContactAlert({ message: result.data })
  switch (sent.status) {
    case 'sent':
      return { status: 'success' }
    case 'not-configured':
      return { status: 'not-configured', message: CONTACT_MESSAGES.notConfigured }
    case 'failed':
      return { status: 'error', message: CONTACT_MESSAGES.error }
  }
}
