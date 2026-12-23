import type { CollectionConfig, Config, TextField } from 'payload'
import { describe, expect, it } from 'vitest'

import { mediaRead } from '@/access/media-read'
import {
  MEDIA_MAX_FILE_SIZE,
  Media,
  REPEATED_FILENAME_MESSAGE,
  rejectOversizedFile,
  rejectRepeatedFilename,
} from '@/collections/Media'
import { getMediaStorageOptions, mediaStoragePlugin } from '@/lib/media-storage'
import { BLOB_UPLOAD_API, buildContentSecurityPolicy } from '@/lib/security-headers'

// Shaped like a Vercel Blob token so the adapter accepts it. It is not a real credential, and it
// is assembled at runtime so secret scanners don't mistake it for one.
const DUMMY_TOKEN = ['vercel', 'blob', 'rw', 'teststore123', 'notarealsecret456'].join('_')

async function mediaCollectionWith(env: Record<string, string | undefined>) {
  const config = await mediaStoragePlugin(env)({ collections: [Media] } as Config)
  const media = config.collections?.find((collection) => collection.slug === 'media')
  if (!media) throw new Error('media collection missing')
  return { config, media }
}

const fieldNames = (collection: CollectionConfig) =>
  collection.fields.flatMap((field) => ('name' in field ? [field.name] : []))

const findTextField = (collection: CollectionConfig, name: string) =>
  collection.fields.find((field) => 'name' in field && field.name === name) as TextField | undefined

const uploadOptions = (collection: CollectionConfig) =>
  typeof collection.upload === 'object' ? collection.upload : {}

describe('media storage', () => {
  it('keeps uploads in the local media folder without a Blob token', async () => {
    expect(getMediaStorageOptions({}).enabled).toBe(false)
    expect(getMediaStorageOptions({ BLOB_READ_WRITE_TOKEN: '  ' }).enabled).toBe(false)

    const { config, media } = await mediaCollectionWith({})
    expect(uploadOptions(media).disableLocalStorage).not.toBe(true)
    expect(uploadOptions(media).handlers ?? []).toHaveLength(0)
    expect(config.endpoints ?? []).toHaveLength(0)
  })

  it('uses Vercel Blob with browser uploads when the token is set', async () => {
    const options = getMediaStorageOptions({ BLOB_READ_WRITE_TOKEN: DUMMY_TOKEN })
    expect(options).toMatchObject({ enabled: true, clientUploads: true, addRandomSuffix: true })

    const { config, media } = await mediaCollectionWith({ BLOB_READ_WRITE_TOKEN: DUMMY_TOKEN })
    expect(uploadOptions(media).disableLocalStorage).toBe(true)
    expect(config.endpoints?.map((endpoint) => endpoint.path)).toEqual([
      '/vercel-blob-client-upload-route',
    ])
  })

  it('still serves files through Payload, so visitors only get files published content uses', async () => {
    // disablePayloadAccessControl would hand out direct Blob URLs and skip src/access/media-read.ts.
    expect(getMediaStorageOptions({ BLOB_READ_WRITE_TOKEN: DUMMY_TOKEN }).collections).toEqual({
      media: true,
    })

    const { media } = await mediaCollectionWith({ BLOB_READ_WRITE_TOKEN: DUMMY_TOKEN })
    expect(media.access?.read).toBe(mediaRead)
    // Payload checks read access, then this handler streams the file from Blob.
    expect(uploadOptions(media).handlers).toHaveLength(1)

    const urlField = findTextField(media, 'url')
    const afterRead = urlField?.hooks?.afterRead?.[0]
    if (!afterRead) throw new Error('url field has no afterRead hook')
    const url = await afterRead({
      data: { filename: 'portrait.jpg', prefix: '' },
      value: '/api/media/file/portrait.jpg',
    } as unknown as Parameters<typeof afterRead>[0])
    expect(url).toBe('/api/media/file/portrait.jpg')
  })

  it('has the same database fields with and without the token, so migrations match', async () => {
    const local = await mediaCollectionWith({})
    const blob = await mediaCollectionWith({ BLOB_READ_WRITE_TOKEN: DUMMY_TOKEN })
    expect(fieldNames(local.media)).toEqual(fieldNames(blob.media))
    expect(fieldNames(local.media)).toEqual(expect.arrayContaining(['prefix', '_objectKey']))
  })
})

describe('media upload size', () => {
  const run = (data: Record<string, unknown>) =>
    rejectOversizedFile({ data } as unknown as Parameters<typeof rejectOversizedFile>[0])

  it('rejects files over 5 MB, including browser uploads that skip the server limit', () => {
    expect(() => run({ filesize: MEDIA_MAX_FILE_SIZE + 1 })).toThrow('larger than 5 MB')
  })

  it('accepts files up to 5 MB and saves without a new file', () => {
    expect(run({ filesize: MEDIA_MAX_FILE_SIZE })).toEqual({ filesize: MEDIA_MAX_FILE_SIZE })
    expect(run({ alt: 'Portrait' })).toEqual({ alt: 'Portrait' })
  })
})

describe('browser uploads that reuse a file name', () => {
  const args = { data: {} }
  const run = (operation: string, clientUploadContext?: unknown) =>
    rejectRepeatedFilename({
      args,
      operation,
      req: { file: { name: 'cv.pdf', clientUploadContext } },
    } as unknown as Parameters<typeof rejectRepeatedFilename>[0])

  it('refuses them, for new files and for replacements', () => {
    expect(Media.hooks?.beforeOperation).toContain(rejectRepeatedFilename)
    for (const operation of ['create', 'update']) {
      expect(() => run(operation, { allowOverwrite: true, prefix: '' })).toThrow(
        REPEATED_FILENAME_MESSAGE,
      )
    }
  })

  it('lets new names and server uploads through', () => {
    expect(run('create', { _objectKey: 'a-folder', prefix: '' })).toBe(args)
    expect(run('create')).toBe(args)
  })
})

describe('content security policy for Blob uploads', () => {
  it('allows the Blob upload API only when Blob storage is on', () => {
    expect(buildContentSecurityPolicy(false)).not.toContain('vercel.com')
    expect(buildContentSecurityPolicy(false, { allowBlobUploads: true })).toContain(
      `connect-src 'self' ${BLOB_UPLOAD_API};`,
    )
  })

  it('never lets pages load images or scripts from Blob', () => {
    const csp = buildContentSecurityPolicy(false, { allowBlobUploads: true })
    expect(csp).toContain("img-src 'self' data: blob:;")
    expect(csp).toContain("script-src 'self' 'unsafe-inline';")
    expect(csp).not.toContain('blob.vercel-storage.com')
  })
})
