import type { Access, PayloadRequest } from 'payload'

/**
 * Every account in the Users collection is a site admin (there is only one role), so
 * "signed in" means "admin".
 */
export const isAdmin: Access = ({ req }) => Boolean(req.user)

/** Visitors see only published documents; admins also see drafts. */
export const publishedOrAdmin: Access = ({ req }) => {
  if (req.user) return true
  return { _status: { equals: 'published' } }
}

/**
 * Read access for content globals. Payload returns a global's unpublished draft to anyone who
 * passes `?draft=true` if read access allows it, so visitors are refused draft reads.
 */
export const publicGlobalRead: Access = ({ req }) => Boolean(req.user) || !isDraftRequest(req)

export function isDraftRequest(req: Pick<PayloadRequest, 'query'>): boolean {
  const draft = (req.query as Record<string, unknown> | undefined)?.draft
  return draft !== undefined && draft !== 'false' && draft !== false
}
