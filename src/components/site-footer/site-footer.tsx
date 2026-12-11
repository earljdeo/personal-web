'use client'

import { scrollToTarget } from '@/components/site-header/scroll-to-target'
import { Button } from '@/components/ui/button'

type Props = {
  copyright: string
  tagline: string
}

/** The footer row on the ink band, with "Back to top", which scrolls home and focuses the h1. */
export function SiteFooter({ copyright, tagline }: Props) {
  return (
    <footer className="site-footer">
      <div className="site-footer-row">
        <p>{copyright}</p>
        {tagline ? <p>{tagline}</p> : null}
        <Button icon="arrow-up" onClick={() => scrollToTarget('home')}>
          Back to top
        </Button>
      </div>
    </footer>
  )
}
