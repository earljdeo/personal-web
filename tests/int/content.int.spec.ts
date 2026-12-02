import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { bioToLexical, bioToPlainText, getParagraphs } from '@/lib/bio'
import { toSiteContent } from '@/lib/content-mapper'
import { buildFallbackDocs } from '@/lib/dev-fallback'
import { isDevContentFallback } from '@/lib/runtime-mode'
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
    expect(content.site.badge).toEqual({
      long: 'Central Luzon, Philippines (UTC+8) · Available for US business hours',
      short: 'UTC+8 · Available for US business hours',
    })
    expect(content.site.linkedin).toEqual({
      url: 'https://www.linkedin.com/in/deoco',
      label: 'linkedin.com/in/deoco',
    })
    expect(content.site.footer.copyright).toMatch(/^© \d{4} Deo Co · Earl Johndeo Rafael Co$/)
    expect(content.site.footer.tagline).toBe(
      'Senior Frontend Engineer · Central Luzon, Philippines (UTC+8)',
    )

    expect(content.nav.map((item) => `${item.index} ${item.label}`)).toEqual([
      '01 Home',
      '02 About Me',
      '03 Resume',
      '04 Experiences',
      '05 Contact',
    ])
    expect(content.about.heading).toMatchObject({
      index: '01',
      name: 'About Me',
      title: 'Earl Johndeo Rafael Co',
    })
    expect(content.experience.heading.index).toBe('03')

    expect(content.hero.stats.map((stat) => stat.value)).toEqual(['9+', '20+', '10+', '90%'])
    expect(content.hero.primaryCta).toEqual({ label: 'View Experience', href: '#experiences' })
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
