import type { CSSProperties } from 'react'

import { ButtonLink } from '@/components/ui/button'
import { FigureText } from '@/components/ui/figure-text'
import { TextLink } from '@/components/ui/text-link'
import type { ChapterRow, Doors } from '@/lib/content-types'

type Props = {
  chapters: ChapterRow[]
  /** Row 01's text link ("Read more"). */
  readMoreLabel: string
  doors: Doors
  /** Animation delay (ms) for each row, from the hero timeline. */
  delayFor: (index: number) => number
  enterClassName: string
  className?: string
}

/**
 * The hero's chapter index: the four sections after the hero, each with its number, its name
 * (a link to the section), a proof line with the figures emphasized, and one action. An ordered
 * list in a navigation landmark; the visible numbers are hidden from screen readers, because the
 * list already gives the order.
 */
export function ChapterIndex({
  chapters,
  readMoreLabel,
  doors,
  delayFor,
  enterClassName,
  className,
}: Props) {
  if (chapters.length === 0) return null

  return (
    <nav
      className={['chapter-index', className].filter(Boolean).join(' ')}
      aria-label="On this page"
    >
      <ol className="chapter-index-list list-unstyled">
        {chapters.map((row, index) => (
          <li
            key={row.id}
            className={`chapter-index-row ${enterClassName}`}
            style={{ '--d': `${delayFor(index)}ms` } as CSSProperties}
          >
            <span className="chapter-index-number" aria-hidden="true">
              {row.number}
            </span>
            <a href={row.href} className="chapter-index-name">
              {row.name}
            </a>
            {row.proof ? (
              <p className="chapter-index-proof">
                <FigureText text={row.proof} />
              </p>
            ) : null}
            <ChapterAction row={row} readMoreLabel={readMoreLabel} doors={doors} />
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** About Me: a quiet text link. Resume, Experiences and Contact: equal outlined pills. */
function ChapterAction({
  row,
  readMoreLabel,
  doors,
}: {
  row: ChapterRow
  readMoreLabel: string
  doors: Doors
}) {
  switch (row.id) {
    case 'about':
      return (
        <TextLink href={row.href} className="chapter-index-action chapter-index-link">
          {readMoreLabel}
          <span className="visually-hidden"> {row.name}</span>
        </TextLink>
      )
    case 'resume':
      // Like the nav button and the banner: no PDF uploaded, no button.
      return doors.resume ? (
        <ButtonLink
          href={doors.resume.href}
          download
          variant="secondary"
          icon="download"
          className="chapter-index-action chapter-index-button"
        >
          {/* Phones show the short label; its spoken name still says what the file is. */}
          <span className="d-md-none">
            {doors.resume.compactLabel}
            <span className="visually-hidden"> of my resume</span>
          </span>
          <span className="d-none d-md-inline">{doors.resume.label}</span>
        </ButtonLink>
      ) : null
    case 'experiences':
      return (
        <ButtonLink
          href={doors.work.href}
          variant="secondary"
          icon="arrow-right"
          className="chapter-index-action chapter-index-button"
        >
          {doors.work.label}
        </ButtonLink>
      )
    case 'contact':
      return (
        <ButtonLink
          href={doors.message.href}
          variant="secondary"
          icon="mail"
          className="chapter-index-action chapter-index-button"
        >
          {doors.message.label}
        </ButtonLink>
      )
  }
}
