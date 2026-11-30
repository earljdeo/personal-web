import { isValidEmailAddress } from './contact-validation'
import { stripLineBreaks } from './email-text'

type Env = Record<string, string | undefined>

export type EmailSender = { name: string; address: string }

/**
 * The sender address used when EMAIL_FROM is not set. Until a domain is verified in Resend, this
 * is the only address Resend sends from, and it only delivers to the Resend account owner's email.
 */
export const DEFAULT_SENDER_ADDRESS = 'onboarding@resend.dev'

/** The sender's display name in each environment, so every email shows where it came from. */
export const SENDER_NAMES = {
  production: 'Job Query - Personal Site',
  preview: 'Personal Site Preview',
  local: 'Personal Site Local',
} as const

export type SenderEnvironment = keyof typeof SENDER_NAMES

/**
 * Which environment this server runs in. Vercel sets VERCEL_ENV to `production` or `preview` (at
 * build time and at runtime); anything else, including no value, is local development.
 */
export function getSenderEnvironment(env: Env = process.env): SenderEnvironment {
  const vercelEnv = env.VERCEL_ENV?.trim()
  if (vercelEnv === 'production' || vercelEnv === 'preview') return vercelEnv
  return 'local'
}

/** The sender used when EMAIL_FROM is not set: this environment's name at Resend's test address. */
export function getDefaultSender(env: Env = process.env): EmailSender {
  return { name: SENDER_NAMES[getSenderEnvironment(env)], address: DEFAULT_SENDER_ADDRESS }
}

/**
 * The sender for every email the site sends (contact alerts and Payload's own emails).
 *
 * EMAIL_FROM overrides the default when set: either `name@example.com` or
 * `Name <name@example.com>`. With only an address, this environment's display name is kept.
 * An invalid EMAIL_FROM falls back to the default with a warning, so a typo never stops the site
 * from starting.
 */
export function resolveEmailSender(env: Env = process.env): EmailSender {
  const fallback = getDefaultSender(env)
  const raw = stripLineBreaks(env.EMAIL_FROM ?? '')
  if (!raw) return fallback

  const match = /^(.*)<([^<>]+)>$/.exec(raw)
  const address = (match ? match[2] : raw).trim()
  // Quotes and angle brackets would break the "Name <address>" format.
  const name = (match ? match[1] : '').replace(/["<>]/g, '').trim()

  if (!isValidEmailAddress(address)) {
    console.warn('[email] EMAIL_FROM is not a valid email address, so the default sender is used.')
    return fallback
  }

  return { name: name || fallback.name, address }
}

/** The sender as an email header value: `Name <address>`. */
export function formatSender(sender: EmailSender): string {
  return `${sender.name} <${sender.address}>`
}
