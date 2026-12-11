import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match'
import type {
  CollectionConfig,
  Config,
  Field,
  GlobalConfig,
  PayloadRequest,
  UploadField,
} from 'payload'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import nextConfig from '../../next.config'
import {
  MEDIA_MIME_TYPES,
  Media,
  SVG_NAME_MESSAGE,
  SVG_UPLOAD_FROM_COMPUTER_MESSAGE,
  addSvgFileHeaders,
  findSvgUploadProblem,
  rejectOversizedFile,
  rejectUnsafeSvg,
  requireCheckedSvg,
} from '@/collections/Media'
import { Experiences } from '@/collections/Experiences'
import { Projects } from '@/collections/Projects'
import { Testimonials } from '@/collections/Testimonials'
import { Users } from '@/collections/Users'
import { Experience } from '@/components/experience/experience'
import { Projects as ProjectRows } from '@/components/projects/projects'
import { About } from '@/globals/About'
import { ContactSection } from '@/globals/ContactSection'
import { ExperienceSection } from '@/globals/ExperienceSection'
import { Home } from '@/globals/Home'
import { Resume } from '@/globals/Resume'
import { SiteSettings } from '@/globals/SiteSettings'
import { TestimonialsSection } from '@/globals/TestimonialsSection'
import type { ExperienceSlideData, ImageAsset, SiteContent } from '@/lib/content-types'
import { mediaStoragePlugin } from '@/lib/media-storage'
import { SVG_MAX_FILE_SIZE, SVG_MIME_TYPE } from '@/lib/media-types'
import {
  MEDIA_SVG_FILE_SOURCE,
  SVG_FILE_CONTENT_SECURITY_POLICY,
  buildSvgFileHeaders,
} from '@/lib/security-headers'
import { SVG_MESSAGES, checkSvgLogo, looksLikeXml } from '@/lib/svg-logo-check'

import {
  CLEAN_LOGO,
  MALICIOUS_SVGS,
  TINY_PNG,
  cleanLogoWithLongPath,
} from '../helpers/svg-fixtures'

afterEach(() => {
  vi.unstubAllEnvs()
})

const bytes = (text: string) => Buffer.from(text, 'utf8')

describe('SVG logo check', () => {
  it('accepts a plain logo saved by a drawing tool', () => {
    expect(checkSvgLogo(bytes(CLEAN_LOGO))).toEqual({ ok: true })
  })

  it('accepts a logo with a path longer than 64 KB', () => {
    const logo = cleanLogoWithLongPath()
    expect(logo.length).toBeGreaterThan(64 * 1024)
    expect(checkSvgLogo(bytes(logo))).toEqual({ ok: true })
  })

  it('accepts a UTF-8 byte-order mark and a size given only as width and height', () => {
    const logo =
      '﻿<svg xmlns="http://www.w3.org/2000/svg" width="40" height="8"><path d="M0 0h1v1z"/></svg>'
    expect(checkSvgLogo(bytes(logo))).toEqual({ ok: true })
  })

  it.each(MALICIOUS_SVGS)('refuses %s', (_description, svg, message) => {
    expect(checkSvgLogo(bytes(svg))).toEqual({ ok: false, reason: message })
  })

  it('refuses bytes that are not valid UTF-8, or contain NUL bytes', () => {
    const start = bytes('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><title>')
    const end = bytes('</title></svg>')
    expect(checkSvgLogo(Buffer.concat([start, Buffer.from([0xff]), end]))).toEqual({
      ok: false,
      reason: SVG_MESSAGES.invalid,
    })
    expect(checkSvgLogo(Buffer.concat([start, Buffer.from([0x00]), end]))).toEqual({
      ok: false,
      reason: SVG_MESSAGES.invalid,
    })
  })

  it('refuses a file nested deeper than a logo needs', () => {
    const deep = `${'<g>'.repeat(70)}${'</g>'.repeat(70)}`
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1">${deep}</svg>`
    expect(checkSvgLogo(bytes(svg))).toEqual({ ok: false, reason: SVG_MESSAGES.tooComplex })
  })

  it('checks every attribute, even ones named like built-in object properties', () => {
    const svg = (attributes: string) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" ${attributes}/></svg>`
    expect(checkSvgLogo(bytes(svg('__proto__="x" onclick="alert(1)"'))).ok).toBe(false)
    expect(checkSvgLogo(bytes(svg('onclick="alert(1)" __proto__="x"'))).ok).toBe(false)
    expect(
      checkSvgLogo(bytes(svg('hasOwnProperty="x" fill="url(https://example.com/#p)"'))).ok,
    ).toBe(false)
    // Harmless on their own: browsers ignore unknown attributes.
    expect(checkSvgLogo(bytes(svg('__proto__="x" constructor="y"')))).toEqual({ ok: true })
  })

  it('checks the whole <style> even when it has child elements', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><style>.a{fill:red}<g/>@import "x.css";</style></svg>`
    expect(checkSvgLogo(bytes(svg)).ok).toBe(false)
  })

  it('spots XML by its content, whatever the file name says', () => {
    expect(looksLikeXml(bytes('  \n<svg>'))).toBe(true)
    expect(looksLikeXml(bytes('﻿<?xml version="1.0"?>'))).toBe(true)
    expect(looksLikeXml(Buffer.from([0xff, 0xfe, 0x3c, 0x00]))).toBe(true)
    expect(looksLikeXml(TINY_PNG)).toBe(false)
    expect(looksLikeXml(bytes('%PDF-1.7'))).toBe(false)
  })
})

type FakeFile = {
  name: string
  mimetype: string
  data: Buffer
  size: number
  tempFilePath?: string
  clientUploadContext?: unknown
}

const fakeFile = (name: string, mimetype: string, content: Buffer | string): FakeFile => {
  const data = typeof content === 'string' ? bytes(content) : content
  return { name, mimetype, data, size: data.length }
}

const fakeReq = (file?: FakeFile) =>
  ({ file, user: { id: 1 }, payload: { logger: { warn: vi.fn() } } }) as unknown as PayloadRequest

describe('SVG upload hooks', () => {
  it('lets photos and PDFs through untouched', async () => {
    expect(await findSvgUploadProblem(fakeFile('photo.png', 'image/png', TINY_PNG))).toBeNull()
    expect(await findSvgUploadProblem(fakeFile('cv.pdf', 'application/pdf', '%PDF-1.7'))).toBeNull()
  })

  it('accepts a plain SVG logo', async () => {
    expect(await findSvgUploadProblem(fakeFile('logo.svg', SVG_MIME_TYPE, CLEAN_LOGO))).toBeNull()
  })

  it('refuses an SVG disguised as a PNG, and a PNG named .svg', async () => {
    expect(await findSvgUploadProblem(fakeFile('logo.png', 'image/png', CLEAN_LOGO))).toBe(
      SVG_NAME_MESSAGE,
    )
    expect(await findSvgUploadProblem(fakeFile('logo.svg', SVG_MIME_TYPE, TINY_PNG))).toBe(
      SVG_MESSAGES.invalid,
    )
  })

  it('never accepts an SVG from the browser-to-Blob upload path', async () => {
    const file = { ...fakeFile('logo.svg', SVG_MIME_TYPE, CLEAN_LOGO), clientUploadContext: {} }
    expect(await findSvgUploadProblem(file)).toBe(SVG_UPLOAD_FROM_COMPUTER_MESSAGE)
  })

  it('reads files that Payload fetched back into a temp file', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'svg-upload-'))
    try {
      const tempFilePath = path.join(dir, 'upload')
      writeFileSync(tempFilePath, MALICIOUS_SVGS[0][1])
      const file = { ...fakeFile('logo.png', 'image/png', Buffer.alloc(0)), tempFilePath }
      expect(await findSvgUploadProblem(file)).toBe(SVG_NAME_MESSAGE)
      expect(
        await findSvgUploadProblem({ ...file, name: 'logo.svg', mimetype: SVG_MIME_TYPE }),
      ).toBe(SVG_MESSAGES.code)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('refuses a bad SVG before Payload does anything with it, and logs the reason', async () => {
    const req = fakeReq(fakeFile('logo.svg', SVG_MIME_TYPE, MALICIOUS_SVGS[0][1]))
    const run = (operation: string) =>
      rejectUnsafeSvg({ args: {}, operation, req } as unknown as Parameters<
        typeof rejectUnsafeSvg
      >[0])
    await expect(run('create')).rejects.toThrow(SVG_MESSAGES.code)
    await expect(run('update')).rejects.toThrow(SVG_MESSAGES.code)
    expect(req.payload.logger.warn).toHaveBeenCalled()
    await expect(run('read')).resolves.toEqual({})
  })

  describe('final gate before saving', () => {
    const run = (
      data: Record<string, unknown>,
      operation: 'create' | 'update',
      req: PayloadRequest,
      originalDoc?: Record<string, unknown>,
    ) =>
      requireCheckedSvg({ data, operation, originalDoc, req } as unknown as Parameters<
        typeof requireCheckedSvg
      >[0])

    it('checks the file bytes again', async () => {
      const req = fakeReq(fakeFile('logo.svg', SVG_MIME_TYPE, MALICIOUS_SVGS[1][1]))
      await expect(run({ mimeType: SVG_MIME_TYPE }, 'create', req)).rejects.toThrow(
        SVG_MESSAGES.code,
      )
    })

    it('refuses a new SVG that has no file to check (e.g. from a web address)', async () => {
      const data = { mimeType: SVG_MIME_TYPE, filename: 'logo.svg' }
      await expect(run(data, 'create', fakeReq())).rejects.toThrow(SVG_UPLOAD_FROM_COMPUTER_MESSAGE)
      await expect(run(data, 'update', fakeReq(), { filename: 'old.svg' })).rejects.toThrow(
        SVG_UPLOAD_FROM_COMPUTER_MESSAGE,
      )
    })

    it('still allows editing the alt text of an SVG that is already saved', async () => {
      const data = { alt: 'New alt', mimeType: SVG_MIME_TYPE, filename: 'logo.svg' }
      await expect(run(data, 'update', fakeReq(), { filename: 'logo.svg' })).resolves.toEqual(data)
    })
  })

  it('applies the smaller SVG size limit to saved data too', () => {
    const run = (data: Record<string, unknown>) =>
      rejectOversizedFile({ data } as unknown as Parameters<typeof rejectOversizedFile>[0])
    expect(() => run({ mimeType: SVG_MIME_TYPE, filesize: SVG_MAX_FILE_SIZE + 1 })).toThrow(
      SVG_MESSAGES.tooLarge,
    )
    expect(run({ mimeType: 'image/png', filesize: SVG_MAX_FILE_SIZE + 1 })).toBeTruthy()
  })
})

describe('Media collection setup', () => {
  // Shaped like a Vercel Blob token so the adapter accepts it; not a real credential.
  const DUMMY_TOKEN = ['vercel', 'blob', 'rw', 'teststore123', 'notarealsecret456'].join('_')

  it('allows SVG uploads only with the checks and the SVG response headers in place', async () => {
    expect(MEDIA_MIME_TYPES).toContain(SVG_MIME_TYPE)
    for (const env of [{}, { BLOB_READ_WRITE_TOKEN: DUMMY_TOKEN }]) {
      const config = await mediaStoragePlugin(env)({ collections: [Media] } as Config)
      const media = config.collections?.find((collection) => collection.slug === 'media')
      const upload = typeof media?.upload === 'object' ? media.upload : {}
      // The storage plugin adds its own hooks after these, so the checks always run first.
      expect(media?.hooks?.beforeOperation?.[0]).toBe(rejectUnsafeSvg)
      expect(media?.hooks?.beforeChange?.slice(0, 2)).toEqual([
        rejectOversizedFile,
        requireCheckedSvg,
      ])
      expect(upload.modifyResponseHeaders).toBe(addSvgFileHeaders)
    }
  })
})

describe('SVG response headers', () => {
  const headerMap = (headers: Headers) => Object.fromEntries(headers.entries())

  it('locks down SVG responses from Payload, replacing Payload’s CSP and Blob’s inline disposition', () => {
    const headers = new Headers({
      'Content-Type': 'image/svg+xml',
      'Content-Security-Policy': "script-src 'none'; frame-src 'none'; object-src 'none'",
      'Content-Disposition': 'inline; filename="logo.svg"',
    })
    expect(headerMap(addSvgFileHeaders({ headers }))).toMatchObject({
      'content-security-policy': SVG_FILE_CONTENT_SECURITY_POLICY,
      'content-disposition': 'attachment',
      'x-content-type-options': 'nosniff',
    })
  })

  it('leaves photos and PDFs alone (Chrome will not show a PDF under a sandbox CSP)', () => {
    for (const type of ['image/png', 'application/pdf']) {
      const headers = new Headers({ 'Content-Type': type, 'Content-Disposition': 'inline' })
      expect(headerMap(addSvgFileHeaders({ headers }))).toEqual({
        'content-type': type,
        'content-disposition': 'inline',
      })
    }
  })

  it('allows nothing but inline styles, in a sandbox', () => {
    expect(SVG_FILE_CONTENT_SECURITY_POLICY).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; sandbox",
    )
    expect(buildSvgFileHeaders().map(({ key }) => key)).toEqual([
      'Content-Security-Policy',
      'X-Content-Type-Options',
      'Content-Disposition',
    ])
  })

  /**
   * Replays how Next.js applies next.config.ts headers: every matching entry in order, a later
   * entry replacing an earlier one's header with the same name (resolve-routes.js), matched the
   * way Next builds header routes (filesystem.js: strict, case-insensitive).
   */
  async function headersFromNextConfig(pathname: string) {
    const entries = (await nextConfig.headers?.()) ?? []
    const result: Record<string, string> = {}
    for (const entry of entries) {
      const match = getPathMatch(entry.source, { strict: true, removeUnnamedParams: true })
      if (match(pathname) === false) continue
      for (const { key, value } of entry.headers) result[key.toLowerCase()] = value
    }
    return result
  }

  it.each(['/api/media/file/logo.svg', '/api/media/file/Logo-AbC123.SVG'])(
    'gives %s the SVG policy instead of the site CSP',
    async (pathname) => {
      const headers = await headersFromNextConfig(pathname)
      expect(headers['content-security-policy']).toBe(SVG_FILE_CONTENT_SECURITY_POLICY)
      expect(headers['content-disposition']).toBe('attachment')
      expect(headers['x-content-type-options']).toBe('nosniff')
      // The site's other protections still apply.
      expect(headers['strict-transport-security']).toMatch(/max-age=\d+/)
      expect(headers['x-frame-options']).toBe('SAMEORIGIN')
    },
  )

  it.each(['/api/media/file/photo.png', '/api/media/file/cv.pdf', '/api/media/file/a.svg.png'])(
    'keeps the site CSP for %s',
    async (pathname) => {
      const headers = await headersFromNextConfig(pathname)
      expect(headers['content-security-policy']).toContain("default-src 'self'")
      expect(headers['content-disposition']).toBeUndefined()
    },
  )

  it('uses the file-name rule from security-headers.ts', async () => {
    const entries = (await nextConfig.headers?.()) ?? []
    const sources = entries.map((entry) => entry.source)
    // The SVG entry must come after the site-wide one, or the site CSP would win.
    expect(sources.indexOf(MEDIA_SVG_FILE_SOURCE)).toBeGreaterThan(sources.indexOf('/:path*'))
  })
})

describe('which fields may use an SVG', () => {
  type UploadFieldWithPath = { path: string; field: UploadField }

  function* uploadFields(fields: Field[], prefix: string[] = []): Generator<UploadFieldWithPath> {
    for (const field of fields) {
      const named = 'name' in field && field.name ? [...prefix, field.name] : prefix
      if (field.type === 'upload') yield { path: named.join('.'), field }
      if ('fields' in field && Array.isArray(field.fields)) yield* uploadFields(field.fields, named)
      if (field.type === 'tabs') {
        for (const tab of field.tabs) {
          yield* uploadFields(
            tab.fields,
            'name' in tab && tab.name ? [...prefix, tab.name] : prefix,
          )
        }
      }
      if (field.type === 'blocks') {
        for (const block of field.blocks) yield* uploadFields(block.fields, named)
      }
    }
  }

  const allowsSvg = ({ field }: UploadFieldWithPath) => {
    const filter = field.filterOptions as
      { mimeType?: { in?: string[]; equals?: string } } | undefined
    if (!filter?.mimeType) return true // no filter: any Media file, SVG included
    const allowed = filter.mimeType.in ?? [filter.mimeType.equals]
    return allowed.includes(SVG_MIME_TYPE)
  }

  const entities: Array<CollectionConfig | GlobalConfig> = [
    Experiences,
    Projects,
    Testimonials,
    Media,
    Users,
    Home,
    About,
    Resume,
    ExperienceSection,
    TestimonialsSection,
    ContactSection,
    SiteSettings,
  ]
  const fields = entities.flatMap((entity) =>
    [...uploadFields(entity.fields)].map((found) => ({
      ...found,
      path: `${entity.slug}.${found.path}`,
    })),
  )

  it('covers every collection and global in the config', async () => {
    const { default: config } = await import('@/payload.config')
    const { collections, globals } = await config
    const configured = [...collections, ...globals].map((entity) => entity.slug)
    // Payload adds its own collections (preferences, migrations, locked documents, KV).
    const own = configured.filter((slug) => !slug.startsWith('payload-'))
    expect(own.sort()).toEqual(entities.map((entity) => entity.slug).sort())
  })

  it('lets only the project and job logo fields pick an SVG', () => {
    expect(fields.filter(allowsSvg).map(({ path }) => path)).toEqual([
      'experiences.logo',
      'experiences.logoOnDark',
      'projects.logo',
      'projects.logoOnDark',
    ])
  })

  it('keeps the portrait, avatar and résumé fields as they were', () => {
    const byPath = Object.fromEntries(fields.map(({ path, field }) => [path, field.filterOptions]))
    expect(byPath['home.portrait']).toEqual({
      mimeType: { in: ['image/png', 'image/jpeg', 'image/webp'] },
    })
    expect(byPath['about.avatar']).toEqual({
      mimeType: { in: ['image/png', 'image/jpeg', 'image/webp'] },
    })
    expect(byPath['resume.resumeFile']).toEqual({ mimeType: { equals: 'application/pdf' } })
  })
})

describe('how logos are shown', () => {
  const logo: ImageAsset = {
    url: '/api/media/file/example-logo.svg',
    alt: 'Example logo',
    width: 120,
    height: 24,
  }
  const projects: SiteContent['projects'] = {
    title: 'Selected projects',
    note: '',
    items: [
      {
        id: 'p1',
        title: 'Example project',
        kicker: 'Example',
        description: 'A project with an SVG logo.',
        stack: [],
        logo,
        url: null,
      },
    ],
  }
  const job: ExperienceSlideData = {
    id: 'j1',
    role: 'Example Role',
    company: 'Example Co',
    companyContext: '',
    meta: '',
    dateRange: 'Jan 2020 — Present',
    isCurrent: true,
    highlights: ['Built things.'],
    logo,
    logoIncludesName: false,
  }
  const experience: SiteContent['experience'] = {
    heading: { title: 'Experiences', lede: null, mobileLede: null },
    entries: [job],
  }

  it('shows an SVG logo in a plain <img>, never as inline SVG markup', () => {
    const container = document.createElement('div')
    container.innerHTML = renderToStaticMarkup(h(ProjectRows, { projects }))
    const logoArea = container.querySelector('.projects-row-logo')
    const img = logoArea?.querySelector('img.projects-row-logo-image')
    expect(img?.getAttribute('src')).toBe('/api/media/file/example-logo.svg')
    expect(img?.getAttribute('alt')).toBe('Example logo')
    expect(logoArea?.querySelector('svg')).toBeNull()

    container.innerHTML = renderToStaticMarkup(h(Experience, { experience }))
    const slot = container.querySelector('.experience-slide-logo')
    expect(slot?.querySelector('img')?.getAttribute('src')).toBe('/api/media/file/example-logo.svg')
    expect(slot?.querySelector('svg')).toBeNull()
  })

  it('never uses dangerouslySetInnerHTML anywhere in the site', () => {
    const root = path.resolve('src')
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(ts|tsx)$/.test(file))
      .filter((file) =>
        readFileSync(path.join(root, file), 'utf8').includes('dangerouslySetInnerHTML'),
      )
    expect(files).toEqual([])
  })

  it('never lets next/image serve SVGs', () => {
    expect(nextConfig.images?.dangerouslyAllowSVG).not.toBe(true)
  })
})
