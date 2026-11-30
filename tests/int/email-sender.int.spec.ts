import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'

import { emailAdapter } from '@/lib/email'
import {
  DEFAULT_SENDER_ADDRESS,
  SENDER_NAMES,
  formatSender,
  getSenderEnvironment,
  resolveEmailSender,
} from '@/lib/email-sender'

// No real key is used: the adapter is only created, never asked to send.
const TEST_KEY = 'test-key-not-real'

let consoleWarn: MockInstance<typeof console.warn>

beforeEach(() => {
  consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  consoleWarn.mockRestore()
})

describe('sender name by environment', () => {
  it('has the agreed names and Resend’s test address', () => {
    expect(SENDER_NAMES).toEqual({
      production: 'Job Query - Personal Site',
      preview: 'Personal Site Preview',
      local: 'Personal Site Local',
    })
    expect(DEFAULT_SENDER_ADDRESS).toBe('onboarding@resend.dev')
  })

  it('reads the environment from VERCEL_ENV; anything else is local', () => {
    expect(getSenderEnvironment({ VERCEL_ENV: 'production' })).toBe('production')
    expect(getSenderEnvironment({ VERCEL_ENV: 'preview' })).toBe('preview')
    expect(getSenderEnvironment({ VERCEL_ENV: 'development' })).toBe('local')
    expect(getSenderEnvironment({ VERCEL_ENV: '' })).toBe('local')
    expect(getSenderEnvironment({})).toBe('local')
  })

  it('uses this environment’s name at Resend’s test address when EMAIL_FROM is not set', () => {
    expect(resolveEmailSender({})).toEqual({
      name: 'Personal Site Local',
      address: 'onboarding@resend.dev',
    })
    expect(resolveEmailSender({ VERCEL_ENV: 'preview', EMAIL_FROM: '  ' })).toEqual({
      name: 'Personal Site Preview',
      address: 'onboarding@resend.dev',
    })
    expect(formatSender(resolveEmailSender({ VERCEL_ENV: 'production' }))).toBe(
      'Job Query - Personal Site <onboarding@resend.dev>',
    )
  })
})

describe('EMAIL_FROM override', () => {
  it('replaces the name and address when it has both', () => {
    for (const VERCEL_ENV of ['', 'preview', 'production']) {
      expect(resolveEmailSender({ VERCEL_ENV, EMAIL_FROM: '"Deo" <hello@example.com>' })).toEqual({
        name: 'Deo',
        address: 'hello@example.com',
      })
    }
  })

  it('replaces only the address when it is a bare address', () => {
    expect(
      resolveEmailSender({ VERCEL_ENV: 'production', EMAIL_FROM: 'hello@example.com' }),
    ).toEqual({ name: 'Job Query - Personal Site', address: 'hello@example.com' })
  })

  it('cannot inject headers through the name', () => {
    expect(resolveEmailSender({ EMAIL_FROM: 'Site\r\nBcc: x <hello@example.com>' })).toEqual({
      name: 'Site Bcc: x',
      address: 'hello@example.com',
    })
  })

  it('falls back to the environment’s sender when it is not a valid address', () => {
    expect(resolveEmailSender({ VERCEL_ENV: 'preview', EMAIL_FROM: 'not an address' })).toEqual({
      name: 'Personal Site Preview',
      address: 'onboarding@resend.dev',
    })
    expect(consoleWarn).toHaveBeenCalledTimes(1)
  })
})

describe('Payload email adapter (forgot-password and other Payload emails)', () => {
  it('is off without RESEND_API_KEY, so CI and local runs without a key send nothing', () => {
    expect(emailAdapter({})).toBeUndefined()
    expect(emailAdapter({ RESEND_API_KEY: '  ' })).toBeUndefined()
  })

  it('uses the same per-environment sender as the contact alerts', () => {
    const cases: Array<[Record<string, string>, string, string]> = [
      [{}, 'Personal Site Local', 'onboarding@resend.dev'],
      [{ VERCEL_ENV: 'preview' }, 'Personal Site Preview', 'onboarding@resend.dev'],
      [{ VERCEL_ENV: 'production' }, 'Job Query - Personal Site', 'onboarding@resend.dev'],
      [
        { VERCEL_ENV: 'production', EMAIL_FROM: 'Deo <hello@example.com>' },
        'Deo',
        'hello@example.com',
      ],
    ]

    for (const [env, name, address] of cases) {
      const adapter = emailAdapter({ RESEND_API_KEY: TEST_KEY, ...env })
      expect(adapter).toBeTypeOf('function')
      expect(adapter!({ payload: {} as never })).toMatchObject({
        name: 'resend-rest',
        defaultFromName: name,
        defaultFromAddress: address,
      })
    }
  })
})
