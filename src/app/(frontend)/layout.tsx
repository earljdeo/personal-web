import type { Metadata, Viewport } from 'next'
import { Big_Shoulders, Host_Grotesk } from 'next/font/google'
import React, { type CSSProperties } from 'react'
import { Analytics } from '@vercel/analytics/next'

import { getSiteContent } from '@/lib/content'
import { getSiteUrl } from '@/lib/site-url'

// Bootstrap first, then the site's own global styles, which win by source order.
import '@/styles/bootstrap.scss'
import '@/styles/site.scss'

// Self-hosted at build time by next/font: no requests to Google from visitors' browsers. One
// variable file each covers every weight the design uses; the display face's optical-size axis
// gives its large-size cut automatically.
const bigShoulders = Big_Shoulders({ subsets: ['latin'], axes: ['opsz'], display: 'swap' })
const hostGrotesk = Host_Grotesk({ subsets: ['latin'], display: 'swap' })

/**
 * The font families as the custom properties _tokens.scss reads, set inline on <html>. This
 * replaces next/font's generated `.variable` classes, so the page has no hashed class names.
 */
const FONT_VARIABLES = {
  '--font-big-shoulders': bigShoulders.style.fontFamily,
  '--font-host-grotesk': hostGrotesk.style.fontFamily,
} as CSSProperties

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await getSiteContent()
  const title = site.seo.title
  const description = site.seo.description || undefined
  return {
    metadataBase: getSiteUrl(),
    title,
    description,
    alternates: { canonical: '/' },
    // The share image is opengraph-image.png (and its .alt.txt) beside this file. The X card
    // reuses the Open Graph title, description and image.
    openGraph: {
      type: 'website',
      url: '/',
      siteName: site.displayName,
      locale: 'en_US',
      title,
      description,
    },
    twitter: { card: 'summary_large_image' },
    // Proves ownership to Google Search Console. Public by design; removing it revokes access.
    verification: { google: 'uelvFh3FmaTM9j-GBmb1goD5WDJHgoWA43KNG314Rzc' },
  }
}

export const viewport: Viewport = {
  // The hero's studio black, the first thing on screen.
  themeColor: '#060403',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={FONT_VARIABLES}>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {children}
        {/* Analytics only on Vercel: its script 404s elsewhere, and the dev CSP blocks it. */}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  )
}
