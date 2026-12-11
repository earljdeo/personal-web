import { Fragment, type ReactNode } from 'react'

import { getParagraphs, type LexicalRoot } from '@/lib/bio'

/** Lexical text format bit flags (bold = 1, italic = 2). Kept in case pasted text carries them. */
const IS_BOLD = 1
const IS_ITALIC = 2

/** Punctuation that must stay on the chip's line ("generative AI,"). */
const LEADING_PUNCTUATION = /^[,.;:!?)’”]+/

type Paragraph = ReturnType<typeof getParagraphs>[number]
type Child = Paragraph['children'][number]

function chipOf(child: Child | undefined): { label: string; isAccent: boolean } | null {
  if (child?.type !== 'inlineBlock' || !('fields' in child)) return null
  if (child.fields?.blockType !== 'chip' || !child.fields.label) return null
  return { label: child.fields.label, isAccent: child.fields.variant === 'accent' }
}

function styled(text: string, format: number): ReactNode {
  let node: ReactNode = text
  if (format & IS_ITALIC) node = <em>{node}</em>
  if (format & IS_BOLD) node = <strong>{node}</strong>
  return node
}

function renderParagraph(paragraph: Paragraph): ReactNode[] {
  const nodes: ReactNode[] = []
  // Punctuation already placed beside the chip before it.
  let skip = 0

  paragraph.children.forEach((child, index) => {
    const chip = chipOf(child)
    if (chip) {
      const pill = (
        <span className={chip.isAccent ? 'about-chip about-chip--accent' : 'about-chip'}>
          {chip.label}
        </span>
      )
      const next = paragraph.children[index + 1]
      const punctuation =
        next?.type === 'text' && 'text' in next ? (LEADING_PUNCTUATION.exec(next.text)?.[0] ?? '') : ''
      skip = punctuation.length
      nodes.push(
        punctuation ? (
          <span key={index} className="about-chip-group">
            {pill}
            {punctuation}
          </span>
        ) : (
          <Fragment key={index}>{pill}</Fragment>
        ),
      )
      return
    }

    if (child.type === 'text' && 'text' in child) {
      const text = child.text.slice(skip)
      skip = 0
      if (text) nodes.push(<Fragment key={index}>{styled(text, child.format ?? 0)}</Fragment>)
      return
    }

    skip = 0
    if (child.type === 'linebreak') nodes.push(<br key={index} />)
  })

  return nodes
}

/**
 * The About me statement: the bio's rich text in large type, with its chips as outlined pills
 * ("generative AI" filled with sun). Rendered as React text only, never as HTML, so content from
 * the CMS cannot inject markup. The chip icons from v1 are not shown.
 */
export function AboutStatement({ value }: { value: LexicalRoot | null }) {
  return getParagraphs(value).map((paragraph, index) => (
    <p key={index} className="about-statement">
      {renderParagraph(paragraph)}
    </p>
  ))
}
