import { describe, expect, it } from 'vitest'

import {
  formatDateRange,
  formatIndex,
  formatMonthYear,
  joinWithDots,
  keepDotsOnLine,
  pluralize,
  splitProfilePath,
  toDisplayUrl,
  toSafeExternalUrl,
} from '@/lib/format'
import { getRowLabelText } from '@/lib/row-label-text'

describe('format helpers', () => {
  it('formats month-only dates in UTC, so time zones never shift the month', () => {
    // The admin date picker stores month-only dates at 12:00 UTC.
    expect(formatMonthYear('2026-07-01T12:00:00.000Z')).toBe('Jul 2026')
    expect(formatMonthYear('2021-04-01T00:00:00.000Z')).toBe('Apr 2021')
    expect(formatMonthYear('not a date')).toBe('')
    expect(formatMonthYear(null)).toBe('')
  })

  it('formats a date range with "Present" for current roles', () => {
    expect(formatDateRange('2026-07-01T12:00:00.000Z', null, true)).toBe('Jul 2026 — Present')
    expect(formatDateRange('2021-04-01T12:00:00.000Z', '2026-07-01T12:00:00.000Z', false)).toBe(
      'Apr 2021 — Jul 2026',
    )
    expect(formatDateRange('2021-04-01T12:00:00.000Z', '2026-07-01T12:00:00.000Z', true)).toBe(
      'Apr 2021 — Present',
    )
  })

  it('pads indexes and pluralizes counts', () => {
    expect(formatIndex(1)).toBe('01')
    expect(formatIndex(12)).toBe('12')
    expect(pluralize(10, 'skill')).toBe('10 skills')
    expect(pluralize(1, 'skill')).toBe('1 skill')
  })

  it('shortens URLs for display', () => {
    expect(toDisplayUrl('https://www.linkedin.com/in/deoco/')).toBe('linkedin.com/in/deoco')
  })

  it('joins only the non-empty parts', () => {
    expect(joinWithDots('Remote', null, ' Part-time ')).toBe('Remote · Part-time')
    expect(joinWithDots(undefined, '')).toBe('')
  })

  it('keeps each " · " on the line before it, so no wrapped line starts with the dot', () => {
    expect(keepDotsOnLine('Senior Frontend Engineer · Gravstein Norge')).toBe(
      'Senior Frontend Engineer · Gravstein Norge',
    )
    expect(keepDotsOnLine('Remote · Full-time · EU')).toBe('Remote · Full-time · EU')
    expect(keepDotsOnLine('No separator')).toBe('No separator')
    expect(keepDotsOnLine('')).toBe('')
  })

  it('splits a profile address before its handle, so only that point can break', () => {
    expect(splitProfilePath('linkedin.com/in/your-name')).toEqual({
      prefix: 'linkedin.com/in/',
      handle: 'your-name',
    })
    expect(splitProfilePath('linkedin.com/in/your-name/')).toEqual({
      prefix: 'linkedin.com/in/',
      handle: 'your-name/',
    })
    expect(splitProfilePath('your-name')).toEqual({ prefix: '', handle: 'your-name' })
    expect(splitProfilePath('')).toEqual({ prefix: '', handle: '' })
  })

  it('accepts only http(s) links from the CMS', () => {
    expect(toSafeExternalUrl('https://example.com/a')).toBe('https://example.com/a')
    expect(toSafeExternalUrl('javascript:alert(1)')).toBeNull()
    expect(toSafeExternalUrl('data:text/html,hi')).toBeNull()
    expect(toSafeExternalUrl('not a url')).toBeNull()
    expect(toSafeExternalUrl('')).toBeNull()
  })

  it('builds readable admin row labels', () => {
    expect(getRowLabelText({ value: '9+', label: 'Years building web platforms' })).toBe(
      '9+ · Years building web platforms',
    )
    expect(getRowLabelText({ title: 'Frontend' })).toBe('Frontend')
    expect(getRowLabelText({ text: 'x'.repeat(100) })).toHaveLength(70)
    expect(getRowLabelText(undefined)).toBe('')
  })
})
