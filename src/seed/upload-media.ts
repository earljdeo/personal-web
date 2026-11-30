import type { Payload } from 'payload'

import { SEED_MEDIA, type SeedMediaKey } from './media'
import { seedContext } from './seed-context'

/** Uploads the seed's photos, logos and résumé PDF, with one Payload call and one fresh context per file. */
export async function uploadSeedMedia(
  payload: Payload,
  files: Map<SeedMediaKey, string>,
): Promise<Map<SeedMediaKey, number>> {
  const ids = new Map<SeedMediaKey, number>()

  for (const [key, filePath] of files) {
    const doc = await payload.create({
      collection: 'media',
      data: { alt: SEED_MEDIA[key].alt },
      filePath,
      context: seedContext(),
    })
    ids.set(key, doc.id)
    console.log(`[seed] Uploaded ${SEED_MEDIA[key].file}`)
  }

  return ids
}
