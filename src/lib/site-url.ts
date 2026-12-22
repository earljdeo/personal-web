/**
 * The site's public address, used for canonical links, link previews, the sitemap and the
 * structured data. On Vercel it is the production domain from the system variable
 * VERCEL_PROJECT_PRODUCTION_URL (a host name without `https://`). Previews get the same value, so
 * every copy points search engines at the live site. Elsewhere (local, CI) it is this machine.
 */
export function getSiteUrl(env: Record<string, string | undefined> = process.env): URL {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  return new URL(host ? `https://${host}` : 'http://localhost:3000')
}
