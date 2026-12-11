import { Fragment, type CSSProperties } from 'react'

import { FigureText } from './figure-text'

type Props = {
  text: string
  id?: string
  level?: 'h2' | 'h3'
  /** Sets the size: each section's display style. */
  className?: string
  /**
   * `scroll` (default): the words rise with the scroll. `once`: they rise once, by time, when a
   * script marks the heading (`is-waiting`, then `is-shown`), for headings in pinned slides.
   */
  reveal?: 'scroll' | 'once'
}

/**
 * A display heading whose words rise into view one after another as it scrolls in (CSS only,
 * see _section-heading.scss). Each word is its own clipped span; the text still reads as one
 * heading, and nothing is hidden when motion is off or scroll timelines are missing.
 *
 * Focusable without a ring, so a same-page jump can move focus here (scrollToTarget).
 */
export function SectionHeading({
  text,
  id,
  level: Tag = 'h2',
  className,
  reveal = 'scroll',
}: Props) {
  const words = text.split(/\s+/).filter(Boolean)

  return (
    <Tag
      id={id}
      className={['section-heading', reveal === 'once' ? 'section-heading--once' : null, className]
        .filter(Boolean)
        .join(' ')}
      tabIndex={-1}
    >
      {words.map((word, index) => (
        <Fragment key={index}>
          {index > 0 ? ' ' : null}
          <span className="section-heading-word">
            <span style={{ '--i': index } as CSSProperties}>{word}</span>
          </span>
        </Fragment>
      ))}
    </Tag>
  )
}

type LedeProps = {
  heading: { lede: string | null; mobileLede: string | null }
  className: string
  /** Emphasizes the figures ("9+ years"). */
  emphasizeFigures?: boolean
}

/**
 * A section's intro under its heading. With a separate phone intro (the CMS's "Intro on phones"),
 * the main one shows from desktop width only.
 */
export function SectionLede({ heading, className, emphasizeFigures = false }: LedeProps) {
  const hasMobileLede = Boolean(heading.mobileLede && heading.mobileLede !== heading.lede)
  const text = (value: string) => (emphasizeFigures ? <FigureText text={value} /> : value)

  return (
    <>
      {heading.lede ? (
        <p className={hasMobileLede ? `${className} d-none d-lg-block` : className}>
          {text(heading.lede)}
        </p>
      ) : null}
      {hasMobileLede && heading.mobileLede ? (
        <p className={`${className} d-lg-none`}>{text(heading.mobileLede)}</p>
      ) : null}
    </>
  )
}
