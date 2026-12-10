import { describe, expect, it } from 'vitest'

import { TIME_ZONE_MAX_LENGTH, toSafeTimeZone } from '@/lib/time-zones'

describe('time zones for the live clocks', () => {
  it('accepts IANA names, spelled the way Intl spells them', () => {
    expect(toSafeTimeZone('Asia/Manila')).toBe('Asia/Manila')
    expect(toSafeTimeZone(' america/new_york ')).toBe('America/New_York')
    expect(toSafeTimeZone('Europe/Oslo')).toBe('Europe/Oslo')
  })

  it('refuses anything Intl would throw on, so a bad value hides its clock', () => {
    for (const value of ['UTC+8', 'Mars/Base', 'Asia/Manila; DROP', '', '   ', null, undefined]) {
      expect(toSafeTimeZone(value)).toBeNull()
    }
    expect(toSafeTimeZone(`Asia/${'x'.repeat(TIME_ZONE_MAX_LENGTH)}`)).toBeNull()
  })
})
