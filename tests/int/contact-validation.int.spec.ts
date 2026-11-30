import { describe, expect, it } from 'vitest'

import {
  CONTACT_ERRORS,
  describeErrorCount,
  validateContactField,
  validateContactInput,
} from '@/lib/contact-validation'

const valid = {
  name: 'Ada Lovelace',
  email: 'Ada@Example.com',
  message: 'I would like to talk about a frontend role.',
}

describe('contact form validation', () => {
  it('accepts valid input and normalizes it', () => {
    const result = validateContactInput({ ...valid, name: '  Ada Lovelace  ' })
    expect(result).toEqual({
      ok: true,
      data: { name: 'Ada Lovelace', email: 'ada@example.com', message: valid.message },
    })
  })

  it('reports every invalid field with the design messages', () => {
    const result = validateContactInput({ name: ' ', email: 'not-an-email', message: 'Too short' })
    expect(result).toEqual({
      ok: false,
      errors: {
        name: CONTACT_ERRORS.nameRequired,
        email: CONTACT_ERRORS.emailInvalid,
        message: CONTACT_ERRORS.messageTooShort,
      },
    })
  })

  it('rejects values that are too long', () => {
    expect(validateContactField('name', 'x'.repeat(101))).toBe(CONTACT_ERRORS.nameTooLong)
    expect(validateContactField('message', 'x'.repeat(5001))).toBe(CONTACT_ERRORS.messageTooLong)
    expect(validateContactField('email', `${'a'.repeat(250)}@b.co`)).toBe(
      CONTACT_ERRORS.emailInvalid,
    )
  })

  it('treats non-string input (e.g. a tampered request) as empty', () => {
    expect(validateContactField('name', 42)).toBe(CONTACT_ERRORS.nameRequired)
    expect(validateContactField('email', null)).toBe(CONTACT_ERRORS.emailInvalid)
  })

  it('strips control characters but keeps line breaks', () => {
    const result = validateContactInput({
      ...valid,
      message: 'Hello\u0000 there,\nthis is a longer message.',
    })
    expect(result.ok && result.data.message).toBe('Hello there,\nthis is a longer message.')
  })

  it('describes the number of fields to fix', () => {
    expect(describeErrorCount(2)).toBe('Please fix 2 fields before sending.')
    expect(describeErrorCount(1)).toBe('Please fix 1 field before sending.')
  })
})
