import { existsSync } from 'node:fs'
import path from 'node:path'

import type { Media } from '../payload-types'
import { buildSeedContent } from '../seed/content'
import { SEED_MEDIA, type SeedMediaKey } from '../seed/media'
import type { ContentDocs } from './content-mapper'

/**
 * DEVELOPMENT ONLY. Builds the same documents Payload would return, from the seed content, so
 * the site can be previewed before a database exists. Images are served by the
 * /dev-assets/[key] route from the folder in SEED_ASSETS_DIR (nothing is copied or committed).
 *
 * To remove the fallback later: delete this file, the dev-assets route and the branch in
 * src/lib/content.ts.
 */

export const DEV_ASSET_ROUTE = '/dev-assets'

/** Absolute path of a seed file, or null when SEED_ASSETS_DIR or the file is missing. */
export function getDevAssetPath(
  key: SeedMediaKey,
  env: Record<string, string | undefined> = process.env,
): string | null {
  const dir = env.SEED_ASSETS_DIR?.trim()
  if (!dir) return null
  const filePath = path.join(path.resolve(dir), SEED_MEDIA[key].file)
  return existsSync(filePath) ? filePath : null
}

function toFallbackMedia(key: SeedMediaKey, id: number): Media | null {
  if (!getDevAssetPath(key)) return null
  const entry: { alt: string; mimeType: string; file: string; width?: number; height?: number } =
    SEED_MEDIA[key]
  const now = new Date(0).toISOString()

  return {
    id,
    alt: entry.alt,
    url: `${DEV_ASSET_ROUTE}/${key}`,
    filename: path.basename(entry.file),
    mimeType: entry.mimeType,
    width: entry.width ?? null,
    height: entry.height ?? null,
    createdAt: now,
    updatedAt: now,
  }
}

export function buildFallbackDocs(): ContentDocs {
  const keys = Object.keys(SEED_MEDIA) as SeedMediaKey[]
  const content = buildSeedContent((key) => toFallbackMedia(key, keys.indexOf(key) + 1))
  const now = new Date(0).toISOString()

  return {
    siteSettings: content.siteSettings,
    home: content.home,
    about: content.about,
    resume: content.resume,
    experienceSection: content.experienceSection,
    contactSection: content.contactSection,
    testimonialsSection: content.testimonialsSection,
    experiences: content.experiences.map((doc, i) => ({
      ...doc,
      id: i + 1,
      createdAt: now,
      updatedAt: now,
    })),
    projects: content.projects.map((doc, i) => ({
      ...doc,
      id: i + 1,
      createdAt: now,
      updatedAt: now,
    })),
    // The seed has no testimonials (they are other people's words), so the section stays hidden.
    testimonials: [],
  }
}
