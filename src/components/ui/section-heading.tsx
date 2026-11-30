import type { SectionHeading as SectionHeadingData } from '@/lib/content-types'

import styles from './section-heading.module.scss'

type Props = {
  heading: SectionHeadingData
  /** id of the h2, used by the section's aria-labelledby. */
  titleId: string
}

/** Eyebrow ("01 —— ABOUT ME"), h2 title and optional intro (design handoff §3.7). */
export function SectionHeading({ heading, titleId }: Props) {
  const hasMobileLede = Boolean(heading.mobileLede && heading.mobileLede !== heading.lede)

  return (
    <header className={styles.header}>
      <p className={styles.eyebrow}>
        <span className={styles.index}>{heading.index}</span>
        <span className={styles.rule} aria-hidden="true" />
        <span className={styles.name}>{heading.name}</span>
      </p>
      <h2 id={titleId} className={styles.title} tabIndex={-1}>
        {heading.title}
      </h2>
      {heading.lede ? (
        <p className={[styles.lede, hasMobileLede ? styles.desktopOnly : ''].join(' ')}>
          {heading.lede}
        </p>
      ) : null}
      {hasMobileLede ? (
        <p className={`${styles.lede} ${styles.mobileOnly}`}>{heading.mobileLede}</p>
      ) : null}
    </header>
  )
}
