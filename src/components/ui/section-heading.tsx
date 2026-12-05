import type { SectionHeading as SectionHeadingData } from '@/lib/content-types'

import { FigureText } from './figure-text'

type Props = {
  heading: SectionHeadingData
  /** id of the h2, used by the section's aria-labelledby. */
  titleId: string
  /** Emphasizes the figures in the intro ("9+ years"). */
  emphasizeFigures?: boolean
}

/**
 * The h2 with its chapter number beside the title, then the optional intro. Nothing sits above
 * the heading. The number is spoken with the section name: "Chapter 02, Resume: Skills & toolkit".
 */
export function SectionHeading({ heading, titleId, emphasizeFigures = false }: Props) {
  const hasMobileLede = Boolean(heading.mobileLede && heading.mobileLede !== heading.lede)
  const lede = (text: string) => (emphasizeFigures ? <FigureText text={text} /> : text)

  return (
    <header className="section-heading">
      <h2 id={titleId} className="section-heading-title" tabIndex={-1}>
        <span className="section-heading-number">
          <span className="visually-hidden">Chapter </span>
          {heading.index}
          <span className="visually-hidden">, {heading.name}: </span>
        </span>
        <span className="section-heading-text">{heading.title}</span>
      </h2>
      {heading.lede ? (
        // With a separate phone intro, this one shows from desktop width only.
        <p className={`section-heading-lede${hasMobileLede ? ' d-none d-lg-block' : ''}`}>
          {lede(heading.lede)}
        </p>
      ) : null}
      {hasMobileLede && heading.mobileLede ? (
        <p className="section-heading-lede d-lg-none">{lede(heading.mobileLede)}</p>
      ) : null}
    </header>
  )
}
