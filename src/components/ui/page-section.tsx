import type { ReactNode } from 'react'

import type { SectionId } from '@/lib/content-types'

type Props = {
  id: Exclude<SectionId, 'home'>
  /** The band colour: ink or paper. Pills, rules and focus rings inside follow it. */
  band: 'dark' | 'light'
  /** id of the section's heading. */
  labelledBy: string
  className?: string
  children: ReactNode
}

/** A full-width band of the page after the hero. Each section lays out its own content. */
export function PageSection({ id, band, labelledBy, className, children }: Props) {
  return (
    <section
      id={id}
      className={['page-section', `page-section--${band}`, className].filter(Boolean).join(' ')}
      aria-labelledby={labelledBy}
    >
      {children}
    </section>
  )
}
