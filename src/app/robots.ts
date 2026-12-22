import type { MetadataRoute } from 'next'

import { getSiteUrl } from '@/lib/site-url'

/**
 * /robots.txt. Only the production deployment may be crawled; previews, local and CI copies ask
 * every crawler to stay away. Media files (/api/media/file/...) stay open, so search engines can
 * show the photos.
 */
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV !== 'production') {
    return { rules: { userAgent: '*', disallow: '/' } }
  }

  return {
    rules: { userAgent: '*', allow: '/', disallow: '/admin' },
    sitemap: new URL('/sitemap.xml', getSiteUrl()).href,
  }
}
