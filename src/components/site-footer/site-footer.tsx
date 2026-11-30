'use client'

import { scrollToSection } from '@/components/site-header/scroll-to-section'
import { Button } from '@/components/ui/button'

import styles from './site-footer.module.scss'

type Props = {
  copyright: string
  tagline: string
}

/** Footer (design handoff §3.16) with "Back to top", which scrolls home and focuses the H1. */
export function SiteFooter({ copyright, tagline }: Props) {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.text}>
          <p className={styles.copyright}>{copyright}</p>
          {tagline ? <p className={styles.tagline}>{tagline}</p> : null}
        </div>
        <Button
          variant="ghost"
          icon="arrow-up"
          onClick={() => {
            history.replaceState(history.state, '', `${location.pathname}${location.search}`)
            scrollToSection('home')
          }}
        >
          Back to top
        </Button>
      </div>
    </footer>
  )
}
