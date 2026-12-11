import type { Field } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { contactDetailFields } from '@/fields/contact-details'
import { ContactSection } from '@/globals/ContactSection'
import {
  CONTACT_DETAIL_LIMITS,
  EMAIL_MESSAGE,
  LINKEDIN_MESSAGE,
  PRIVATE_DETAILS_MESSAGE,
  hasTooManyDigits,
  toSafeDetailText,
  toSafeEmail,
  toSafeLinkedinUrl,
} from '@/lib/contact-details'
import { toSiteContent, type ContentDocs } from '@/lib/content-mapper'
import { buildFallbackDocs } from '@/lib/dev-fallback'

afterEach(() => {
  vi.unstubAllEnvs()
})

/** Every named field, including those inside rows, tabs and arrays. */
function namedFields(fields: Field[]): Array<Field & { name: string }> {
  return fields.flatMap((field) => {
    const own = 'name' in field ? [field as Field & { name: string }] : []
    const nested =
      'fields' in field
        ? namedFields(field.fields)
        : 'tabs' in field
          ? field.tabs.flatMap((tab) => namedFields(tab.fields))
          : []
    return [...own, ...nested]
  })
}

// Payload's own messages come back as translation keys, so tests can tell them apart.
const req = { payload: { config: {}, collections: {} }, t: (key: string) => key }

/** Runs a Contact details field's `validate` the way Payload does on the server. */
function validate(name: string, value: string | null | undefined) {
  const field = namedFields(contactDetailFields).find((candidate) => candidate.name === name)
  if (!field || !('validate' in field) || !field.validate) throw new Error(`No validate: ${name}`)
  const run = field.validate as (value: unknown, options: unknown) => string | true
  return run(value, { ...field, req })
}

describe('contact detail checks', () => {
  describe('email', () => {
    it.each(['name@example.com', 'first.last+tag@mail.example.co.uk', 'a_b-c%d@x-y.io'])(
      'accepts %s',
      (value) => {
        expect(toSafeEmail(value)).toBe(value)
        expect(validate('email', value)).toBe(true)
      },
    )

    it.each([
      'name@example.com?subject=hello',
      'name@example.com&body=hello',
      'name@example.com\nBcc: other@example.com',
      'name@example.com%0ABcc:other@example.com',
      'name @example.com',
      '"name"@example.com',
      '<name@example.com>',
      'mailto:name@example.com',
      'name@localhost',
      `${'a'.repeat(250)}@example.com`,
    ])('refuses %j', (value) => {
      expect(toSafeEmail(value)).toBeNull()
      expect(validate('email', value)).not.toBe(true)
    })

    it('is required, and explains the stricter rule', () => {
      expect(validate('email', '')).toBe('validation:emailAddress')
      expect(validate('email', 'name@example.com?subject=hi')).toBe('validation:emailAddress')
      // These pass Payload's own email check, but `?`, `=` and `&` could add mailto: headers.
      expect(validate('email', 'name?subject=hi@example.com')).toBe(EMAIL_MESSAGE)
      expect(validate('email', 'name&co@example.com')).toBe(EMAIL_MESSAGE)
    })
  })

  describe('LinkedIn', () => {
    it.each([
      ['https://www.linkedin.com/in/deoco', 'https://www.linkedin.com/in/deoco'],
      ['  https://linkedin.com/in/deoco/  ', 'https://linkedin.com/in/deoco/'],
      [
        'https://ph.linkedin.com/in/deoco?trk=profile',
        'https://ph.linkedin.com/in/deoco?trk=profile',
      ],
      ['https://WWW.LinkedIn.com/in/deoco', 'https://www.linkedin.com/in/deoco'],
      ['https://www.linkedin.com:443/in/deoco', 'https://www.linkedin.com/in/deoco'],
    ])('accepts %s', (value, normalized) => {
      expect(toSafeLinkedinUrl(value)).toBe(normalized)
      expect(validate('linkedinUrl', value)).toBe(true)
    })

    it.each([
      'javascript:alert(1)',
      'JavaScript://www.linkedin.com/%0Aalert(1)',
      'data:text/html,<script>alert(1)</script>',
      'http://www.linkedin.com/in/deoco',
      'https://user:pw@www.linkedin.com/in/deoco',
      'https://user@www.linkedin.com/in/deoco',
      'https://www.linkedin.com:8443/in/deoco',
      'https://linkedin.com.example.com/in/deoco',
      'https://example.com/linkedin.com/in/deoco',
      'https://example.com\\@www.linkedin.com/in/deoco',
      'https://notlinkedin.com/in/deoco',
      'https://www.linkedin.com.',
      'https://www.linkedin.com',
      'https://www.linkedin.com/',
      'www.linkedin.com/in/deoco',
      'not a url',
    ])('refuses %j', (value) => {
      expect(toSafeLinkedinUrl(value)).toBeNull()
      expect(validate('linkedinUrl', value)).toBe(LINKEDIN_MESSAGE)
    })

    it('is optional', () => {
      expect(toSafeLinkedinUrl('')).toBeNull()
      expect(validate('linkedinUrl', '')).toBe(true)
      expect(validate('linkedinUrl', null)).toBe(true)
    })
  })

  describe('location, time zone and availability', () => {
    it.each([
      ['location', 'Central Luzon, Philippines'],
      ['timezone', 'UTC+8'],
      ['timezone', 'UTC+08:00'],
      ['availability', 'US business hours'],
      ['availability', 'Mon–Fri, 9–5 PHT'],
    ])('accepts %s %j', (name, value) => {
      expect(hasTooManyDigits(value)).toBe(false)
      expect(validate(name, value)).toBe(true)
    })

    it.each([
      ['location', '1600 Pennsylvania Ave NW, 20500'],
      ['location', 'Call +63 912 345 6789'],
      ['timezone', '0917 123 4567'],
      ['availability', 'Call 555-0123 anytime'],
      ['availability', '12345'],
    ])('refuses a phone number or street address in %s: %j', (name, value) => {
      expect(hasTooManyDigits(value)).toBe(true)
      expect(validate(name, value)).toBe(PRIVATE_DETAILS_MESSAGE)
    })

    it('enforces the length limits', () => {
      expect(CONTACT_DETAIL_LIMITS).toMatchObject({
        location: 80,
        timezone: 20,
        availability: 60,
        label: 30,
      })
      for (const name of ['location', 'timezone', 'availability'] as const) {
        const limit = CONTACT_DETAIL_LIMITS[name]
        expect(validate(name, 'a'.repeat(limit))).toBe(true)
        expect(validate(name, 'a'.repeat(limit + 1))).toBe('validation:shorterThanMax')
        expect(toSafeDetailText('a'.repeat(limit + 1), limit)).toBe('')
      }

      // The contact rows' label (the client time-zone stops have a "label" too).
      const methods = namedFields(ContactSection.fields).find((field) => field.name === 'methods')
      const label = namedFields([methods!]).find((field) => field.name === 'label')
      expect(label).toMatchObject({ type: 'text', required: true, maxLength: 30 })
    })

    it('requires location and availability, but not the time zone', () => {
      expect(validate('location', '')).toBe('validation:required')
      expect(validate('availability', '')).toBe('validation:required')
      expect(validate('timezone', '')).toBe(true)
      expect(validate('timezone', null)).toBe(true)
    })
  })
})

describe('contact details on the page', () => {
  function docsWith(details: Partial<ContentDocs['contactSection']>): ContentDocs {
    vi.stubEnv('SEED_ASSETS_DIR', '')
    const docs = buildFallbackDocs()
    docs.contactSection = { ...docs.contactSection, ...details }
    return docs
  }

  const rows = (docs: ContentDocs) =>
    toSiteContent(docs).contact.methods.map((method) => [method.kind, method.value, method.href])

  /** The home stop's line on the About me time-zone line, or null while the line is hidden. */
  const homeZone = (content: ReturnType<typeof toSiteContent>) =>
    content.about.timeZones.find((stop) => stop.isHome)?.zoneName ?? null

  it('reads every value from Contact section → Contact details', () => {
    const content = toSiteContent(
      docsWith({
        email: 'hello@example.com',
        linkedinUrl: 'https://www.linkedin.com/in/someone/',
        location: 'Manila, Philippines',
        timezone: 'UTC+8',
        availability: 'EU mornings',
      }),
    )

    // The hero and the time-zone line show the availability as written
    expect(content.site.availability).toBe('EU mornings')
    expect(homeZone(content)).toBe('UTC+8 · EU mornings')
    // About facts that pull location and availability
    expect(content.about.facts.slice(0, 2)).toEqual([
      { label: 'Location', value: 'Manila, Philippines (UTC+8)', hideOnMobile: false },
      { label: 'Availability', value: 'EU mornings', hideOnMobile: false },
    ])
    // Footer
    expect(content.site.footer.tagline).toBe(
      'Senior Frontend Engineer · Manila, Philippines (UTC+8)',
    )
    // The testimonials' LinkedIn pill
    expect(content.site.email).toBe('hello@example.com')
    expect(content.site.linkedin).toEqual({
      url: 'https://www.linkedin.com/in/someone/',
      label: 'linkedin.com/in/someone',
    })
    // Contact rows
    expect(content.contact.methods).toEqual([
      {
        kind: 'email',
        label: 'Email',
        value: 'hello@example.com',
        href: 'mailto:hello@example.com',
        isExternal: false,
      },
      {
        kind: 'linkedin',
        label: 'LinkedIn',
        value: 'linkedin.com/in/someone',
        href: 'https://www.linkedin.com/in/someone/',
        isExternal: true,
      },
      {
        kind: 'location',
        label: 'Location',
        value: 'Manila, Philippines (UTC+8)',
        href: null,
        isExternal: false,
      },
      {
        kind: 'availability',
        label: 'Availability',
        value: 'EU mornings',
        href: null,
        isExternal: false,
      },
    ])
  })

  it('hides an unsafe email or LinkedIn address everywhere', () => {
    const docs = docsWith({
      email: 'hello@example.com?bcc=other@example.com',
      linkedinUrl: 'javascript:alert(1)',
    })
    const content = toSiteContent(docs)

    expect(content.site.email).toBe('')
    expect(content.site.linkedin).toBeNull()
    expect(rows(docs).map(([kind]) => kind)).toEqual(['location', 'availability'])
    expect(content.site.availability).toBe('Working with teams worldwide, across time zones')
    expect(content.testimonials.link).toBeNull()

    expect(
      toSiteContent(docsWith({ linkedinUrl: 'http://www.linkedin.com/in/deoco' })).site.linkedin,
    ).toBeNull()
  })

  it('hides a location or availability that looks like a phone number or address', () => {
    const docs = docsWith({
      email: 'hello@example.com',
      location: '12 Main Street, 2000 Sydney',
      availability: 'Call +63 912 345 6789',
    })
    const content = toSiteContent(docs)

    expect(rows(docs).map(([kind]) => kind)).toEqual(['email', 'linkedin'])
    expect(content.site.availability).toBe('')
    // Without a location, the time-zone line has no home stop, so it is hidden.
    expect(homeZone(content)).toBeNull()
    expect(content.site.footer.tagline).toBe('Senior Frontend Engineer')
    expect(content.about.facts.map((fact) => fact.label)).not.toContain('Location')
    expect(content.about.facts.map((fact) => fact.label)).not.toContain('Availability')
  })

  it('hides values over the length limit and drops the time zone without a location', () => {
    const docs = docsWith({
      email: 'hello@example.com',
      location: '',
      availability: 'a'.repeat(61),
      timezone: 'UTC+8',
    })
    const content = toSiteContent(docs)

    expect(rows(docs).map(([kind]) => kind)).toEqual(['email', 'linkedin'])
    expect(content.site.availability).toBe('')
    expect(homeZone(content)).toBeNull()
    expect(content.site.locationLine).toBe('')
    expect(content.site.footer.tagline).toBe('Senior Frontend Engineer')
  })

  it('shows nothing before the details are filled in', () => {
    const docs = docsWith({
      email: null,
      linkedinUrl: null,
      location: null,
      timezone: null,
      availability: null,
    } as unknown as Partial<ContentDocs['contactSection']>)
    const content = toSiteContent(docs)

    expect(content.contact.methods).toEqual([])
    expect(content.site.email).toBe('')
    expect(content.site.availability).toBe('')
    expect(homeZone(content)).toBeNull()
  })
})
