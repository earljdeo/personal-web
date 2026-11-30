import { readFile } from 'node:fs/promises'

import { getDevAssetPath } from '@/lib/dev-fallback'
import { isDevContentFallback } from '@/lib/runtime-mode'
import { SEED_MEDIA, isSeedMediaKey } from '@/seed/media'

/**
 * DEVELOPMENT ONLY: serves the seed images for the no-database preview.
 * Only the fixed keys in SEED_MEDIA are accepted, so no path from the request ever reaches the
 * file system. Returns 404 in production or when a database is configured.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (!isDevContentFallback() || !isSeedMediaKey(key)) return notFound()

  const filePath = getDevAssetPath(key)
  if (!filePath) return notFound()

  const body = await readFile(filePath)
  return new Response(new Uint8Array(body), {
    headers: {
      'Content-Type': SEED_MEDIA[key].mimeType,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function notFound() {
  return new Response('Not found', { status: 404 })
}
