import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import robots from '@/app/robots'
import sitemap from '@/app/sitemap'
import { toSiteContent } from '@/lib/content-mapper'
import type { SiteContent } from '@/lib/content-types'
import { buildFallbackDocs } from '@/lib/dev-fallback'
import { personJsonLd } from '@/lib/person-json-ld'
import { getSiteUrl } from '@/lib/site-url'

// next/font only works inside the Next.js compiler, so the fonts are stubbed.
vi.mock('next/font/google', () => {
  const font = () => ({ style: { fontFamily: 'font' } })
  return { Big_Shoulders: font, Host_Grotesk: font }
})

// The seed content stands in for Payload.
vi.mock('@/lib/content', async () => {
  const { toSiteContent } = await import('@/lib/content-mapper')
  const { buildFallbackDocs } = await import('@/lib/dev-fallback')
  return { getSiteContent: async () => toSiteContent(buildFallbackDocs()) }
})

const { generateMetadata } = await import('@/app/(frontend)/layout')

const PRODUCTION_HOST = 'example-site.vercel.app'
const appDir = path.resolve(__dirname, '../../src/app/(frontend)')

function siteContent(): SiteContent {
  vi.stubEnv('SEED_ASSETS_DIR', '')
  return toSiteContent(buildFallbackDocs())
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Site address', () => {
  it('is the production domain Vercel provides, with https', () => {
    expect(getSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: PRODUCTION_HOST }).href).toBe(
      `https://${PRODUCTION_HOST}/`,
    )
  })

  it('is this machine when Vercel provides none (local, CI)', () => {
    expect(getSiteUrl({}).href).toBe('http://localhost:3000/')
    expect(getSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: ' ' }).href).toBe('http://localhost:3000/')
  })
})

describe('robots.txt', () => {
  it('on production lets crawlers in, keeps them out of the admin and names the sitemap', () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', PRODUCTION_HOST)
    expect(robots()).toEqual({
      rules: { userAgent: '*', allow: '/', disallow: '/admin' },
      sitemap: `https://${PRODUCTION_HOST}/sitemap.xml`,
    })
  })

  for (const env of ['preview', 'development', '']) {
    it(`keeps every crawler out everywhere else (VERCEL_ENV "${env}")`, () => {
      vi.stubEnv('VERCEL_ENV', env)
      vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', PRODUCTION_HOST)
      expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } })
    })
  }
})

describe('sitemap.xml', () => {
  it('lists the homepage at the production address, with no made-up date', () => {
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', PRODUCTION_HOST)
    expect(sitemap()).toEqual([{ url: `https://${PRODUCTION_HOST}/` }])
  })
})

describe('Page metadata', () => {
  it('sets the canonical address, the Open Graph fields and a large X card', async () => {
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', PRODUCTION_HOST)
    const metadata = await generateMetadata()
    const title = 'Deo Co · Senior Frontend Engineer'
    const description =
      'Senior Frontend Engineer building fast web platforms with React & Next.js, now focused on generative AI and AI agents.'

    expect(String(metadata.metadataBase)).toBe(`https://${PRODUCTION_HOST}/`)
    expect(metadata.title).toBe(title)
    expect(metadata.description).toBe(description)
    expect(metadata.alternates).toEqual({ canonical: '/' })
    expect(metadata.openGraph).toEqual({
      type: 'website',
      url: '/',
      siteName: 'Deo Co',
      locale: 'en_US',
      title,
      description,
    })
    expect(metadata.twitter).toEqual({ card: 'summary_large_image' })
  })

  it('keeps the Google Search Console tag, which has to stay on the page', async () => {
    const metadata = await generateMetadata()
    expect(metadata.verification?.google).toBe('uelvFh3FmaTM9j-GBmb1goD5WDJHgoWA43KNG314Rzc')
  })

  it('leaves the images to opengraph-image.png, so the file is what gets shared', async () => {
    const metadata = await generateMetadata()
    expect(metadata.openGraph).not.toHaveProperty('images')
    expect(metadata.twitter).not.toHaveProperty('images')
  })
})

describe('Share image', () => {
  const image = readFileSync(path.join(appDir, 'opengraph-image.png'))

  it('is a 1200 × 630 PNG', () => {
    expect(image.subarray(1, 4).toString('latin1')).toBe('PNG')
    // The PNG header (IHDR) holds the width and height at bytes 16 and 20.
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630])
  })

  it('stays small enough for link-preview apps (some skip images over 300 KB)', () => {
    expect(image.length).toBeLessThan(300 * 1024)
  })

  it('has alt text, with no stray line break (Next.js uses the file as written)', () => {
    const alt = readFileSync(path.join(appDir, 'opengraph-image.alt.txt'), 'utf8')
    expect(alt).toBe('Deo Co, Senior Frontend Engineer, beside his portrait')
  })
})

describe('Person structured data (JSON-LD)', () => {
  const siteUrl = new URL(`https://${PRODUCTION_HOST}`)

  it('describes the owner from the CMS content, without the email address', () => {
    const content = siteContent()
    content.site.email = 'hello@example.com'
    content.hero.portrait = { url: '/api/media/file/portrait.jpg', alt: '', width: 1, height: 1 }

    // An exact match: no email or any other field.
    expect(JSON.parse(personJsonLd(content, siteUrl))).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'Earl Johndeo Rafael Co',
      alternateName: 'Deo Co',
      jobTitle: 'Senior Frontend Engineer',
      url: `https://${PRODUCTION_HOST}/`,
      image: `https://${PRODUCTION_HOST}/api/media/file/portrait.jpg`,
      sameAs: ['https://www.linkedin.com/in/deoco'],
      address: { '@type': 'PostalAddress', addressLocality: 'Central Luzon, Philippines' },
    })
  })

  it('leaves out what the CMS doesn’t have', () => {
    const content = siteContent()
    content.site = { ...content.site, jobTitle: '', linkedin: null, location: '' }
    content.hero.portrait = null

    expect(Object.keys(JSON.parse(personJsonLd(content, siteUrl)))).toEqual([
      '@context',
      '@type',
      'name',
      'alternateName',
      'url',
    ])
  })

  it('escapes "<", so CMS text can never close the script element', () => {
    const content = siteContent()
    const attack = '</script><script>alert(1)</script><!--'
    content.site = { ...content.site, fullName: attack }

    const json = personJsonLd(content, siteUrl)
    expect(json).not.toContain('<')
    expect(json).toContain('\\u003c/script>')
    // Still valid JSON that reads back as written.
    expect(JSON.parse(json).name).toBe(attack)
  })

  it('reads back unchanged from the page’s script element (React adds no HTML entities)', () => {
    const content = siteContent()
    const tricky = 'Design & "build" </script><b>'
    content.site = { ...content.site, jobTitle: tricky }

    const html = renderToStaticMarkup(
      createElement('script', { type: 'application/ld+json' }, personJsonLd(content, siteUrl)),
    )
    const [, text] = html.match(/^<script type="application\/ld\+json">(.*)<\/script>$/s) ?? []
    expect(text).not.toContain('<')
    expect(JSON.parse(text).jobTitle).toBe(tricky)
  })
})
