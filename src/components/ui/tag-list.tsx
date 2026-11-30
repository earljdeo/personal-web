import styles from './tag-list.module.scss'

type Props = {
  tags: string[]
  variant?: 'neutral' | 'accent'
  /** Accessible name for the list, e.g. "Tech stack". */
  label?: string
  className?: string
}

/** Wrapping row of non-interactive tags (design handoff §3.5). */
export function TagList({ tags, variant = 'neutral', label, className }: Props) {
  if (tags.length === 0) return null

  return (
    <ul className={[styles.list, className].filter(Boolean).join(' ')} aria-label={label}>
      {tags.map((tag, index) => (
        <li key={`${tag}-${index}`} className={`${styles.tag} ${styles[variant]}`}>
          {tag}
        </li>
      ))}
    </ul>
  )
}
