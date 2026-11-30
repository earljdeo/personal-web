/**
 * True only in local development when no database is configured. The site then shows the
 * built-in seed content instead of Payload, so it can be previewed before a database exists.
 * Production always requires the database.
 */
export function isDevContentFallback(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.NODE_ENV === 'development' && !env.DATABASE_URL?.trim()
}
