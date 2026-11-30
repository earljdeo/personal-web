import { existsSync } from 'node:fs'
import path from 'node:path'

import { SEED_MEDIA, type SeedMediaKey } from './media'

export type ResolvedSeedFiles =
  | { error: string }
  | { files: Map<SeedMediaKey, string>; missingRequired: string[]; missingOptional: string[] }

/** Finds each seed file inside the SEED_ASSETS_DIR folder and reports what is missing. */
export function resolveSeedFiles(assetsDir: string | undefined): ResolvedSeedFiles {
  if (!assetsDir?.trim()) {
    return {
      error:
        'SEED_ASSETS_DIR is not set. Add the folder that holds the site images to .env (see .env.example).',
    }
  }
  const root = path.resolve(assetsDir.trim())
  if (!existsSync(root)) return { error: 'The SEED_ASSETS_DIR folder does not exist.' }

  const files = new Map<SeedMediaKey, string>()
  const missingRequired: string[] = []
  const missingOptional: string[] = []

  for (const key of Object.keys(SEED_MEDIA) as SeedMediaKey[]) {
    const entry: { file: string; optional?: boolean } = SEED_MEDIA[key]
    const filePath = path.join(root, entry.file)
    if (existsSync(filePath)) files.set(key, filePath)
    else if (entry.optional) missingOptional.push(entry.file)
    else missingRequired.push(entry.file)
  }

  return { files, missingRequired, missingOptional }
}
