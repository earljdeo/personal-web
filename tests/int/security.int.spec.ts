import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import type { PayloadRequest } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { GET as getDevAsset } from '@/app/(frontend)/dev-assets/[key]/route'
import { isAdmin, isDraftRequest, publicGlobalRead, publishedOrAdmin } from '@/access'
import { MEDIA_MIME_TYPES } from '@/collections/Media'
import { Testimonials } from '@/collections/Testimonials'
import { TestimonialsSection } from '@/globals/TestimonialsSection'
import { buildContentSecurityPolicy, buildSecurityHeaders } from '@/lib/security-headers'
import { resolveSeedFiles } from '@/seed/files'
import { SEED_MEDIA } from '@/seed/media'

afterEach(() => {
  vi.unstubAllEnvs()
})

const request = (query: Record<string, unknown> = {}, user: unknown = null) =>
  ({ req: { query, user } as unknown as PayloadRequest }) as Parameters<typeof publishedOrAdmin>[0]

describe('access control', () => {
  it('shows visitors only published documents', () => {
    expect(publishedOrAdmin(request())).toEqual({ _status: { equals: 'published' } })
    expect(publishedOrAdmin(request({}, { id: 1 }))).toBe(true)
  })

  it('refuses draft reads of globals for visitors', () => {
    expect(publicGlobalRead(request())).toBe(true)
    expect(publicGlobalRead(request({ draft: 'true' }))).toBe(false)
    expect(publicGlobalRead(request({ draft: 'true' }, { id: 1 }))).toBe(true)
    expect(isDraftRequest({ query: { draft: 'false' } } as unknown as PayloadRequest)).toBe(false)
  })

  it('gives the testimonials the same rules as the other content', () => {
    expect(Testimonials.access).toEqual({
      read: publishedOrAdmin,
      create: isAdmin,
      update: isAdmin,
      delete: isAdmin,
    })
    expect(Testimonials.versions).toMatchObject({ drafts: true })
    expect(TestimonialsSection.access).toEqual({ read: publicGlobalRead, update: isAdmin })
  })
})

describe('uploads', () => {
  it('allows SVG (which can carry scripts) only alongside its upload checks, and no other types', () => {
    // SVG is checked on upload and served locked down: see tests/int/svg-logos.int.spec.ts.
    expect(MEDIA_MIME_TYPES).toEqual([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/svg+xml',
      'application/pdf',
    ])
  })
})

describe('security headers', () => {
  it('sends a strict CSP in production', () => {
    const csp = buildContentSecurityPolicy(false)
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("frame-ancestors 'self'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).not.toContain('unsafe-eval')
    expect(csp).not.toContain('fonts.googleapis.com')
  })

  it('allows dev tooling only in development', () => {
    expect(buildContentSecurityPolicy(true)).toContain("'unsafe-eval'")
    expect(buildContentSecurityPolicy(true)).not.toContain('upgrade-insecure-requests')
  })

  it('includes HSTS, nosniff and a referrer policy', () => {
    const headers = Object.fromEntries(
      buildSecurityHeaders(false).map(({ key, value }) => [key, value]),
    )
    expect(headers['Strict-Transport-Security']).toMatch(/max-age=\d+/)
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
  })
})

describe('dev-assets route', () => {
  const call = (key: string) =>
    getDevAsset(new Request('http://localhost/dev-assets/x'), { params: Promise.resolve({ key }) })

  it('is closed outside development fallback mode', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('DATABASE_URL', '')
    expect((await call('portrait')).status).toBe(404)
  })

  it('serves only known keys, never request paths', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'seed-assets-'))
    try {
      mkdirSync(path.join(dir, 'optimized'), { recursive: true })
      writeFileSync(path.join(dir, SEED_MEDIA.portrait.file), 'jpeg-bytes')
      vi.stubEnv('NODE_ENV', 'development')
      vi.stubEnv('DATABASE_URL', '')
      vi.stubEnv('SEED_ASSETS_DIR', dir)

      const ok = await call('portrait')
      expect(ok.status).toBe(200)
      expect(ok.headers.get('content-type')).toBe('image/jpeg')
      expect(await ok.text()).toBe('jpeg-bytes')

      expect((await call('../../.env')).status).toBe(404)
      expect((await call('..%2F..%2F.env')).status).toBe(404)
      expect((await call('constructor')).status).toBe(404)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('seed files', () => {
  it('explains a missing SEED_ASSETS_DIR', () => {
    expect(resolveSeedFiles(undefined)).toEqual({
      error: expect.stringContaining('SEED_ASSETS_DIR is not set'),
    })
    expect(resolveSeedFiles(path.join(tmpdir(), 'does-not-exist-123'))).toEqual({
      error: 'The SEED_ASSETS_DIR folder does not exist.',
    })
  })

  it('lists missing required files and treats the résumé as optional', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'seed-assets-'))
    try {
      const result = resolveSeedFiles(dir)
      if ('error' in result) throw new Error(result.error)
      expect(result.missingRequired).toContain('optimized/profile-dark-studio-880x1056.jpg')
      expect(result.missingOptional).toEqual(['resume.pdf'])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
