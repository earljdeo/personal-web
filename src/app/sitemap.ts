import type { MetadataRoute } from 'next'

import { getSiteUrl } from '@/lib/site-url'

/**
 * /sitemap.xml: the one-page site. No lastModified: this file is built once per deployment and
 * publishing content only rebuilds the homepage, so a content date here would go stale.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: getSiteUrl().href }]
}
