// @vitest-environment node
import type { CollectionConfig, Config, PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  Media,
  SVG_NAME_MESSAGE,
  SVG_UPLOAD_FROM_COMPUTER_MESSAGE,
  isBlobSuffixRename,
  requireCheckedSvg,
} from '@/collections/Media'
import { mediaStoragePlugin } from '@/lib/media-storage'
import { SVG_MESSAGES } from '@/lib/svg-logo-check'

import { DUMMY_BLOB_TOKEN, startFakeBlobApi, type FakeBlobApi } from '../helpers/fake-blob-api'
import { CLEAN_LOGO, MALICIOUS_SVGS, TINY_PNG } from '../helpers/svg-fixtures'

/**
 * SVG logos on production's upload path: Vercel Blob on (token set, browser uploads allowed),
 * with Payload's real storage plugin and Vercel Blob adapter, talking to a fake Blob API.
 *
 * With Blob on, every upload ends with a second, internal save: Blob adds a random suffix to the
 * file name, and the plugin saves the new name without the file attached. The final SVG check
 * refused that save, which broke SVG uploads in production on 2026-12-07; CI never had Blob on.
 *
 * Payload's create and update operations are replayed here with the collection's real hooks, in
 * Payload's order. tests/int/media-blob.int.spec.ts runs the same flow through real Payload and
 * the CI database.
 */

type Doc = Record<string, unknown> & { id: number; filename: string }
type UploadFile = { name: string; mimetype: string; data: Buffer; size: number }

const uploadFile = (name: string, mimetype: string, content: string | Buffer): UploadFile => {
  const data = typeof content === 'string' ? Buffer.from(content, 'utf8') : content
  return { name, mimetype, data, size: data.length }
}

let blobApi: FakeBlobApi
let media: CollectionConfig
const savedDocs = new Map<number, Doc>()
let nextId = 1

beforeAll(async () => {
  blobApi = await startFakeBlobApi()
  vi.stubEnv('VERCEL_BLOB_API_URL', blobApi.url)
  vi.stubEnv('VERCEL_BLOB_RETRIES', '0')
  const config = await mediaStoragePlugin({ BLOB_READ_WRITE_TOKEN: DUMMY_BLOB_TOKEN })({
    collections: [Media],
  } as Config)
  const found = config.collections?.find((collection) => collection.slug === 'media')
  if (!found) throw new Error('media collection missing')
  media = found
})

afterAll(async () => {
  vi.unstubAllEnvs()
  await blobApi.close()
})

type HookArgs = Record<string, unknown>
const call = (hook: unknown, args: HookArgs) => (hook as (args: HookArgs) => unknown)(args)

async function runBeforeOperation(operation: string, args: HookArgs, req: PayloadRequest) {
  for (const hook of media.hooks?.beforeOperation ?? []) {
    args = ((await call(hook, { args, collection: media, context: req.context, operation, req })) ??
      args) as HookArgs
  }
  return args
}

async function runBeforeChange(
  operation: string,
  data: HookArgs,
  originalDoc: Doc | undefined,
  req: PayloadRequest,
) {
  for (const hook of media.hooks?.beforeChange ?? []) {
    data = ((await call(hook, {
      collection: media,
      context: req.context,
      data,
      operation,
      originalDoc,
      req,
    })) ?? data) as HookArgs
  }
  return data
}

async function runAfterChange(
  operation: string,
  doc: Doc,
  previousDoc: Doc | HookArgs,
  req: PayloadRequest,
) {
  for (const hook of media.hooks?.afterChange ?? []) {
    doc = ((await call(hook, {
      collection: media,
      context: req.context,
      doc,
      operation,
      previousDoc,
      req,
    })) ?? doc) as Doc
  }
  return doc
}

/** Payload's update operation, as the storage plugin calls it for its follow-up save. */
async function update({ id, data, req }: { id: number; data: HookArgs; req: PayloadRequest }) {
  const originalDoc = savedDocs.get(id)
  if (!originalDoc) throw new Error(`no media ${id}`)
  const args = await runBeforeOperation('update', { id, data, req }, req)
  const changed = await runBeforeChange('update', { ...(args.data as HookArgs) }, originalDoc, req)
  const doc = { ...originalDoc, ...changed } as Doc
  savedDocs.set(id, doc)
  return runAfterChange('update', doc, originalDoc, req)
}

function makeReq(file?: UploadFile): PayloadRequest {
  const logger = { warn: vi.fn(), error: vi.fn(), info: vi.fn() }
  return {
    file,
    context: { disableRevalidate: true },
    query: {},
    user: { id: 1 },
    payload: { logger, update },
  } as unknown as PayloadRequest
}

/** Payload's create operation for an upload: checks, the database insert, then storage. */
async function create(file: UploadFile, alt: string): Promise<Doc> {
  const req = makeReq(file)
  const args = await runBeforeOperation('create', { data: { alt }, req }, req)
  // What Payload's generateFileData adds. It stores SVGs as image/svg+xml.
  const fileData = {
    filename: file.name,
    mimeType: /\.svg$/i.test(file.name) ? 'image/svg+xml' : file.mimetype,
    filesize: file.size,
    width: 120,
    height: 24,
  }
  const data = await runBeforeChange(
    'create',
    { ...(args.data as HookArgs), ...fileData },
    undefined,
    req,
  )
  const doc = { ...data, id: nextId++ } as Doc
  savedDocs.set(doc.id, doc)
  try {
    return await runAfterChange('create', doc, {}, req)
  } catch (error) {
    // Payload rolls the database transaction back.
    savedDocs.delete(doc.id)
    throw error
  }
}

describe('SVG logo uploads with Vercel Blob on (production setup)', () => {
  it('runs on the real Vercel Blob adapter', () => {
    const upload = media.upload as { adapter?: string; disableLocalStorage?: boolean }
    expect(upload.adapter).toBe('vercel-blob')
    expect(upload.disableLocalStorage).toBe(true)
  })

  it('accepts the clean logo: stored once, under Blob’s name, with the exact bytes', async () => {
    const doc = await create(uploadFile('blob-logo.svg', 'image/svg+xml', CLEAN_LOGO), 'Logo')

    expect(doc.filename).toMatch(/^blob-logo-[A-Za-z0-9]+\.svg$/)
    expect(savedDocs.get(doc.id)?.filename).toBe(doc.filename)
    const stored = blobApi.blobs.get(doc.filename)
    expect(stored?.body.toString('utf8')).toBe(CLEAN_LOGO)
    expect(stored?.contentType).toBe('image/svg+xml')
  })

  it.each(MALICIOUS_SVGS)(
    'still refuses an SVG with %s, before anything is stored',
    async (_what, svg, message) => {
      const blobsBefore = blobApi.blobs.size
      const docsBefore = savedDocs.size
      await expect(create(uploadFile('bad.svg', 'image/svg+xml', svg), 'Bad')).rejects.toThrow(
        message,
      )
      expect(blobApi.blobs.size).toBe(blobsBefore)
      expect(savedDocs.size).toBe(docsBefore)
    },
  )

  it('still refuses an SVG disguised as a PNG, before anything is stored', async () => {
    const blobsBefore = blobApi.blobs.size
    await expect(
      create(uploadFile('logo.png', 'image/png', CLEAN_LOGO), 'Disguised'),
    ).rejects.toThrow(SVG_NAME_MESSAGE)
    expect(blobApi.blobs.size).toBe(blobsBefore)
  })

  it('keeps PNG uploads working as before', async () => {
    const doc = await create(uploadFile('photo.png', 'image/png', TINY_PNG), 'Photo')
    expect(doc.filename).toMatch(/^photo-[A-Za-z0-9]+\.png$/)
    expect(blobApi.blobs.get(doc.filename)?.body.equals(TINY_PNG)).toBe(true)
  })
})

describe('the storage rename that the final SVG check allows', () => {
  const original = { filename: 'logo.svg', mimeType: 'image/svg+xml', filesize: 900, width: 120 }
  const renamed = { ...original, filename: 'logo-AbC123xyz.svg' }

  const pluginContext = (file = uploadFile('logo.svg', 'image/svg+xml', CLEAN_LOGO)) => ({
    skipCloudStorage: true,
    _payloadCloudStorage: { file },
  })

  const gate = (data: HookArgs, originalDoc: HookArgs, context: HookArgs) =>
    requireCheckedSvg({
      data,
      operation: 'update',
      originalDoc,
      req: makeReqWithContext(context),
    } as never)

  function makeReqWithContext(context: HookArgs): PayloadRequest {
    const req = makeReq()
    req.context = context
    return req
  }

  it('allows only Blob’s suffix, after checking the uploaded bytes again', async () => {
    await expect(gate(renamed, original, pluginContext())).resolves.toEqual(renamed)
  })

  it('refuses when the uploaded bytes fail the check', async () => {
    const [, script] = MALICIOUS_SVGS.find(([, , message]) => message === SVG_MESSAGES.code)!
    await expect(
      gate(renamed, original, pluginContext(uploadFile('logo.svg', 'image/svg+xml', script))),
    ).rejects.toThrow(SVG_MESSAGES.code)
  })

  it.each([
    [
      'outside the storage plugin’s save',
      { _payloadCloudStorage: pluginContext()._payloadCloudStorage },
    ],
    ['without the uploaded file', { skipCloudStorage: true }],
  ])('refuses a rename %s', async (_when, context) => {
    await expect(gate(renamed, original, context)).rejects.toThrow(SVG_UPLOAD_FROM_COMPUTER_MESSAGE)
  })

  it.each([
    ['another name', 'other-AbC123xyz.svg'],
    ['another extension', 'logo-AbC123xyz.svgz'],
    ['a suffix that isn’t Blob’s', 'logo-AbC_12.svg'],
    ['two suffixes', 'logo-AbC-123.svg'],
    ['no suffix', 'logo-.svg'],
  ])('refuses a rename to %s', async (_what, filename) => {
    await expect(gate({ ...original, filename }, original, pluginContext())).rejects.toThrow(
      SVG_UPLOAD_FROM_COMPUTER_MESSAGE,
    )
  })

  it('refuses a rename that also changes the file details', async () => {
    for (const change of [{ mimeType: 'text/xml' }, { filesize: 901 }, { width: 121 }]) {
      expect(
        isBlobSuffixRename({
          data: { ...renamed, ...change },
          originalDoc: original,
          req: { context: pluginContext() },
        }),
      ).toBe(false)
    }
  })

  it('refuses a new SVG without a file on create, whatever the context says', async () => {
    await expect(
      requireCheckedSvg({
        data: renamed,
        operation: 'create',
        originalDoc: undefined,
        req: makeReqWithContext(pluginContext()),
      } as never),
    ).rejects.toThrow(SVG_UPLOAD_FROM_COMPUTER_MESSAGE)
  })
})
