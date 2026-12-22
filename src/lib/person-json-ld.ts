import type { SiteContent } from './content-types'

/**
 * Who the site is about, as a schema.org Person for search engines: the text of the page's
 * <script type="application/ld+json">. The values come from the CMS, so every "<" is escaped;
 * a value containing "</script>" then can't close the element early and inject markup.
 * The email address is left out on purpose: search engines don't need it.
 */
export function personJsonLd({ site, hero }: SiteContent, siteUrl: URL): string {
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.fullName,
    alternateName: site.displayName,
    jobTitle: site.jobTitle || undefined,
    url: siteUrl.href,
    // The CMS gives a path (/api/media/file/...); search engines need the full address.
    image: hero.portrait ? new URL(hero.portrait.url, siteUrl).href : undefined,
    sameAs: site.linkedin ? [site.linkedin.url] : undefined,
    address: site.location
      ? { '@type': 'PostalAddress', addressLocality: site.location }
      : undefined,
  }
  return JSON.stringify(person).replace(/</g, '\\u003c')
}
