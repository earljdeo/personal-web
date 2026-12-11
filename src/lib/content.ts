import { cache } from 'react'

import type { ContentDocs } from './content-mapper'
import { toSiteContent } from './content-mapper'
import type { SiteContent } from './content-types'
import { isDevContentFallback } from './runtime-mode'

/**
 * The ONE place the site reads its content.
 *
 * - Normally: from Payload (published content only).
 * - Development without DATABASE_URL: from the built-in seed content, with a console note.
 *   Production always uses the database.
 */

let hasLoggedFallback = false

async function loadFromPayload(): Promise<ContentDocs> {
  // Imported lazily: loading the Payload config requires DATABASE_URL and PAYLOAD_SECRET.
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@payload-config'),
  ])
  const payload = await getPayload({ config })
  const published = { _status: { equals: 'published' as const } }

  const [
    siteSettings,
    home,
    about,
    resume,
    experienceSection,
    contactSection,
    testimonialsSection,
    experiences,
    projects,
    testimonials,
  ] = await Promise.all([
    payload.findGlobal({ slug: 'site-settings', depth: 0 }),
    payload.findGlobal({ slug: 'home', depth: 1 }),
    payload.findGlobal({ slug: 'about', depth: 1 }),
    payload.findGlobal({ slug: 'resume', depth: 1 }),
    payload.findGlobal({ slug: 'experience-section', depth: 0 }),
    payload.findGlobal({ slug: 'contact-section', depth: 0 }),
    payload.findGlobal({ slug: 'testimonials-section', depth: 0 }),
    // Depth 1, so each job's logo comes with its URL and size.
    payload.find({
      collection: 'experiences',
      where: published,
      sort: '-startDate',
      depth: 1,
      limit: 50,
      pagination: false,
    }),
    payload.find({
      collection: 'projects',
      where: published,
      sort: '_order',
      depth: 1,
      limit: 50,
      pagination: false,
    }),
    payload.find({
      collection: 'testimonials',
      where: published,
      sort: '_order',
      depth: 0,
      limit: 50,
      pagination: false,
    }),
  ])

  return {
    siteSettings,
    home,
    about,
    resume,
    experienceSection,
    contactSection,
    testimonialsSection,
    experiences: experiences.docs,
    projects: projects.docs,
    testimonials: testimonials.docs,
  }
}

async function loadFromDevFallback(): Promise<ContentDocs> {
  const { buildFallbackDocs, getDevAssetPath } = await import('./dev-fallback')

  if (!hasLoggedFallback) {
    hasLoggedFallback = true
    console.info(
      '[content] DATABASE_URL is empty, so the site is showing the built-in seed content (development only). ' +
        'Add DATABASE_URL to .env and run "npm run seed" to edit the content in Payload.',
    )
    if (!getDevAssetPath('portrait')) {
      console.info(
        '[content] Set SEED_ASSETS_DIR in .env to show the photos and logos in this preview.',
      )
    }
  }

  return buildFallbackDocs()
}

/** Cached per request, so the page and its metadata share one load. */
export const getSiteContent = cache(async (): Promise<SiteContent> => {
  const docs = isDevContentFallback() ? await loadFromDevFallback() : await loadFromPayload()
  return toSiteContent(docs)
})
