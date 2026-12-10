import type { Access, Payload } from 'payload'

/**
 * Visitors can only open media files that published site content actually uses (portrait,
 * avatar, project and job logos, résumé PDF). Everything else in the Media library stays private
 * to admins, even if someone guesses the file URL.
 */

const CACHE_TTL_MS = 60_000
let cache: { ids: number[]; expires: number } | null = null

/** Called after content changes so newly published files become visible right away. */
export function clearPublicMediaCache(): void {
  cache = null
}

type MediaRef = number | { id: number } | null | undefined

function toId(ref: MediaRef): number | null {
  if (typeof ref === 'number') return ref
  return ref && typeof ref.id === 'number' ? ref.id : null
}

export async function getPublicMediaIds(payload: Payload): Promise<number[]> {
  if (cache && cache.expires > Date.now()) return cache.ids

  const published = { _status: { equals: 'published' as const } }
  const [home, about, resume, projects, experiences] = await Promise.all([
    payload.findGlobal({ slug: 'home', depth: 0 }),
    payload.findGlobal({ slug: 'about', depth: 0 }),
    payload.findGlobal({ slug: 'resume', depth: 0 }),
    payload.find({
      collection: 'projects',
      depth: 0,
      limit: 100,
      pagination: false,
      where: published,
    }),
    payload.find({
      collection: 'experiences',
      depth: 0,
      limit: 100,
      pagination: false,
      where: published,
    }),
  ])

  const refs: MediaRef[] = [
    home._status === 'published' ? home.portrait : null,
    about._status === 'published' ? about.avatar : null,
    resume._status === 'published' ? resume.resumeFile : null,
    ...projects.docs.flatMap((project) => [project.logo, project.logoOnDark]),
    ...experiences.docs.flatMap((job) => [job.logo, job.logoOnDark]),
  ]

  const ids = [...new Set(refs.map(toId).filter((id): id is number => id !== null))]
  cache = { ids, expires: Date.now() + CACHE_TTL_MS }
  return ids
}

export const mediaRead: Access = async ({ req }) => {
  if (req.user) return true

  const ids = await getPublicMediaIds(req.payload)
  if (ids.length === 0) return false
  return { id: { in: ids } }
}
