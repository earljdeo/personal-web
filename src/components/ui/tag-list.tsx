type Variant = 'neutral' | 'accent'

const VARIANT_CLASS: Record<Variant, string> = {
  neutral: 'tag-list-item--neutral',
  accent: 'tag-list-item--accent',
}

type Props = {
  tags: string[]
  variant?: Variant
  /** Accessible name for the list, e.g. "Tech stack". */
  label?: string
  className?: string
}

/** Wrapping row of non-interactive tags (design handoff §3.5). */
export function TagList({ tags, variant = 'neutral', label, className }: Props) {
  if (tags.length === 0) return null

  return (
    <ul
      className={['tag-list list-unstyled', className].filter(Boolean).join(' ')}
      aria-label={label}
    >
      {tags.map((tag, index) => (
        <li key={`${tag}-${index}`} className={`tag-list-item ${VARIANT_CLASS[variant]}`}>
          {tag}
        </li>
      ))}
    </ul>
  )
}
