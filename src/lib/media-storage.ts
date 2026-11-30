import { vercelBlobStorage, type VercelBlobStorageOptions } from '@payloadcms/storage-vercel-blob'
import type { Plugin } from 'payload'

import { getBlobToken } from './env'

/**
 * Where uploaded media files (photos, logos, the résumé PDF) are stored.
 *
 * - On Vercel, `BLOB_READ_WRITE_TOKEN` is set and files go to Vercel Blob, because a Vercel
 *   deployment cannot keep files on its own disk.
 * - Locally and in CI there is no token, so files stay in the git-ignored `media/` folder.
 *
 * Media privacy: visitors may only open files that published content uses
 * (`src/access/media-read.ts`). That rule only works while Payload serves the files itself, at
 * `/api/media/file/...`, and checks access first. So `disablePayloadAccessControl` must never be
 * set here: it would hand visitors the files' direct Blob URLs instead.
 */
export function getMediaStorageOptions(
  env: Record<string, string | undefined> = process.env,
): VercelBlobStorageOptions {
  const token = getBlobToken(env)

  return {
    enabled: Boolean(token),
    token,
    collections: { media: true },
    // Keep the storage columns (prefix, _objectKey) in the schema even without a token, so the
    // database and its migrations are the same locally, in CI and on Vercel.
    alwaysInsertFields: true,
    // The admin's browser uploads straight to Blob. Vercel functions reject request bodies over
    // 4.5 MB, below the 5 MB media limit. Only signed-in admins can start an upload.
    clientUploads: true,
    // Blob URLs are public to anyone who knows them, so make them unguessable. Client uploads
    // already get a random folder; this covers server-side uploads such as the seed script.
    addRandomSuffix: true,
  }
}

export function mediaStoragePlugin(env: Record<string, string | undefined> = process.env): Plugin {
  return vercelBlobStorage(getMediaStorageOptions(env))
}
