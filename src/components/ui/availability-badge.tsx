import styles from './availability-badge.module.scss'

type Props = {
  long: string
  short: string
  /** "responsive": long on desktop, short below. "short": always the short label. */
  mode?: 'responsive' | 'short'
  className?: string
}

/** Green-dot availability pill (design handoff §3.9). */
export function AvailabilityBadge({ long, short, mode = 'responsive', className }: Props) {
  if (!long && !short) return null

  return (
    <p className={[styles.badge, className].filter(Boolean).join(' ')}>
      <span className={styles.dot} aria-hidden="true" />
      {mode === 'short' ? (
        <span>{short}</span>
      ) : (
        <>
          <span className={styles.long}>{long}</span>
          <span className={styles.short}>{short}</span>
        </>
      )}
    </p>
  )
}
