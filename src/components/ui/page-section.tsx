import type { ReactNode } from 'react'

import type { SectionHeading as SectionHeadingData, SectionId } from '@/lib/content-types'

import styles from './page-section.module.scss'
import { SectionHeading } from './section-heading'

type Props = {
  id: Exclude<SectionId, 'home'>
  heading: SectionHeadingData
  children: ReactNode
}

/** A page section after the hero: top divider, padding, heading and body (design handoff §1.4). */
export function PageSection({ id, heading, children }: Props) {
  const titleId = `${id}-title`

  return (
    <section id={id} className={styles.section} aria-labelledby={titleId}>
      <div className={styles.inner}>
        <SectionHeading heading={heading} titleId={titleId} />
        {children}
      </div>
    </section>
  )
}
