/**
 * Fills an EMPTY database with the site's content: `npm run seed`.
 *
 * - Reads photos, logos and an optional résumé PDF from the folder in SEED_ASSETS_DIR.
 * - Stops without changing anything if the database already has content, so it can never
 *   overwrite edits made in the admin panel.
 * - Never deletes data.
 */
import { getPayload, type Payload } from 'payload'

import config from '../payload.config'
import { resolveSeedFiles } from './files'
import { SEED_MEDIA, type SeedMediaKey } from './media'
import { saveSeedContent } from './save-content'

const context = { disableRevalidate: true }

function fail(message: string): never {
  console.error(`\n[seed] ${message}\n`)
  process.exit(1)
}

async function hasExistingContent(payload: Payload): Promise<boolean> {
  const [experiences, projects, settings] = await Promise.all([
    payload.count({ collection: 'experiences' }),
    payload.count({ collection: 'projects' }),
    payload.findGlobal({ slug: 'site-settings', depth: 0, draft: true }),
  ])
  return experiences.totalDocs > 0 || projects.totalDocs > 0 || Boolean(settings.displayName)
}

async function uploadMedia(payload: Payload, files: Map<SeedMediaKey, string>) {
  const ids = new Map<SeedMediaKey, number>()

  for (const [key, filePath] of files) {
    const doc = await payload.create({
      collection: 'media',
      data: { alt: SEED_MEDIA[key].alt },
      filePath,
      context,
    })
    ids.set(key, doc.id)
    console.log(`[seed] Uploaded ${SEED_MEDIA[key].file}`)
  }

  return ids
}

async function run() {
  const resolved = resolveSeedFiles(process.env.SEED_ASSETS_DIR)
  if ('error' in resolved) fail(resolved.error)
  if (resolved.missingRequired.length > 0) {
    fail(
      `These files are missing from SEED_ASSETS_DIR:\n  - ${resolved.missingRequired.join('\n  - ')}`,
    )
  }

  const payload = await getPayload({ config })

  if (await hasExistingContent(payload)) {
    fail(
      'The database already has content, so nothing was changed. The seed only runs on an empty database.',
    )
  }

  const mediaIds = await uploadMedia(payload, resolved.files)
  await saveSeedContent(payload, mediaIds)

  if (resolved.missingOptional.length > 0) {
    console.log(
      `[seed] Note: no résumé PDF found (${resolved.missingOptional.join(', ')}). Upload it later in Admin → Resume & skills.`,
    )
  }
  console.log('[seed] Done. Open /admin to review and edit the content.')
}

// `payload run` imports this file; run the seed then exit so database connections close.
await run()
process.exit(0)
