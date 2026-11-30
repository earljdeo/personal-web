/**
 * Server-side environment variables that the CMS (Payload) needs.
 * Keep this list in sync with `.env.example`.
 */
export const REQUIRED_SERVER_ENV = ['DATABASE_URL', 'PAYLOAD_SECRET'] as const

export type RequiredServerEnvName = (typeof REQUIRED_SERVER_ENV)[number]

/**
 * Returns the value of a required server-side environment variable.
 *
 * Throws when the variable is missing or blank. The error names the variable but never
 * includes its value, so it is safe to show in logs and the dev error overlay.
 */
export function requireEnv(
  name: RequiredServerEnvName,
  env: Record<string, string | undefined> = process.env,
): string {
  const value = env[name]

  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(
      `Missing required environment variable ${name}. ` +
        `Copy .env.example to .env and set ${name} (see README.md).`,
    )
  }

  return value
}

/**
 * Set by `npm run migrate` (see package.json). It asks for the direct database connection
 * whatever NODE_ENV is, because the hosting build may run migrations with NODE_ENV=production.
 */
export const DIRECT_CONNECTION_FLAG = { name: 'DATABASE_CONNECTION', value: 'direct' } as const

/**
 * Returns the PostgreSQL connection string Payload should use.
 *
 * Neon provides two strings. `DATABASE_URL` goes through Neon's connection pooler (PgBouncer in
 * transaction mode); `DATABASE_URL_UNPOOLED` connects directly. Neon recommends the pooled one
 * for app queries and the direct one for schema changes, which the pooler isn't meant for:
 * - Database migrations (`npm run migrate`, which sets `DATABASE_CONNECTION=direct`):
 *   `DATABASE_URL_UNPOOLED`, even when `NODE_ENV=production`.
 * - Production server and build (`NODE_ENV=production`): `DATABASE_URL`.
 * - Everything else (the dev server, which pushes schema changes, and the seed):
 *   `DATABASE_URL_UNPOOLED`.
 * Without `DATABASE_URL_UNPOOLED` (for example a plain local or CI PostgreSQL), every case uses
 * `DATABASE_URL`. The exception is migrations on Vercel (`VERCEL` is set): there the database is
 * always Neon, so a missing direct URL is a configuration mistake and migrations stop with an
 * error instead of quietly running through the pooler.
 *
 * `sslmode=require` is upgraded to `verify-full`, the mode Neon recommends. The Neon CLI writes
 * `require`, which also makes node-postgres print a security warning.
 */
export function resolveDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
  const pooled = requireEnv('DATABASE_URL', env)
  const direct = env.DATABASE_URL_UNPOOLED?.trim()
  const isMigration = env[DIRECT_CONNECTION_FLAG.name] === DIRECT_CONNECTION_FLAG.value

  if (isMigration && !direct && env.VERCEL?.trim()) {
    throw new Error(
      'Missing environment variable DATABASE_URL_UNPOOLED. On Vercel, database migrations ' +
        "must use Neon's direct (unpooled) connection, so they stopped without changing " +
        'anything. Add DATABASE_URL_UNPOOLED for this environment (Preview or Production) in ' +
        'the Vercel project settings, then redeploy.',
    )
  }

  const wantsDirect = isMigration || env.NODE_ENV !== 'production'
  const url = wantsDirect && direct ? direct : pooled

  return url.replace(/([?&])sslmode=require(?=&|$)/, '$1sslmode=verify-full')
}

/**
 * Returns the Vercel Blob read/write token, or undefined when it is not set.
 *
 * Vercel adds `BLOB_READ_WRITE_TOKEN` when a Blob store is connected to the project. Without it
 * (local development, CI) uploads stay in the git-ignored `media/` folder.
 */
export function getBlobToken(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  return env.BLOB_READ_WRITE_TOKEN?.trim() || undefined
}

/**
 * Returns the Resend API key, or undefined when it is not set.
 *
 * With the key, the contact form emails messages through Resend's API, and Payload sends its own
 * emails (such as password resets) through Resend too. Without it (CI, local development without
 * a key) nothing is emailed and the contact form says it isn't working. The key is never logged.
 */
export function getResendApiKey(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  return env.RESEND_API_KEY?.trim() || undefined
}
