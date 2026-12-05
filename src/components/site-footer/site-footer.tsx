'use client'

import { scrollToTarget } from '@/components/site-header/scroll-to-target'
import { Button } from '@/components/ui/button'

type Props = {
  copyright: string
  tagline: string
}

/** Footer (design handoff §3.16) with "Back to top", which scrolls home and focuses the H1. */
export function SiteFooter({ copyright, tagline }: Props) {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-text">
          <p className="site-footer-copyright">{copyright}</p>
          {tagline ? <p className="site-footer-tagline">{tagline}</p> : null}
        </div>
        <Button
          variant="ghost"
          icon="arrow-up"
          className="site-footer-top-button"
          onClick={() => {
            history.replaceState(history.state, '', `${location.pathname}${location.search}`)
            scrollToTarget('home')
          }}
        >
          Back to top
        </Button>
      </div>
    </footer>
  )
}
