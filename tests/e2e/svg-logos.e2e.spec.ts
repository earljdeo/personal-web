import { expect, request as newRequest, test, type APIRequestContext } from '@playwright/test'

import { SVG_FILE_CONTENT_SECURITY_POLICY } from '../../src/lib/security-headers'
import { SVG_MESSAGES } from '../../src/lib/svg-logo-check'
import { CLEAN_LOGO, MALICIOUS_SVGS, TINY_PNG } from '../helpers/svg-fixtures'
import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

const SERVER_URL = 'http://localhost:3000'

type MediaDoc = { id: number; url: string; mimeType: string }

/**
 * SVG logos through the real server: the upload API the admin uses, and the headers a browser
 * gets when it opens a file. The upload checks themselves are covered in
 * tests/int/svg-logos.int.spec.ts and tests/int/api.int.spec.ts.
 */
test.describe('Media: SVG project logos over HTTP', () => {
  let api: APIRequestContext
  const created: number[] = []

  test.beforeAll(async () => {
    await seedTestUser()
    // Signs in through the API and sends the token as a header, as API clients do.
    const anonymous = await newRequest.newContext({ baseURL: SERVER_URL })
    const login = await anonymous.post('/api/users/login', { data: testUser })
    expect(login.ok()).toBe(true)
    const { token } = (await login.json()) as { token: string }
    await anonymous.dispose()
    api = await newRequest.newContext({
      baseURL: SERVER_URL,
      extraHTTPHeaders: { Authorization: `JWT ${token}` },
    })
  })

  test.afterAll(async () => {
    for (const id of created) {
      await api.delete(`/api/media/${id}`)
    }
    await api.dispose()
    await cleanupTestUser()
  })

  async function upload(name: string, mimeType: string, content: string | Buffer, alt: string) {
    return api.post('/api/media', {
      multipart: {
        file: { name, mimeType, buffer: Buffer.isBuffer(content) ? content : Buffer.from(content) },
        _payload: JSON.stringify({ alt }),
      },
    })
  }

  async function uploadOk(name: string, mimeType: string, content: string | Buffer) {
    const response = await upload(name, mimeType, content, 'E2E media test')
    expect(response.status(), await response.text()).toBe(201)
    const { doc } = (await response.json()) as { doc: MediaDoc }
    created.push(doc.id)
    return doc
  }

  test('accepts an SVG logo and serves it locked down, to admins and visitors alike', async () => {
    const doc = await uploadOk('e2e-logo.svg', 'image/svg+xml', CLEAN_LOGO)
    expect(doc.mimeType).toBe('image/svg+xml')
    expect(doc.url).toMatch(/^\/api\/media\/file\/.+\.svg$/)

    const file = await api.get(doc.url)
    expect(file.status()).toBe(200)
    const headers = file.headers()
    expect(headers['content-type']).toMatch(/^image\/svg\+xml/)
    expect(headers['content-security-policy']).toBe(SVG_FILE_CONTENT_SECURITY_POLICY)
    expect(headers['content-disposition']).toMatch(/^attachment/)
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(await file.text()).toBe(CLEAN_LOGO)

    // No published content uses this file, so a visitor is refused, with the same headers.
    const visitor = await newRequest.newContext({ baseURL: SERVER_URL })
    try {
      const refused = await visitor.get(doc.url)
      expect(refused.status()).toBe(403)
      expect(refused.headers()['content-security-policy']).toBe(SVG_FILE_CONTENT_SECURITY_POLICY)
    } finally {
      await visitor.dispose()
    }
  })

  test('leaves the headers of a PNG as they were', async () => {
    const doc = await uploadOk('e2e-photo.png', 'image/png', TINY_PNG)
    const file = await api.get(doc.url)
    expect(file.status()).toBe(200)
    const headers = file.headers()
    expect(headers['content-security-policy']).toContain("default-src 'self'")
    expect(headers['content-security-policy']).not.toBe(SVG_FILE_CONTENT_SECURITY_POLICY)
    expect(headers['content-disposition'] ?? '').not.toMatch(/^attachment/)
  })

  test('refuses an SVG with a script, with the message the admin shows', async () => {
    const [, svg] = MALICIOUS_SVGS.find(([, , message]) => message === SVG_MESSAGES.code)!
    const response = await upload('e2e-bad-logo.svg', 'image/svg+xml', svg, 'E2E refused SVG')
    expect(response.status()).toBe(400)
    const body = (await response.json()) as { errors: Array<{ message: string }> }
    expect(body.errors[0]?.message).toBe(SVG_MESSAGES.code)

    const found = await api.get('/api/media', {
      params: { 'where[alt][equals]': 'E2E refused SVG', limit: '1' },
    })
    expect(((await found.json()) as { totalDocs: number }).totalDocs).toBe(0)
  })
})
