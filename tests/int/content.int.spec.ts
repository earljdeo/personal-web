import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { bioToLexical, bioToPlainText, getParagraphs } from '@/lib/bio'
import { toSiteContent, type ContentDocs } from '@/lib/content-mapper'
import { buildFallbackDocs } from '@/lib/dev-fallback'
import { isDevContentFallback } from '@/lib/runtime-mode'
import type { Home } from '@/payload-types'
import { APPROVED_BIO } from '@/seed/content'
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

    // Numbered like the chapters: Home has no number.
    expect(content.nav.map((item) => [item.index, item.label].filter(Boolean).join(' '))).toEqual([
      'Home',
      '01 About Me',
      '02 Resume',
      '03 Experiences',
      '04 Contact',
    ])
    expect(content.nav[0].index).toBeNull()
    expect(content.about.heading).toMatchObject({
      index: '01',
      name: 'About Me',
      title: 'Earl Johndeo Rafael Co',
    })
    expect(content.experience.heading.index).toBe('03')

    // The retired hero buttons, stats, badge and small headings are no longer read.
    expect(content.hero).not.toHaveProperty('stats')
    expect(content.hero).not.toHaveProperty('primaryCta')
    expect(content.hero).not.toHaveProperty('secondaryCta')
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
      { label: 'Availability', value: 'US business hours', hideOnMobile: false },
    ])
    expect(content.about.facts[3].hideOnMobile).toBe(true)

    const [current, middle, last] = content.experience.entries
    expect(current).toMatchObject({
      dateRange: 'Jul 2026 — Present',
      meta: 'Remote · Part-time',
      isCurrent: true,
    })
    expect(middle.dateRange).toBe('Apr 2021 — Jul 2026')
    expect(last).toMatchObject({ dateRange: 'Apr 2017 — Feb 2021', meta: '' })
    expect(current.companyLine).toBe('Gravstein Norge · Sweden – Norway')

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
    expect(content.experience.projects.every((project) => project.logo === null)).toBe(true)
    expect(content.resumeDownload).toBeNull()
  })

  it('launches without the "Now" details line and the form privacy note', () => {
    vi.stubEnv('SEED_ASSETS_DIR', '')
    const content = toSiteContent(buildFallbackDocs())

    expect(content.hero.nowCard).toEqual({
      label: 'Now',
      title: 'Senior Frontend Engineer · Gravstein Norge',
      details: '',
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

  it('serves images from the dev route and prefers the dark-background logo', () => {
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
      expect(content.experience.projects[0].logo?.url).toBe('/dev-assets/selectquoteLogoOnDark')
      expect(content.experience.projects[2].logo?.url).toBe('/dev-assets/smartsetterLogo')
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

describe('hero chapter index', () => {
  function fallbackDocs(): ContentDocs {
    vi.stubEnv('SEED_ASSETS_DIR', '')
    const docs = buildFallbackDocs()
    docs.contactSection = { ...docs.contactSection, email: 'hello@example.com' }
    return docs
  }

  function withChapterIndex(values: Partial<NonNullable<Home['chapterIndex']>>): ContentDocs {
    const docs = fallbackDocs()
    docs.home = { ...docs.home, chapterIndex: { ...docs.home.chapterIndex!, ...values } }
    return docs
  }

  it('lists the four chapters with their numbers, names and approved proof lines', () => {
    const { hero, doors } = toSiteContent(fallbackDocs())

    expect(hero.chapters).toEqual([
      {
        id: 'about',
        number: '01',
        name: 'About Me',
        href: '#about',
        proof:
          '9+ years for US & European clients · insurance, healthcare, renewable energy, real estate',
      },
      {
        id: 'resume',
        number: '02',
        name: 'Resume',
        href: '#resume',
        proof: '6 skill groups · React, Next.js, TypeScript · AI engineering · CMS & delivery',
      },
      {
        id: 'experiences',
        number: '03',
        name: 'Experiences',
        href: '#experiences',
        proof: '20+ production apps · 10+ enterprise platforms · 90% faster new-site builds',
      },
      {
        id: 'contact',
        number: '04',
        name: 'Contact',
        href: '#contact',
        proof: 'Available for US business hours · hello@example.com',
      },
    ])
    expect(hero.readMoreLabel).toBe('Read more')
    expect(doors.work).toEqual({ href: '#experiences', label: 'See the work' })
    expect(doors.message).toEqual({ href: '#contact-form', label: 'Send a message' })
    // No résumé PDF in the fallback without SEED_ASSETS_DIR, so row 02 has no button.
    expect(doors.resume).toBeNull()
  })

  it('takes the chapter names and numbers from the menu labels and the section order', () => {
    const docs = fallbackDocs()
    docs.siteSettings = {
      ...docs.siteSettings,
      navLabels: { ...docs.siteSettings.navLabels!, about: 'Who I am', contact: '' },
    }
    const names = toSiteContent(docs).hero.chapters.map((row) => `${row.number} ${row.name}`)
    expect(names).toEqual(['01 Who I am', '02 Resume', '03 Experiences', '04 Contact'])
  })

  it('trims the proof lines and hides empty ones', () => {
    const { hero } = toSiteContent(
      withChapterIndex({
        aboutProof: '  Nine years  ',
        resumeProof: '   ',
        experiencesProof: null,
      }),
    )
    expect(hero.chapters.map((row) => row.proof)).toEqual([
      'Nine years',
      null,
      null,
      'Available for US business hours · hello@example.com',
    ])
  })

  it('falls back to the default labels when a label is empty', () => {
    const content = toSiteContent(
      withChapterIndex({
        aboutLinkLabel: ' ',
        resumeShortButtonLabel: '',
        experiencesButtonLabel: '',
        contactButtonLabel: '  ',
      }),
    )
    expect(content.hero.readMoreLabel).toBe('Read more')
    expect(content.doors.work.label).toBe('See the work')
    expect(content.doors.message.label).toBe('Send a message')

    // A database row from before the chapter index existed.
    const docs = fallbackDocs()
    docs.home = { ...docs.home, chapterIndex: undefined }
    const old = toSiteContent(docs)
    expect(old.hero.chapters.map((row) => row.proof)).toEqual([
      null,
      null,
      null,
      'Available for US business hours · hello@example.com',
    ])
    expect(old.hero.readMoreLabel).toBe('Read more')
  })

  it('uses the edited labels', () => {
    const content = toSiteContent(
      withChapterIndex({
        aboutLinkLabel: 'More about me',
        experiencesButtonLabel: 'Selected work',
        contactButtonLabel: 'Write to me',
      }),
    )
    expect(content.hero.readMoreLabel).toBe('More about me')
    expect(content.doors.work.label).toBe('Selected work')
    expect(content.doors.message.label).toBe('Write to me')
  })

  it('offers the résumé door only with a PDF, with the full and the compact label', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'seed-assets-'))
    try {
      for (const entry of Object.values(SEED_MEDIA)) {
        mkdirSync(path.dirname(path.join(dir, entry.file)), { recursive: true })
        writeFileSync(path.join(dir, entry.file), 'x')
      }
      vi.stubEnv('SEED_ASSETS_DIR', dir)
      const docs = buildFallbackDocs()
      expect(toSiteContent(docs).doors.resume).toEqual({
        href: '/dev-assets/resume',
        label: 'Download Resume (PDF)',
        compactLabel: 'Download PDF',
      })

      docs.home = {
        ...docs.home,
        chapterIndex: { ...docs.home.chapterIndex!, resumeShortButtonLabel: 'Get the PDF' },
      }
      docs.resume = { ...docs.resume, downloadLabel: 'Résumé (PDF)' }
      expect(toSiteContent(docs).doors.resume).toMatchObject({
        label: 'Résumé (PDF)',
        compactLabel: 'Get the PDF',
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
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
