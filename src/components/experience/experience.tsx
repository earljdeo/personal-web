import { FigureText } from '@/components/ui/figure-text'
import { LogoImage } from '@/components/ui/logo-image'
import { PageSection } from '@/components/ui/page-section'
import { SectionHeading, SectionLede } from '@/components/ui/section-heading'
import type { ExperienceSlideData, SiteContent } from '@/lib/content-types'

import { ExperienceSlides } from './experience-slides'

/** Highlights shown before "N more". */
const VISIBLE_HIGHLIGHTS = 3

type Props = { experience: SiteContent['experience'] }

/**
 * Experiences, on the ink band: the heading, then one full-screen slide per job. On large
 * screens each slide pins once it is fully on screen, and the next one slides over it.
 */
export function Experience({ experience }: Props) {
  const { heading } = experience

  return (
    <PageSection id="experiences" band="dark" labelledBy="experiences-title" className="experience">
      <div className="page-section-wrap experience-head">
        <SectionHeading id="experiences-title" text={heading.title} className="experience-title" />
        <SectionLede heading={heading} className="experience-lede" emphasizeFigures />
      </div>

      {experience.entries.length > 0 ? (
        <ExperienceSlides>
          {experience.entries.map((entry) => (
            <ExperienceSlide key={entry.id} entry={entry} />
          ))}
        </ExperienceSlides>
      ) : null}
    </PageSection>
  )
}

function Highlights({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={['experience-highlights list-unstyled', className].filter(Boolean).join(' ')}>
      {items.map((highlight, index) => (
        <li key={index}>
          <FigureText text={highlight} />
        </li>
      ))}
    </ul>
  )
}

function ExperienceSlide({ entry }: { entry: ExperienceSlideData }) {
  const titleId = `job-${entry.id}`
  const visible = entry.highlights.slice(0, VISIBLE_HIGHLIGHTS)
  const more = entry.highlights.slice(VISIBLE_HIGHLIGHTS)

  return (
    <article className="experience-slide" aria-labelledby={titleId}>
      <div className="experience-slide-top">
        <p className="experience-slide-when">
          <span className="experience-slide-years">{entry.dateRange}</span>
          {entry.meta ? <span className="experience-slide-mode">{entry.meta}</span> : null}
        </p>
        <div className="experience-slide-org">
          <p className="experience-slide-company">{entry.company}</p>
          {entry.companyContext ? (
            <p className="experience-slide-context">{entry.companyContext}</p>
          ) : null}
        </div>
      </div>

      {/* Without a logo the slot is left out, and the highlights move up under the company. */}
      <div
        className={
          entry.logo
            ? 'experience-slide-middle'
            : 'experience-slide-middle experience-slide-middle--no-logo'
        }
      >
        {entry.logo ? (
          // The same slot on every slide; the company is named above, so the logo is not read.
          <div className="experience-slide-logo">
            <LogoImage
              logo={entry.logo}
              alt=""
              className={
                entry.logoIncludesName
                  ? 'experience-slide-logo-image experience-slide-logo-image--with-name'
                  : 'experience-slide-logo-image'
              }
            />
          </div>
        ) : null}
        {visible.length > 0 ? <Highlights items={visible} /> : null}
        {more.length > 0 ? (
          <details className="experience-more">
            {/* A summary is the details' own toggle: styled as a pill, it stays a summary. */}
            <summary className="btn btn-pill btn-sm experience-more-toggle">
              <span className="experience-more-open">{more.length} more</span>
              <span className="experience-more-close">Show less</span>
            </summary>
            <Highlights items={more} className="experience-highlights--more" />
          </details>
        ) : null}
      </div>

      <SectionHeading
        id={titleId}
        text={entry.role}
        level="h3"
        reveal="once"
        className="experience-slide-title"
      />
    </article>
  )
}
