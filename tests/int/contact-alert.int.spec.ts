import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'

import {
  RESEND_EMAILS_URL,
  buildContactAlertEmail,
  describeSendError,
  getContactAlertConfig,
  sendContactAlert,
  type ResendEmail,
} from '@/lib/contact-alert'
import { escapeHtml, stripLineBreaks } from '@/lib/email-text'

// No real key, address or email is used anywhere in these tests: every send goes to a fake
// `fetch`, and the network is never touched.
const TEST_KEY = 'test-key-not-real'

const message = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  message: 'Hello, I would like to discuss a project with you.',
}

/** The settings the contact form needs, pinned so values from a local .env never leak in. */
const env = {
  RESEND_API_KEY: TEST_KEY,
  CONTACT_NOTIFY_EMAIL: 'owner@example.com',
  EMAIL_FROM: '',
  VERCEL_ENV: '',
}

type FetchArgs = [input: string | URL | Request, init?: RequestInit]

function fakeFetch(answer: (init?: RequestInit) => Promise<Response> | Response) {
  return vi.fn(async (_input: FetchArgs[0], init?: RequestInit) => answer(init))
}

const accepted = () => new Response(JSON.stringify({ id: 'email-1' }), { status: 200 })

/** A fetch that never answers, except by rejecting when its signal is aborted (like real fetch). */
const neverAnswers = () =>
  fakeFetch(
    (init) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
      }),
  )

function sentEmail(fetchMock: ReturnType<typeof fakeFetch>): ResendEmail {
  return JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as ResendEmail
}

let consoleError: MockInstance<typeof console.error>
let consoleWarn: MockInstance<typeof console.warn>

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  consoleError.mockRestore()
  consoleWarn.mockRestore()
})

describe('sendContactAlert (Resend REST API)', () => {
  it('posts one email to Resend and reports "sent" when Resend accepts it', async () => {
    const fetchMock = fakeFetch(accepted)

    await expect(sendContactAlert({ message, env, fetchImpl: fetchMock })).resolves.toEqual({
      status: 'sent',
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(RESEND_EMAILS_URL)
    expect(url).toBe('https://api.resend.com/emails')
    expect(init).toMatchObject({ method: 'POST', redirect: 'error' })
    expect(init?.signal).toBeDefined()
    expect(init?.headers).toEqual({
      Authorization: `Bearer ${TEST_KEY}`,
      'Content-Type': 'application/json',
    })

    expect(sentEmail(fetchMock)).toMatchObject({
      from: 'Personal Site Local <onboarding@resend.dev>',
      to: ['owner@example.com'],
      reply_to: 'ada@example.com',
      subject: 'New message from Ada Lovelace via your website',
    })
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('reports "failed" when Resend refuses the email, and logs one short redacted line', async () => {
    const keyLike = ['re', 'abc123'].join('_')
    const fetchMock = fakeFetch(
      () =>
        new Response(
          JSON.stringify({
            statusCode: 403,
            name: 'validation_error',
            message: `You can only send testing emails to your own email address (owner@example.com).\r\nKey ${keyLike}`,
          }),
          { status: 403 },
        ),
    )

    await expect(sendContactAlert({ message, env, fetchImpl: fetchMock })).resolves.toEqual({
      status: 'failed',
    })

    expect(consoleError).toHaveBeenCalledTimes(1)
    const line = String(consoleError.mock.calls[0][0])
    expect(line).toMatch(/^\[contact\] Email not sent: Resend answered 403 validation_error - /)
    expect(line).not.toContain(message.message)
    expect(line).not.toContain('owner@example.com')
    expect(line).not.toContain(message.email)
    expect(line).not.toContain(keyLike)
    expect(line).not.toContain(TEST_KEY)
    expect(line).not.toMatch(/[\r\n]/)
    expect(line.length).toBeLessThan(260)
  })

  it('reports "failed" for an error page that is not JSON', async () => {
    const fetchMock = fakeFetch(() => new Response('<html>Bad gateway</html>', { status: 502 }))

    await expect(sendContactAlert({ message, env, fetchImpl: fetchMock })).resolves.toEqual({
      status: 'failed',
    })
    expect(String(consoleError.mock.calls[0][0])).toBe(
      '[contact] Email not sent: Resend answered 502',
    )
  })

  it('reports "failed" when the network fails', async () => {
    const fetchMock = fakeFetch(() => {
      throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } })
    })

    await expect(sendContactAlert({ message, env, fetchImpl: fetchMock })).resolves.toEqual({
      status: 'failed',
    })
    expect(String(consoleError.mock.calls[0][0])).toBe(
      '[contact] Email not sent: fetch failed (ENOTFOUND)',
    )
  })

  it('gives up after the timeout and reports "failed"', async () => {
    const fetchMock = neverAnswers()

    await expect(
      sendContactAlert({ message, env, fetchImpl: fetchMock, timeoutMs: 20 }),
    ).resolves.toEqual({ status: 'failed' })

    expect(String(consoleError.mock.calls[0][0])).toBe(
      '[contact] Email not sent: no answer from Resend after 0.02 s',
    )
  })

  it('waits about 10 seconds by default before giving up', async () => {
    vi.useFakeTimers()
    try {
      const fetchMock = neverAnswers()
      const result = sendContactAlert({ message, env, fetchImpl: fetchMock })

      await vi.advanceTimersByTimeAsync(9_999)
      expect(consoleError).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(1)
      await expect(result).resolves.toEqual({ status: 'failed' })
      expect(String(consoleError.mock.calls[0][0])).toContain('no answer from Resend after 10 s')
    } finally {
      vi.useRealTimers()
    }
  })

  it('reports "not-configured" and sends nothing without RESEND_API_KEY', async () => {
    for (const value of [undefined, '', '   ']) {
      const fetchMock = fakeFetch(accepted)
      const result = await sendContactAlert({
        message,
        env: { ...env, RESEND_API_KEY: value },
        fetchImpl: fetchMock,
      })

      expect(result).toEqual({ status: 'not-configured' })
      expect(fetchMock).not.toHaveBeenCalled()
    }
    expect(String(consoleWarn.mock.calls[0][0])).toBe(
      '[contact] The contact form is not set up: RESEND_API_KEY is not set.',
    )
  })

  it('reports "not-configured" and sends nothing without a valid CONTACT_NOTIFY_EMAIL', async () => {
    for (const value of [undefined, '', 'not an email']) {
      const fetchMock = fakeFetch(accepted)
      const result = await sendContactAlert({
        message,
        env: { ...env, CONTACT_NOTIFY_EMAIL: value },
        fetchImpl: fetchMock,
      })

      expect(result).toEqual({ status: 'not-configured' })
      expect(fetchMock).not.toHaveBeenCalled()
    }
    const warnings = consoleWarn.mock.calls.map(([line]) => String(line))
    expect(warnings).toEqual([
      '[contact] The contact form is not set up: CONTACT_NOTIFY_EMAIL is not set.',
      '[contact] The contact form is not set up: CONTACT_NOTIFY_EMAIL is not set.',
      '[contact] The contact form is not set up: CONTACT_NOTIFY_EMAIL is not a valid email address.',
    ])
  })

  it('names every missing setting, never their values', () => {
    expect(getContactAlertConfig({})).toBeNull()
    expect(String(consoleWarn.mock.calls[0][0])).toBe(
      '[contact] The contact form is not set up: RESEND_API_KEY is not set, CONTACT_NOTIFY_EMAIL is not set.',
    )

    expect(getContactAlertConfig(env)).toEqual({
      apiKey: TEST_KEY,
      to: 'owner@example.com',
      from: 'Personal Site Local <onboarding@resend.dev>',
    })
  })

  it('uses the sender name of the environment it runs in', async () => {
    const cases: Array<[Record<string, string>, string]> = [
      [{ VERCEL_ENV: '' }, 'Personal Site Local <onboarding@resend.dev>'],
      [{ VERCEL_ENV: 'development' }, 'Personal Site Local <onboarding@resend.dev>'],
      [{ VERCEL_ENV: 'preview' }, 'Personal Site Preview <onboarding@resend.dev>'],
      [{ VERCEL_ENV: 'production' }, 'Job Query - Personal Site <onboarding@resend.dev>'],
      [
        { VERCEL_ENV: 'production', EMAIL_FROM: '"Deo" <hello@example.com>' },
        'Deo <hello@example.com>',
      ],
    ]

    for (const [overrides, expectedFrom] of cases) {
      const fetchMock = fakeFetch(accepted)
      await sendContactAlert({ message, env: { ...env, ...overrides }, fetchImpl: fetchMock })
      expect(sentEmail(fetchMock).from).toBe(expectedFrom)
    }
  })

  it('never throws, even when fetch itself throws synchronously', async () => {
    const fetchMock = vi.fn(() => {
      throw new Error('unexpected')
    }) as unknown as typeof fetch

    await expect(sendContactAlert({ message, env, fetchImpl: fetchMock })).resolves.toEqual({
      status: 'failed',
    })
  })
})

describe('alert email content', () => {
  const from = 'Personal Site Local <onboarding@resend.dev>'

  it('has the name, email and message in both versions, and no link of any kind', () => {
    const email = buildContactAlertEmail({ message, to: 'owner@example.com', from })

    for (const body of [email.text, email.html]) {
      expect(body).toContain('Ada Lovelace')
      expect(body).toContain('ada@example.com')
      expect(body).toContain(message.message)
      expect(body).not.toMatch(/https?:\/\//)
      expect(body).not.toMatch(/<a\b|href=/i)
      expect(body.toLowerCase()).not.toContain('admin')
    }
    expect(email.text).toContain('Name: Ada Lovelace')
    expect(email.text).toContain('Email: ada@example.com')
  })

  it('strips header-injection characters from from, to, reply-to and subject', () => {
    const email = buildContactAlertEmail({
      message: {
        name: 'Ada\r\nBcc: victim@example.com',
        email: 'ada@example.com\nBcc: victim@example.com',
        message: 'Line one\r\nLine two',
      },
      to: 'owner@example.com\r\nCc: other@example.com',
      from: 'Site\r\nBcc: x <onboarding@resend.dev>',
    })

    for (const header of [email.from, ...email.to, email.reply_to, email.subject]) {
      expect(header).not.toMatch(/[\r\n\u0085\u2028\u2029]/)
    }
    expect(email.subject).toBe('New message from Ada Bcc: victim@example.com via your website')
    // Line breaks are kept in the message body, where they are harmless.
    expect(email.text).toContain('Line one\r\nLine two')
  })

  it('escapes everything the visitor wrote in the HTML version', () => {
    const email = buildContactAlertEmail({
      message: {
        name: '<b>Ada</b>',
        email: 'ada@example.com',
        message: '<script>alert("x")</script> & <a href="https://evil.example">click</a>',
      },
      to: 'owner@example.com',
      from,
    })

    expect(email.html).not.toContain('<script>')
    expect(email.html).not.toContain('<b>Ada</b>')
    expect(email.html).not.toContain('<a href')
    expect(email.html).toContain('&lt;b&gt;Ada&lt;/b&gt;')
    expect(email.html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &lt;a')
  })

  it('has small helpers that do what they say', () => {
    expect(stripLineBreaks(' a\r\nb\u2028c ')).toBe('a b c')
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    )
  })

  it('describes send errors briefly, on one line, without addresses or keys', () => {
    const keyLike = ['re', 'abc123'].join('_')
    const text = describeSendError(new Error(`Bad\nrequest for a@b.co with ${keyLike}`))
    expect(text).toBe('Bad request for [email] with [key]')
    expect(describeSendError(new Error('x'.repeat(500)))).toHaveLength(200)
    expect(describeSendError('not an error')).toBe('unknown error')
  })
})
