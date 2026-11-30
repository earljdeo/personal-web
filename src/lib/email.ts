import { resendAdapter } from '@payloadcms/email-resend'
import type { PayloadEmailAdapter } from 'payload'

import { resolveEmailSender } from './email-sender'
import { getResendApiKey } from './env'

type Env = Record<string, string | undefined>

/**
 * Payload's email adapter, for Payload's own emails such as "forgot password": Resend when
 * RESEND_API_KEY is set, otherwise none (Payload's default, which sends nothing and only logs
 * that an email was attempted). It uses the same per-environment sender as the contact alerts.
 * The contact form does not go through it: it calls Resend directly (src/lib/contact-alert.ts),
 * so a visitor's message never needs Payload or the database.
 */
export function emailAdapter(env: Env = process.env): PayloadEmailAdapter | undefined {
  const apiKey = getResendApiKey(env)
  if (!apiKey) return undefined

  const sender = resolveEmailSender(env)
  return resendAdapter({
    apiKey,
    defaultFromAddress: sender.address,
    defaultFromName: sender.name,
  })
}
