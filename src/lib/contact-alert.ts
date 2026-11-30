import { isValidEmailAddress, type ContactInput } from './contact-validation'
import { formatSender, resolveEmailSender } from './email-sender'
import { escapeHtml, stripLineBreaks } from './email-text'
import { getResendApiKey } from './env'

type Env = Record<string, string | undefined>

/** Resend's "send email" endpoint. The only place a contact message is sent. */
export const RESEND_EMAILS_URL = 'https://api.resend.com/emails'

/** How long the form waits for Resend before it tells the visitor the message wasn't sent. */
export const SEND_TIMEOUT_MS = 10_000

/** The body of Resend's `POST /emails` request (Resend's REST field names). */
export type ResendEmail = {
  from: string
  to: string[]
  reply_to: string
  subject: string
  text: string
  html: string
}

/**
 * What happened to a contact message. Nothing is stored, so `sent` is the only outcome in which
 * the message reached the site owner.
 */
export type ContactAlertResult =
  { status: 'sent' } | { status: 'not-configured' } | { status: 'failed' }

type ContactAlertConfig = { apiKey: string; to: string; from: string }

/**
 * The settings the contact form needs: RESEND_API_KEY and a valid CONTACT_NOTIFY_EMAIL. Returns
 * null, and logs which variable is missing (never a value), when either is not set.
 */
export function getContactAlertConfig(env: Env = process.env): ContactAlertConfig | null {
  const apiKey = getResendApiKey(env)
  const to = stripLineBreaks(env.CONTACT_NOTIFY_EMAIL ?? '')

  const problems: string[] = []
  if (!apiKey) problems.push('RESEND_API_KEY is not set')
  if (!to) {
    problems.push('CONTACT_NOTIFY_EMAIL is not set')
  } else if (!isValidEmailAddress(to)) {
    problems.push('CONTACT_NOTIFY_EMAIL is not a valid email address')
  }

  if (!apiKey || problems.length > 0) {
    console.warn(`[contact] The contact form is not set up: ${problems.join(', ')}.`)
    return null
  }

  return { apiKey, to, from: formatSender(resolveEmailSender(env)) }
}

/**
 * The alert email. Every value that goes into a header (from, to, reply-to, subject) has its
 * line breaks removed. The HTML version escapes everything the visitor wrote; the plain-text
 * version carries the same content. Neither version contains a link.
 */
export function buildContactAlertEmail({
  message,
  to,
  from,
}: {
  message: ContactInput
  to: string
  from: string
}): ResendEmail {
  const name = stripLineBreaks(message.name)
  const email = stripLineBreaks(message.email)

  const text = [
    'Someone sent you a message through the contact form on your website.',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    '',
    'Message:',
    message.message,
    '',
    `Reply to this email to answer ${name} directly.`,
  ].join('\n')

  const html = [
    '<p>Someone sent you a message through the contact form on your website.</p>',
    `<p><strong>Name:</strong> ${escapeHtml(name)}<br><strong>Email:</strong> ${escapeHtml(email)}</p>`,
    '<p><strong>Message:</strong></p>',
    `<div style="white-space: pre-wrap">${escapeHtml(message.message)}</div>`,
    `<p>Reply to this email to answer ${escapeHtml(name)} directly.</p>`,
  ].join('\n')

  return {
    from: stripLineBreaks(from),
    to: [stripLineBreaks(to)],
    reply_to: email,
    subject: `New message from ${name} via your website`,
    text,
    html,
  }
}

/**
 * A short, safe description of a failed send for the logs: the error message (plus a network
 * error code, if any) with email addresses and anything that looks like a Resend key removed, on
 * one line, at most 200 characters. The visitor's message is never logged.
 */
export function describeSendError(error: unknown): string {
  const raw = error instanceof Error ? error.message : 'unknown error'
  const cause = error instanceof Error ? (error.cause as { code?: unknown } | undefined) : undefined
  const code = typeof cause?.code === 'string' ? ` (${cause.code})` : ''
  return stripLineBreaks(raw + code)
    .replace(/[^\s@<>()"',;]+@[^\s@<>()"',;]+/g, '[email]')
    .replace(/\bre_[A-Za-z0-9_]+/g, '[key]')
    .slice(0, 200)
}

/** "Resend answered 403 validation_error - …", from Resend's JSON error body when it has one. */
async function describeResendResponse(response: Response): Promise<string> {
  let detail = ''
  try {
    const data: unknown = JSON.parse(await response.text())
    if (data && typeof data === 'object' && 'name' in data && typeof data.name === 'string') {
      const text = 'message' in data && typeof data.message === 'string' ? data.message : ''
      detail = ` ${data.name}${text ? ` - ${text}` : ''}`
    }
  } catch {
    // Not JSON (for example an HTML error page): the status code alone is enough.
  }
  return `Resend answered ${response.status}${detail}`
}

/**
 * Emails a contact message to the site owner through Resend's REST API. It never touches the
 * database and never throws, and it waits for Resend's answer so the visitor learns the truth:
 * - `sent`: Resend accepted the email.
 * - `not-configured`: RESEND_API_KEY or CONTACT_NOTIFY_EMAIL is missing; nothing was sent.
 * - `failed`: Resend refused it, the network failed, or there was no answer within the timeout.
 *   One short, redacted line is logged; never the message, the addresses or the key.
 */
export async function sendContactAlert({
  message,
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = SEND_TIMEOUT_MS,
}: {
  message: ContactInput
  env?: Env
  fetchImpl?: typeof fetch
  timeoutMs?: number
}): Promise<ContactAlertResult> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    const config = getContactAlertConfig(env)
    if (!config) return { status: 'not-configured' }

    const email = buildContactAlertEmail({ message, to: config.to, from: config.from })
    timer = setTimeout(
      () => controller.abort(new Error(`no answer from Resend after ${timeoutMs / 1000} s`)),
      timeoutMs,
    )

    const response = await fetchImpl(RESEND_EMAILS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(email),
      signal: controller.signal,
      cache: 'no-store',
      // Resend never redirects; refusing redirects keeps the key from being sent anywhere else.
      redirect: 'error',
    })

    if (response.ok) {
      // Accepted. The body (the email's id) is not needed, so release the connection.
      await response.body?.cancel().catch(() => {})
      return { status: 'sent' }
    }

    console.error(
      `[contact] Email not sent: ${describeSendError(new Error(await describeResendResponse(response)))}`,
    )
    return { status: 'failed' }
  } catch (error) {
    const reason = controller.signal.aborted ? controller.signal.reason : error
    console.error(`[contact] Email not sent: ${describeSendError(reason)}`)
    return { status: 'failed' }
  } finally {
    clearTimeout(timer)
  }
}
