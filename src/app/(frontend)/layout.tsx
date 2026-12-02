import type { Metadata, Viewport } from 'next'
import { Inter, JetBrains_Mono, Space_Grotesk } from 'next/font/google'
import React from 'react'
import { Analytics } from '@vercel/analytics/next'

import { getSiteContent } from '@/lib/content'

// Bootstrap first, then the site's own global styles, which win by source order.
import '@/styles/bootstrap.scss'
import '@/styles/site.scss'

// Self-hosted at build time by next/font: no requests to Google from visitors' browsers.
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-space-grotesk',
  display: 'swap',
})
const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
})
const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

/**
 * Enables the hero intro animation only when motion is allowed (design handoff §6). The class is
 * removed after 4 s as a safety net, so nothing can stay hidden. Static string, no user data.
 */
const MOTION_SCRIPT = `(function(){try{var d=document.documentElement;if(window.matchMedia('(prefers-reduced-motion: no-preference)').matches){d.classList.add('js-anim');setTimeout(function(){d.classList.remove('js-anim')},4000)}}catch(e){}})();`

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await getSiteContent()
  return {
    title: site.seo.title,
    description: site.seo.description || undefined,
  }
}

export const viewport: Viewport = {
  themeColor: '#0a0c10',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The motion script adds a class to <html> before React hydrates.
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetBrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: MOTION_SCRIPT }} />
      </head>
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
