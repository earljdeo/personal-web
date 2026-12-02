import type { SectionHeading as SectionHeadingData } from '@/lib/content-types'

type Props = {
  heading: SectionHeadingData
  /** id of the h2, used by the section's aria-labelledby. */
  titleId: string
}

/** Eyebrow ("01 —— ABOUT ME"), h2 title and optional intro (design handoff §3.7). */
export function SectionHeading({ heading, titleId }: Props) {
  const hasMobileLede = Boolean(heading.mobileLede && heading.mobileLede !== heading.lede)

  return (
    <header className="section-heading">
      <p className="section-heading-eyebrow">
        <span className="section-heading-index">{heading.index}</span>
        <span className="section-heading-rule" aria-hidden="true" />
        <span className="section-heading-name">{heading.name}</span>
      </p>
      <h2 id={titleId} className="section-heading-title" tabIndex={-1}>
        {heading.title}
      </h2>
      {heading.lede ? (
        // With a separate phone intro, this one shows from desktop width only.
        <p className={`section-heading-lede${hasMobileLede ? ' d-none d-lg-block' : ''}`}>
          {heading.lede}
        </p>
      ) : null}
      {hasMobileLede ? (
        <p className="section-heading-lede d-lg-none">{heading.mobileLede}</p>
      ) : null}
    </header>
  )
}
