import { describe, expect, it } from 'vitest'

import { createRateLimiter, getClientIp } from '@/lib/rate-limit'

describe('rate limiter', () => {
  it('allows up to the limit, then blocks until the window passes', () => {
    let now = 0
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: () => now })

    expect(limiter.check('a')).toBe(true)
    expect(limiter.check('a')).toBe(true)
    expect(limiter.check('a')).toBe(false)
    expect(limiter.check('b')).toBe(true)

    now = 1001
    expect(limiter.check('a')).toBe(true)
  })

  it('keeps the number of tracked visitors bounded', () => {
    let now = 0
    const limiter = createRateLimiter({ limit: 1, windowMs: 10_000, maxKeys: 3, now: () => now })

    for (const key of ['a', 'b', 'c', 'd', 'e']) {
      now += 1
      expect(limiter.check(key)).toBe(true)
    }
    // "a" was dropped to make room, so it is allowed again; "e" is still tracked.
    expect(limiter.check('a')).toBe(true)
    expect(limiter.check('e')).toBe(false)
  })

  it('reads the client IP from proxy headers', () => {
    expect(getClientIp(new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' }))).toBe(
      '203.0.113.5',
    )
    expect(getClientIp(new Headers({ 'x-real-ip': '198.51.100.7' }))).toBe('198.51.100.7')
    expect(getClientIp(new Headers())).toBe('unknown')
  })
})
