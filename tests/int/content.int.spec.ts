import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { bioToLexical, bioToPlainText, getParagraphs } from '@/lib/bio'
import { toSiteContent, type ContentDocs } from '@/lib/content-mapper'
import { buildFallbackDocs } from '@/lib/dev-fallback'
import { isDevContentFallback } from '@/lib/runtime-mode'
import type { Media, Testimonial } from '@/payload-types'
import { APPROVED_BIO, MARQUEE_SKILLS } from '@/seed/content'
import { SEED_MEDIA } from '@/seed/media'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('development content fallback', () => {
  it('is used only in development without a database', () => {
    expect(isDevContentFallback({ NODE_ENV: 'development', DATABASE_URL: '' })).toBe(true)
    expect(isDevContentFallback({ NODE_ENV: 'development', DATABASE_URL: '   ' })).toBe(true)
    expect(
      isDevContentFallback({ NODE_ENV: 'development', DATABASE_URL: 'postgres://db/site' }),
    ).toBe(false)
    expect(isDevContentFallback({ NODE_ENV: 'production', DATABASE_URL: '' })).toBe(false)
    expect(isDevContentFallback({ NODE_ENV: 'test' })).toBe(false)
  })

  it('maps the seed content into everything the page needs', () => {
    vi.stubEnv('SEED_ASSETS_DIR', '')
    const content = toSiteContent(buildFallbackDocs())

    expect(content.site.displayName).toBe('Deo Co')
    expect(content.site.linkedin).toEqual({
      url: 'https://www.linkedin.com/in/deoco',
      label: 'linkedin.com/in/deoco',
    })
    expect(content.site.footer.copyright).toMatch(/^© \d{4} Deo Co · Earl Johndeo Rafael Co$/)
    expect(content.site.footer.tagline).toBe(
      'Senior Frontend Engineer · Central Luzon, Philippines (UTC+8)',
    )
    expect(content.site.clockTimeZone).toBe('Asia/Manila')

    // The menu pills in page order. The seed has no testimonials, so that pill is left out.
    expect(content.homeLabel).toBe('Home')
    expect(content.nav).toEqual([
      { id: 'about', label: 'About Me' },
      { id: 'experiences', label: 'Experiences' },
      { id: 'projects', label: 'Projects' },
      { id: 'resume', label: 'Resume' },
      { id: 'contact', label: 'Contact' },
    ])
    expect(content.about.label).toBe('About Me')
    expect(content.about.heading.title).toBe('Earl Johndeo Rafael Co')

    // The retired hero buttons, stats, badge and small headings are no longer read.
    expect(content.hero).not.toHaveProperty('stats')
    expect(content.hero).not.toHaveProperty('chapters')
    expect(content).not.toHaveProperty('doors')
    expect(content.site).not.toHaveProperty('badge')
    expect(content.about.funFacts).not.toHaveProperty('eyebrow')
    expect(content.resume.banner).not.toHaveProperty('eyebrow')
    expect(content.about.funFacts.items.map((fact) => fact.label)).toEqual([
      'Coding',
      'Riding',
      'Coffee lover',
      'Badminton',
      'Taekwondo',
      'Gaming',
    ])

    // Facts can pull location and availability from Contact section → Contact details.
    expect(content.about.facts.slice(0, 2)).toEqual([
      { label: 'Location', value: 'Central Luzon, Philippines (UTC+8)', hideOnMobile: false },
      {
        label: 'Availability',
        value: 'Working with teams worldwide, across time zones',
        hideOnMobile: false,
      },
    ])
    expect(content.about.facts[3].hideOnMobile).toBe(true)

    const [current, middle, last] = content.experience.entries
    expect(current).toMatchObject({
      dateRange: 'Jul 2026 — Present',
      meta: 'Remote · Part-time',
      company: 'Gravstein Norge',
      companyContext: 'Sweden – Norway',
      isCurrent: true,
      logo: null,
      logoIncludesName: false,
    })
    expect(middle.dateRange).toBe('Apr 2021 — Jul 2026')
    expect(last).toMatchObject({ dateRange: 'Apr 2017 — Feb 2021', meta: '', companyContext: '' })

    expect(content.resume.marqueeSkills).toEqual(MARQUEE_SKILLS)
    expect(content.resume.skillGroups[0]).toEqual({
      title: 'Frontend',
      skills: expect.arrayContaining(['React', 'Next.js']),
    })

    expect(content.contact.methods.map((method) => [method.kind, method.href])).toEqual([
      ['email', 'mailto:earljdeo@gmail.com'],
      ['linkedin', 'https://www.linkedin.com/in/deoco'],
      ['location', null],
      ['availability', null],
    ])
  })

  it('shows no images and hides the résumé download when SEED_ASSETS_DIR is missing', () => {
    vi.stubEnv('SEED_ASSETS_DIR', '')
    const content = toSiteContent(buildFallbackDocs())

    expect(content.hero.portrait).toBeNull()
    expect(content.projects.items.every((project) => project.logo === null)).toBe(true)
    expect(content.resumeDownload).toBeNull()
  })

  it('launches with the "Now" line from the title, and without the form privacy note', () => {
    vi.stubEnv('SEED_ASSETS_DIR', '')
    const content = toSiteContent(buildFallbackDocs())

    expect(content.hero.now).toEqual({
      label: 'Now',
      text: 'Senior Frontend Engineer · Gravstein Norge',
    })
    expect(content.contact.form.privacyNote).toBe('')
  })

  it.each([null, undefined, '   '])('hides the privacy note when it is %j', (privacyNote) => {
    vi.stubEnv('SEED_ASSETS_DIR', '')
    const docs = buildFallbackDocs()
    docs.contactSection = {
      ...docs.contactSection,
      form: { ...docs.contactSection.form!, privacyNote },
    }

    expect(toSiteContent(docs).contact.form.privacyNote).toBe('')
  })

  it('serves images from the dev route, and puts the main project logo on the cream band', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'seed-assets-'))
    try {
      for (const entry of Object.values(SEED_MEDIA)) {
        mkdirSync(path.dirname(path.join(dir, entry.file)), { recursive: true })
        writeFileSync(path.join(dir, entry.file), 'x')
      }
      vi.stubEnv('SEED_ASSETS_DIR', dir)
      const content = toSiteContent(buildFallbackDocs())

      expect(content.hero.portrait).toMatchObject({
        url: '/dev-assets/portrait',
        width: 880,
        height: 1056,
      })
      // SelectQuote has both logos: the cream band uses the main one.
      expect(content.projects.items[0].logo?.url).toBe('/dev-assets/selectquoteLogo')
      expect(content.projects.items[2].logo?.url).toBe('/dev-assets/smartsetterLogo')
      expect(content.resumeDownload).toEqual({
        url: '/dev-assets/resume',
        label: 'Download Resume (PDF)',
        shortLabel: 'Resume (PDF)',
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

/** Seed documents without images, ready to adjust. */
function fallbackDocs(): ContentDocs {
  vi.stubEnv('SEED_ASSETS_DIR', '')
  return buildFallbackDocs()
}

const media = (id: number, name: string): Media => ({
  id,
  alt: `${name} logo`,
  url: `/api/media/file/${name}.png`,
  filename: `${name}.png`,
  mimeType: 'image/png',
  width: 200,
  height: 64,
  createdAt: '',
  updatedAt: '',
})

// Invented people only: real testimonials are entered by the owner in the admin, never here.
const testimonial = (id: number, data: Partial<Testimonial> = {}): Testimonial => ({
  id,
  quote: 'An invented quote, used only by the tests.',
  name: 'Alex Example',
  role: 'Example Role',
  company: 'Example Co',
  _status: 'published',
  createdAt: '',
  updatedAt: '',
  ...data,
})

describe('the v3 page content', () => {
  it('lists the time-zone line: two client stops, then home with its clock and availability', () => {
    expect(toSiteContent(fallbackDocs()).about.timeZones).toEqual([
      {
        label: 'US clients',
        timeZone: 'America/New_York',
        zoneName: 'Eastern Time',
        isHome: false,
      },
      {
        label: 'European clients',
        timeZone: 'Europe/Oslo',
        zoneName: 'Central European Time',
        isHome: false,
      },
      {
        label: 'Central Luzon, Philippines',
        timeZone: 'Asia/Manila',
        zoneName: 'UTC+8 · Working with teams worldwide, across time zones',
        isHome: true,
      },
    ])
  })

  it.each(['UTC+8', 'Mars/Base', '', null])(
    'hides a clock with the time zone %j instead of crashing',
    (zone) => {
      const docs = fallbackDocs()
      docs.contactSection = {
        ...docs.contactSection,
        clockTimeZone: zone,
        clientTimeZones: {
          ...docs.contactSection.clientTimeZones,
          first: { ...docs.contactSection.clientTimeZones?.first, timeZone: zone },
        },
      }
      const content = toSiteContent(docs)

      expect(content.site.clockTimeZone).toBeNull()
      expect(content.about.timeZones.map((stop) => stop.timeZone)).toEqual([
        null,
        'Europe/Oslo',
        null,
      ])
      // The stop itself still shows, with its name.
      expect(content.about.timeZones[0].label).toBe('US clients')
    },
  )

  it('hides the time-zone line while a stop has no name', () => {
    const docs = fallbackDocs()
    docs.contactSection = {
      ...docs.contactSection,
      clientTimeZones: { ...docs.contactSection.clientTimeZones, second: { label: '  ' } },
    }
    expect(toSiteContent(docs).about.timeZones).toEqual([])

    const noLocation = fallbackDocs()
    noLocation.contactSection = { ...noLocation.contactSection, location: '' }
    expect(toSiteContent(noLocation).about.timeZones).toEqual([])
  })

  it('shows the availability as written, without "Available for"', () => {
    const docs = fallbackDocs()
    docs.contactSection = { ...docs.contactSection, availability: 'EU mornings' }
    const content = toSiteContent(docs)

    expect(content.site.availability).toBe('EU mornings')
    expect(content.about.facts[1].value).toBe('EU mornings')
    expect(JSON.stringify(content)).not.toContain('Available for')
  })

  it('puts the logo for dark backgrounds on the job slides first, with the size switch', () => {
    const docs = fallbackDocs()
    docs.experiences = [
      { ...docs.experiences[0], logo: media(1, 'main'), logoOnDark: media(2, 'reversed') },
      { ...docs.experiences[1], logo: media(3, 'only'), logoIncludesName: true },
      { ...docs.experiences[2], logo: 4 },
    ]
    const [first, second, third] = toSiteContent(docs).experience.entries

    expect(first.logo?.url).toBe('/api/media/file/reversed.png')
    expect(first.logoIncludesName).toBe(false)
    expect(second.logo).toEqual({
      url: '/api/media/file/only.png',
      alt: 'only logo',
      width: 200,
      height: 64,
    })
    expect(second.logoIncludesName).toBe(true)
    // An id without the file (not loaded) shows no logo.
    expect(third.logo).toBeNull()
  })

  it('puts the main logo on the project rows, and the dark one only when there is no other', () => {
    const docs = fallbackDocs()
    docs.projects = [
      { ...docs.projects[0], logo: media(1, 'main'), logoOnDark: media(2, 'reversed') },
      { ...docs.projects[1], logo: null, logoOnDark: media(3, 'dark-only') },
    ]
    const [both, darkOnly] = toSiteContent(docs).projects.items

    expect(both.logo?.url).toBe('/api/media/file/main.png')
    expect(darkOnly.logo?.url).toBe('/api/media/file/dark-only.png')
  })

  it('keeps the testimonials in order, strips pasted quotation marks and links LinkedIn', () => {
    const docs = fallbackDocs()
    docs.testimonials = [
      testimonial(7, {
        quote: '  “Smart quotes, pasted.”  ',
        sourceUrl: 'https://example.com/r/1',
      }),
      testimonial(3, { quote: '"Straight quotes."', name: 'Sam Example' }),
      testimonial(5, {
        quote: 'It’s plain, and ends with an apostrophe’s word',
        name: 'Jo Example',
      }),
    ]
    const content = toSiteContent(docs)

    expect(content.testimonials.items).toEqual([
      {
        id: '7',
        quote: 'Smart quotes, pasted.',
        name: 'Alex Example',
        role: 'Example Role',
        company: 'Example Co',
        url: 'https://example.com/r/1',
      },
      expect.objectContaining({ id: '3', quote: 'Straight quotes.', url: null }),
      expect.objectContaining({ quote: 'It’s plain, and ends with an apostrophe’s word' }),
    ])
    expect(content.testimonials).toMatchObject({
      title: 'In their words',
      link: { url: 'https://www.linkedin.com/in/deoco', label: 'View on LinkedIn' },
    })
    // With testimonials, the Testimonials pill sits between Resume and Contact.
    expect(content.nav.map((item) => item.id)).toEqual([
      'about',
      'experiences',
      'projects',
      'resume',
      'testimonials',
      'contact',
    ])
  })

  it('hides the LinkedIn pill without a LinkedIn profile, and the section without quotes', () => {
    const docs = fallbackDocs()
    docs.contactSection = { ...docs.contactSection, linkedinUrl: '' }
    docs.testimonials = [testimonial(1), testimonial(2, { quote: ' “” ' })]
    const content = toSiteContent(docs)

    expect(content.testimonials.link).toBeNull()
    // A quote that is only quotation marks is left out.
    expect(content.testimonials.items.map((item) => item.id)).toEqual(['1'])

    docs.testimonials = []
    expect(toSiteContent(docs).nav.map((item) => item.id)).not.toContain('testimonials')
  })

  it('leaves out the Projects pill while there are no projects', () => {
    const docs = fallbackDocs()
    docs.projects = []
    expect(toSiteContent(docs).nav.map((item) => item.id)).toEqual([
      'about',
      'experiences',
      'resume',
      'contact',
    ])
  })

  it('uses the edited menu labels, and the defaults when a label is empty', () => {
    const docs = fallbackDocs()
    docs.siteSettings = {
      ...docs.siteSettings,
      navLabels: {
        ...docs.siteSettings.navLabels!,
        resume: 'Skills',
        projects: '  ',
        home: 'Back to the top',
      },
    }
    const content = toSiteContent(docs)

    expect(content.nav.find((item) => item.id === 'resume')?.label).toBe('Skills')
    expect(content.nav.find((item) => item.id === 'projects')?.label).toBe('Projects')
    expect(content.homeLabel).toBe('Back to the top')
  })

  it('hides the moving strip when it has no skills', () => {
    const docs = fallbackDocs()
    docs.resume = { ...docs.resume, marqueeSkills: ['  ', ''] }
    expect(toSiteContent(docs).resume.marqueeSkills).toEqual([])
  })
})

describe('bio rich text', () => {
  it('keeps the approved bio wording exactly', () => {
    expect(bioToPlainText(APPROVED_BIO)).toBe(
      "I'm a senior frontend engineer. I build fast web platforms with React & Next.js, and these days I'm focused on generative AI, creating AI agents of all kinds.\n" +
        "Right now I'm building multi-agent workflows every day, and I enjoy taking rough ideas all the way to production.",
    )
  })

  it('has six chips, with only "generative AI" in the accent style', () => {
    const chips = getParagraphs(APPROVED_BIO)
      .flatMap((paragraph) => paragraph.children)
      .flatMap((child) => ('fields' in child ? [child.fields] : []))

    expect(chips.map((chip) => `${chip.icon}:${chip.label}`)).toEqual([
      'code:senior frontend',
      'monitor:web platforms',
      'sparkles:generative AI',
      'bot:AI agents',
      'nodes:multi-agent workflows',
      'pencil:rough ideas',
    ])
    expect(chips.filter((chip) => chip.variant === 'accent').map((chip) => chip.label)).toEqual([
      'generative AI',
    ])
  })

  it('ignores malformed rich text instead of crashing', () => {
    expect(getParagraphs(null)).toEqual([])
    expect(getParagraphs({ root: { children: 'nope' } })).toEqual([])
    expect(getParagraphs({ root: { children: [{ type: 'heading', children: [] }] } })).toEqual([])
    expect(bioToPlainText(bioToLexical([['Plain text only.']]))).toBe('Plain text only.')
  })
})
