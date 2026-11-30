import { Fragment, type CSSProperties, type ReactNode } from 'react'

import { Icon } from '@/components/icons/icon'
import { getParagraphs, type LexicalRoot } from '@/lib/bio'
import { isContentIconName } from '@/lib/icons'

import styles from './hero.module.scss'

/** Lexical text format bit flags (bold = 1, italic = 2). Kept in case pasted text carries them. */
const IS_BOLD = 1
const IS_ITALIC = 2

type Props = {
  value: LexicalRoot | null
  /** Animation delay (ms) for each paragraph, from the hero timeline. */
  delayFor: (index: number) => number
  enterClassName: string
}

/** Inline highlighted pill inside the bio (design handoff §3.17). Decorative icon, plain text label. */
export function BioChip({
  icon,
  label,
  variant,
}: {
  icon: string
  label: string
  variant?: string | null
}) {
  return (
    <span className={`${styles.chip} ${variant === 'accent' ? styles.chipAccent : ''}`}>
      {isContentIconName(icon) ? <Icon name={icon} size={17} strokeWidth={2} /> : null}
      {label}
    </span>
  )
}

function renderText(text: string, format: number, key: number): ReactNode {
  let node: ReactNode = text
  if (format & IS_ITALIC) node = <em>{node}</em>
  if (format & IS_BOLD) node = <strong>{node}</strong>
  return <Fragment key={key}>{node}</Fragment>
}

/**
 * Renders the bio's rich text: paragraphs, text and chips only. Everything is rendered as React
 * text (never as HTML), so content from the CMS cannot inject markup.
 */
export function Bio({ value, delayFor, enterClassName }: Props) {
  const paragraphs = getParagraphs(value)
  if (paragraphs.length === 0) return null

  return (
    <div className={styles.bio}>
      {paragraphs.map((paragraph, index) => (
        <p
          key={index}
          className={`${styles.bioParagraph} ${enterClassName}`}
          style={{ '--d': `${delayFor(index)}ms` } as CSSProperties}
        >
          {paragraph.children.map((child, childIndex) => {
            if (child.type === 'text' && 'text' in child) {
              return renderText(child.text, child.format ?? 0, childIndex)
            }
            if (
              child.type === 'inlineBlock' &&
              'fields' in child &&
              child.fields?.blockType === 'chip'
            ) {
              const { icon, label, variant } = child.fields
              return label ? (
                <BioChip key={childIndex} icon={icon} label={label} variant={variant} />
              ) : null
            }
            if (child.type === 'linebreak') return <br key={childIndex} />
            return null
          })}
        </p>
      ))}
    </div>
  )
}
