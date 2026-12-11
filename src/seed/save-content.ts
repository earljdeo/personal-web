import type { Payload } from 'payload'

import type { User } from '../payload-types'
import { buildSeedContent } from './content'
import type { SeedMediaKey } from './media'
import { seedContext } from './seed-context'

/**
 * Payload 3.94 does not pass `overrideAccess` to field validation when a global is updated, so
 * the upload fields (portrait, avatar, résumé) are checked with the public media rules. Those
 * hide every file that published content doesn't use yet, which is all of them during a seed.
 * Saving the globals as a system user passes that check. The user is never saved anywhere.
 * Remove this once Payload passes `overrideAccess` through for globals.
 */
const SEED_USER = { id: 0, collection: 'users', email: 'seed@localhost' } as unknown as User

/** Saves all section content, experiences and projects, linking the uploaded media by key. */
export async function saveSeedContent(
  payload: Payload,
  mediaIds: Map<SeedMediaKey, number>,
): Promise<void> {
  const content = buildSeedContent((key) => mediaIds.get(key) ?? null)
  // A function, so every call gets its own fresh context object (see seed-context.ts).
  const globalArgs = () => ({ context: seedContext(), user: SEED_USER, overrideAccess: true })

  await payload.updateGlobal({ slug: 'site-settings', data: content.siteSettings, ...globalArgs() })
  await payload.updateGlobal({ slug: 'home', data: content.home, ...globalArgs() })
  await payload.updateGlobal({ slug: 'about', data: content.about, ...globalArgs() })
  await payload.updateGlobal({ slug: 'resume', data: content.resume, ...globalArgs() })
  await payload.updateGlobal({
    slug: 'experience-section',
    data: content.experienceSection,
    ...globalArgs(),
  })
  await payload.updateGlobal({
    slug: 'contact-section',
    data: content.contactSection,
    ...globalArgs(),
  })
  await payload.updateGlobal({
    slug: 'testimonials-section',
    data: content.testimonialsSection,
    ...globalArgs(),
  })
  console.log('[seed] Saved the site settings and section content')

  for (const experience of content.experiences) {
    await payload.create({ collection: 'experiences', data: experience, context: seedContext() })
  }
  console.log(`[seed] Added ${content.experiences.length} experiences`)

  // Created in display order; the orderable collection keeps this order.
  for (const project of content.projects) {
    await payload.create({ collection: 'projects', data: project, context: seedContext() })
  }
  console.log(`[seed] Added ${content.projects.length} projects`)
}
