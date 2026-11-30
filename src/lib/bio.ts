import type { ContentIconName } from './icons'

/**
 * The homepage bio is stored as Lexical rich text: paragraphs of plain text with inline
 * "chip" blocks. These helpers build that JSON (for the seed and the development fallback)
 * and describe the small subset of nodes the site renders.
 */

export type ChipVariant = 'default' | 'accent'

export type ChipFields = {
  blockType: 'chip'
  blockName?: string
  id?: string
  icon: ContentIconName
  label: string
  variant?: ChipVariant | null
}

export type LexicalTextNode = {
  type: 'text'
  text: string
  format: number
  detail: number
  mode: 'normal'
  style: string
  version: 1
}

export type LexicalInlineBlockNode = {
  type: 'inlineBlock'
  fields: ChipFields
  version: 1
}

export type LexicalParagraphNode = {
  type: 'paragraph'
  children: Array<LexicalTextNode | LexicalInlineBlockNode>
  direction: 'ltr'
  format: ''
  indent: 0
  textFormat: 0
  textStyle: ''
  version: 1
}

export type LexicalRoot = {
  root: {
    type: 'root'
    children: LexicalParagraphNode[]
    direction: 'ltr'
    format: ''
    indent: 0
    version: 1
  }
}

/** One bio paragraph: plain strings mixed with chips. */
export type BioPart = string | { chip: string; icon: ContentIconName; variant?: ChipVariant }

function textNode(text: string): LexicalTextNode {
  return { type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 }
}

/** Builds Lexical JSON from paragraphs, e.g. [["I'm a ", { chip: 'senior frontend', icon: 'code' }, ' engineer.']]. */
export function bioToLexical(paragraphs: BioPart[][]): LexicalRoot {
  let chipCount = 0

  const children = paragraphs.map<LexicalParagraphNode>((parts) => ({
    type: 'paragraph',
    children: parts.map((part) => {
      if (typeof part === 'string') return textNode(part)
      chipCount += 1
      return {
        type: 'inlineBlock',
        version: 1,
        fields: {
          blockType: 'chip',
          blockName: '',
          // Stable 24-character ids, the same length the editor generates.
          id: `b10c41b5${String(chipCount).padStart(16, '0')}`,
          icon: part.icon,
          label: part.chip,
          variant: part.variant ?? 'default',
        },
      }
    }),
    direction: 'ltr',
    format: '',
    indent: 0,
    textFormat: 0,
    textStyle: '',
    version: 1,
  }))

  return {
    root: { type: 'root', children, direction: 'ltr', format: '', indent: 0, version: 1 },
  }
}

/** Plain-text version of a bio, e.g. for the meta description fallback or tests. */
export function bioToPlainText(value: unknown): string {
  const paragraphs = getParagraphs(value)
  return paragraphs
    .map((paragraph) =>
      paragraph.children
        .map((child) => {
          if ('text' in child) return child.text
          if ('fields' in child) return child.fields?.label ?? ''
          return ''
        })
        .join(''),
    )
    .join('\n')
}

type LooseNode = { type?: unknown; children?: unknown; text?: unknown; fields?: unknown }

/** Safely reads paragraphs from stored rich text, ignoring anything unexpected. */
export function getParagraphs(
  value: unknown,
): Array<{ children: Array<LexicalTextNode | LexicalInlineBlockNode | { type: string }> }> {
  const root = (value as { root?: LooseNode } | null | undefined)?.root
  if (!root || !Array.isArray(root.children)) return []

  return (root.children as LooseNode[])
    .filter((node) => node?.type === 'paragraph' && Array.isArray(node.children))
    .map((node) => ({
      children: node.children as Array<LexicalTextNode | LexicalInlineBlockNode | { type: string }>,
    }))
}
