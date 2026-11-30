import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
  type MockInstance,
} from 'vitest'

import { CONTACT_MESSAGES, INITIAL_CONTACT_STATE } from '@/lib/contact-form-state'
import { CONTACT_ERRORS } from '@/lib/contact-validation'

let clientIp = '203.0.113.1'
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': clientIp }),
}))

// The contact form must never load Payload or its config: a message is only emailed, and
// loading Payload would connect to (and wake) the database. These mocks record any attempt.
const loaded = vi.hoisted(() => ({ payload: false, config: false }))
vi.mock('payload', () => {
  loaded.payload = true
  return { getPayload: vi.fn() }
})
vi.mock('@payload-config', () => {
  loaded.config = true
  return { default: {} }
})

const { submitContactMessage } = await import('@/app/(frontend)/actions')

type FetchArgs = Parameters<typeof fetch>

// Every test replaces `fetch`, so nothing ever reaches Resend or the network.
let fetchMock: Mock<(...args: FetchArgs) => Promise<Response>>

function answerWith(answer: (init?: RequestInit) => Promise<Response> | Response) {
  fetchMock = vi.fn(async (_input: FetchArgs[0], init?: RequestInit) => answer(init))
  vi.stubGlobal('fetch', fetchMock)
}

const accepted = () => new Response(JSON.stringify({ id: 'email-1' }), { status: 200 })

function form(values: Record<string, string>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

const valid = {
  name: 'Ada',
  email: 'ada@example.com',
  message: 'Hello, I would like to discuss a project.',
}

let consoleError: MockInstance<typeof console.error>
let consoleWarn: MockInstance<typeof console.warn>

beforeEach(() => {
  // Pin every variable the action reads, so values from a local .env never leak into a test.
  vi.stubEnv('RESEND_API_KEY', 'test-key-not-real')
  vi.stubEnv('CONTACT_NOTIFY_EMAIL', 'owner@example.com')
  vi.stubEnv('EMAIL_FROM', '')
  vi.stubEnv('VERCEL_ENV', '')
  answerWith(accepted)
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  consoleError.mockRestore()
  consoleWarn.mockRestore()
})

describe('contact server action', () => {
  it('emails the message to the site owner and shows "Message sent"', async () => {
    clientIp = '203.0.113.20'

    const result = await submitContactMessage(INITIAL_CONTACT_STATE, form(valid))

    expect(result).toEqual({ status: 'success' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.resend.com/emails')
    expect(JSON.parse(String(init?.body))).toMatchObject({
      from: 'Personal Site Local <onboarding@resend.dev>',
      to: ['owner@example.com'],
      reply_to: valid.email,
      subject: 'New message from Ada via your website',
    })
  })

  it('shows an error, never success, when Resend refuses the email', async () => {
    clientIp = '203.0.113.21'
    answerWith(
      () =>
        new Response(
          JSON.stringify({
            statusCode: 401,
            name: 'invalid_api_key',
            message: 'API key is invalid',
          }),
          { status: 401 },
        ),
    )

    const result = await submitContactMessage(INITIAL_CONTACT_STATE, form(valid))

    expect(result).toEqual({ status: 'error', message: CONTACT_MESSAGES.error })
    expect(consoleError).toHaveBeenCalledTimes(1)
    const line = String(consoleError.mock.calls[0][0])
    expect(line).toBe(
      '[contact] Email not sent: Resend answered 401 invalid_api_key - API key is invalid',
    )
    expect(line).not.toContain(valid.message)
    expect(line).not.toContain(valid.email)
  })

  it('shows an error when the network fails', async () => {
    clientIp = '203.0.113.22'
    answerWith(() => {
      throw new TypeError('fetch failed')
    })

    const result = await submitContactMessage(INITIAL_CONTACT_STATE, form(valid))
    expect(result).toEqual({ status: 'error', message: CONTACT_MESSAGES.error })
  })

  it('shows an error when Resend does not answer within 10 seconds', async () => {
    clientIp = '203.0.113.23'
    vi.useFakeTimers()
    answerWith(
      (init) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        }),
    )

    const pending = submitContactMessage(INITIAL_CONTACT_STATE, form(valid))
    await vi.advanceTimersByTimeAsync(10_000)

    await expect(pending).resolves.toEqual({ status: 'error', message: CONTACT_MESSAGES.error })
    expect(String(consoleError.mock.calls[0][0])).toContain('no answer from Resend after 10 s')
  })

  it('answers "not configured" and sends nothing without RESEND_API_KEY', async () => {
    clientIp = '203.0.113.24'
    vi.stubEnv('RESEND_API_KEY', '')

    const result = await submitContactMessage(INITIAL_CONTACT_STATE, form(valid))

    expect(result).toEqual({ status: 'not-configured', message: CONTACT_MESSAGES.notConfigured })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('answers "not configured" and sends nothing without CONTACT_NOTIFY_EMAIL', async () => {
    clientIp = '203.0.113.25'
    vi.stubEnv('CONTACT_NOTIFY_EMAIL', '')

    const result = await submitContactMessage(INITIAL_CONTACT_STATE, form(valid))

    expect(result).toEqual({ status: 'not-configured', message: CONTACT_MESSAGES.notConfigured })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('silently accepts honeypot submissions without sending anything', async () => {
    clientIp = '203.0.113.10'
    const result = await submitContactMessage(
      INITIAL_CONTACT_STATE,
      form({ ...valid, website: 'spam.example' }),
    )

    expect(result).toEqual({ status: 'success' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('validates on the server, whatever the browser sent, and sends nothing invalid', async () => {
    clientIp = '203.0.113.11'
    const result = await submitContactMessage(
      INITIAL_CONTACT_STATE,
      form({ name: '', email: 'x', message: 'short' }),
    )

    expect(result).toEqual({
      status: 'invalid',
      errors: {
        name: CONTACT_ERRORS.nameRequired,
        email: CONTACT_ERRORS.emailInvalid,
        message: CONTACT_ERRORS.messageTooShort,
      },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rate-limits repeated submissions from the same visitor', async () => {
    clientIp = '203.0.113.13'
    const statuses = []
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await submitContactMessage(INITIAL_CONTACT_STATE, form(valid))).status)
    }

    expect(statuses).toEqual([
      'success',
      'success',
      'success',
      'success',
      'success',
      'rate-limited',
    ])
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })

  it('never loads Payload or its config, so a message never touches the database', () => {
    expect(loaded).toEqual({ payload: false, config: false })
  })
})
