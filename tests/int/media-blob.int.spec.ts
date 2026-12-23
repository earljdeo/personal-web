// @vitest-environment node
// Payload's upload checks need Node's own Uint8Array, which jsdom replaces.
import type { Payload, PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { REPEATED_FILENAME_MESSAGE, SVG_NAME_MESSAGE } from '@/collections/Media'
import type { User } from '@/payload-types'

import { DUMMY_BLOB_TOKEN, startFakeBlobApi, type FakeBlobApi } from '../helpers/fake-blob-api'
import { CLEAN_LOGO, MALICIOUS_SVGS, TINY_PNG } from '../helpers/svg-fixtures'

/**
 * Media uploads through real Payload and the CI database, set up like production: Vercel Blob on
 * (token set, browser uploads allowed), so every upload goes through the real storage plugin and
 * Vercel Blob adapter, here talking to a fake Blob API on 127.0.0.1.
 *
 * Production broke on 2026-12-07 on this path: the storage plugin's follow-up save (Blob's random
 * file-name suffix) was refused by the final SVG check. CI had no Blob token, so it never ran it.
 */

const BLOB_ENV = ['BLOB_READ_WRITE_TOKEN', 'VERCEL_BLOB_API_URL', 'VERCEL_BLOB_RETRIES'] as const

let payload: Payload
let blobApi: FakeBlobApi
const created: number[] = []
// A new context object for every call: Payload keeps per-request state in it.
const context = () => ({ disableRevalidate: true })

beforeAll(async () => {
  blobApi = await startFakeBlobApi()
  // Set before the config loads: it turns Vercel Blob on when the token is present.
  process.env.BLOB_READ_WRITE_TOKEN = DUMMY_BLOB_TOKEN
  process.env.VERCEL_BLOB_API_URL = blobApi.url
  process.env.VERCEL_BLOB_RETRIES = '0'

  const { getPayload } = await import('payload')
  const { default: config } = await import('@/payload.config')
  payload = await getPayload({ config: await config })
})

afterAll(async () => {
  for (const id of created) {
    await payload.delete({ collection: 'media', id, context: context() })
  }
  await blobApi.close()
  for (const name of BLOB_ENV) delete process.env[name]
})

async function upload(name: string, mimetype: string, content: string | Buffer, alt: string) {
  const data = typeof content === 'string' ? Buffer.from(content, 'utf8') : content
  const doc = await payload.create({
    collection: 'media',
    data: { alt },
    file: { data, mimetype, name, size: data.length },
    context: context(),
  })
  created.push(doc.id)
  return doc
}

const admin = { id: 1, collection: 'users' } as User

/**
 * What the admin's browser does before saving a PNG, JPEG, WebP or PDF: it asks the storage
 * plugin's real route where to put the file, then sends the file straight to Blob.
 */
async function browserUpload(name: string) {
  const { createLocalReq } = await import('payload')
  const route = payload.config.endpoints.find(
    (endpoint) => endpoint.path === '/vercel-blob-client-upload-route',
  )
  const req = Object.assign(await createLocalReq({ user: admin }, payload), {
    searchParams: new URLSearchParams({ 'issue-client-upload': '1' }),
    json: async () => ({ collectionSlug: 'media', filename: name, mimeType: 'image/png' }),
  }) as PayloadRequest
  const issued = await (await route!.handler(req)).json()
  blobApi.blobs.set(issued.pathname, {
    pathname: issued.pathname,
    contentType: 'image/png',
    body: TINY_PNG,
  })
  // Payload verifies the signed receipt and keeps only its contents.
  const [receipt] = issued.clientUploadContext.signedReceipt.split('.')
  const { context: clientUploadContext } = JSON.parse(
    Buffer.from(receipt, 'base64url').toString('utf8'),
  )
  const file = { data: TINY_PNG, mimetype: 'image/png', name, size: TINY_PNG.length }
  return { pathname: issued.pathname as string, file: { ...file, clientUploadContext } }
}

const countWithAlt = async (alt: string) =>
  (await payload.count({ collection: 'media', where: { alt: { equals: alt } } })).totalDocs

describe('Media uploads with Vercel Blob on (production setup)', () => {
  it('uses the Vercel Blob adapter with browser uploads, as in production', () => {
    const media = payload.collections.media.config
    expect(media.upload.adapter).toBe('vercel-blob')
    expect(payload.config.endpoints.map((endpoint) => endpoint.path)).toContain(
      '/vercel-blob-client-upload-route',
    )
  })

  it('accepts the clean SVG logo and stores exactly its bytes, once', async () => {
    const doc = await upload('ci-blob-logo.svg', 'image/svg+xml', CLEAN_LOGO, 'Blob SVG test')

    expect(doc).toMatchObject({ mimeType: 'image/svg+xml', width: 120, height: 24 })
    expect(doc.filename).toMatch(/^ci-blob-logo-[A-Za-z0-9]+\.svg$/)
    expect(blobApi.blobs.get(doc.filename ?? '')?.body.toString('utf8')).toBe(CLEAN_LOGO)
    const saved = await payload.findByID({ collection: 'media', id: doc.id, depth: 0 })
    expect(saved.filename).toBe(doc.filename)
  })

  it.each(MALICIOUS_SVGS)(
    'still refuses an SVG with %s, and stores nothing',
    async (_what, svg, message) => {
      const alt = 'Refused Blob SVG test'
      const blobsBefore = blobApi.blobs.size
      await expect(upload('ci-bad-logo.svg', 'image/svg+xml', svg, alt)).rejects.toThrow(message)
      expect(blobApi.blobs.size).toBe(blobsBefore)
      expect(await countWithAlt(alt)).toBe(0)
    },
  )

  it('still refuses an SVG disguised as a PNG, and stores nothing', async () => {
    const alt = 'Refused disguised Blob SVG test'
    const blobsBefore = blobApi.blobs.size
    await expect(upload('ci-logo.png', 'image/png', CLEAN_LOGO, alt)).rejects.toThrow(
      SVG_NAME_MESSAGE,
    )
    expect(blobApi.blobs.size).toBe(blobsBefore)
    expect(await countWithAlt(alt)).toBe(0)
  })

  it('saves a browser upload where Blob has it, and refuses to reuse its name', async () => {
    const name = 'ci-browser-upload.png'
    const alt = 'Browser upload test'
    const first = await browserUpload(name)
    const save = { collection: 'media', user: admin, overrideAccess: false } as const
    const doc = await payload.create({
      ...save,
      data: { alt },
      file: first.file,
      context: context(),
    })
    created.push(doc.id)
    const readBack = () =>
      payload.findByID({ collection: 'media', id: doc.id, depth: 0, showHiddenFields: true })
    const saved = (await readBack()) as unknown as Record<string, unknown>
    expect(`${saved._objectKey}/${saved.filename}`).toBe(first.pathname)

    // The same name again. Without the check, the plugin and Payload disagree about where the
    // file is (a dead link), and replacing the file also deletes the working one.
    const again = await browserUpload(name)
    await expect(
      payload.create({ ...save, data: { alt }, file: again.file, context: context() }),
    ).rejects.toThrow(REPEATED_FILENAME_MESSAGE)
    await expect(
      payload.update({ ...save, id: doc.id, data: {}, file: again.file, context: context() }),
    ).rejects.toThrow(REPEATED_FILENAME_MESSAGE)

    expect(await countWithAlt(alt)).toBe(1)
    expect(await readBack()).toEqual(saved)
    expect(blobApi.blobs.has(first.pathname)).toBe(true)
  })

  it('keeps PNG uploads working as before', async () => {
    const doc = await upload('ci-blob-photo.png', 'image/png', TINY_PNG, 'Blob PNG test')
    expect(doc.filename).toMatch(/^ci-blob-photo-[A-Za-z0-9]+\.png$/)
    expect(blobApi.blobs.get(doc.filename ?? '')?.body.equals(TINY_PNG)).toBe(true)
  })
})
