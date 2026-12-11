import Image from 'next/image'

import { Icon } from '@/components/icons/icon'
import { FigureText } from '@/components/ui/figure-text'
import { PageSection } from '@/components/ui/page-section'
import { SectionHeading, SectionLede } from '@/components/ui/section-heading'
import type { SiteContent } from '@/lib/content-types'

import { AboutStatement } from './about-statement'
import { TimeZoneLine } from './time-zone-line'

type Props = { about: SiteContent['about'] }

/** A card body: the first of several lines in bold (the degree), the rest below it. */
function CardBody({ body }: { body: string }) {
  const [first, ...rest] = body.split('\n').filter((line) => line.trim())
  if (!first) return null
  if (rest.length === 0) return <p>{first}</p>

  return (
    <p>
      <strong>{first}</strong>
      {rest.map((line, index) => (
        <span key={index}>
          <br />
          {line}
        </span>
      ))}
    </p>
  )
}

/**
 * About me, on the paper band: the bio statement, the time-zone line, the full name, the profile
 * facts beside the summary and the three columns (industries and the info cards), then the
 * offline interests.
 */
export function About({ about }: Props) {
  return (
    <PageSection id="about" band="light" labelledBy="about-title" className="about">
      <div className="page-section-wrap about-intro">
        <h2 id="about-title" className="about-label" tabIndex={-1}>
          {about.label}
        </h2>
        <div className="about-statements">
          <AboutStatement value={about.bio} />
        </div>
      </div>

      <TimeZoneLine stops={about.timeZones} />

      <div className="page-section-wrap about-name">
        {about.heading.title ? (
          <SectionHeading text={about.heading.title} level="h3" className="about-name-title" />
        ) : null}
        <SectionLede heading={about.heading} className="about-name-lede" />
      </div>

      <div className="page-section-wrap about-grid">
        <div className="about-profile">
          {about.avatar ? (
            <Image
              src={about.avatar.url}
              alt={about.avatar.alt}
              width={96}
              height={96}
              sizes="96px"
              className="about-avatar"
            />
          ) : null}
          {about.facts.length > 0 ? (
            <dl className="about-facts">
              {about.facts.map((fact, index) => (
                <div
                  key={`${fact.label}-${index}`}
                  className={fact.hideOnMobile ? 'about-fact d-none d-lg-grid' : 'about-fact'}
                >
                  <dt className="about-fact-key">{fact.label}</dt>
                  <dd className="about-fact-value">{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        <div className="about-summary">
          {about.summaryLead ? (
            <p className="about-summary-lead">
              <FigureText text={about.summaryLead} keepWeight />
            </p>
          ) : null}
          {about.summaryBody ? (
            <p className="about-summary-body">
              <FigureText text={about.summaryBody} />
            </p>
          ) : null}

          {about.industries.length > 0 || about.infoCards.length > 0 ? (
            <div className="about-columns">
              {about.industries.length > 0 ? (
                <div className="about-column">
                  <h4 className="about-column-title">{about.industriesLabel}</h4>
                  <p className="about-industries">
                    {about.industries.map((industry, index) => (
                      <span key={`${industry}-${index}`}>
                        {index > 0 ? (
                          <span className="about-industries-slash" aria-hidden="true">
                            {' / '}
                          </span>
                        ) : null}
                        {index > 0 ? <span className="visually-hidden">, </span> : null}
                        {industry}
                      </span>
                    ))}
                  </p>
                </div>
              ) : null}
              {about.infoCards.map((card, index) => (
                <div key={`${card.title}-${index}`} className="about-column">
                  <h4 className="about-column-title">{card.title}</h4>
                  <CardBody body={card.body} />
                  {card.tags.length > 0 ? (
                    <ul className="about-awards list-unstyled">
                      {card.tags.map((tag, tagIndex) => (
                        <li key={`${tag}-${tagIndex}`}>{tag}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {about.funFacts.items.length > 0 ? (
        <div className="page-section-wrap about-offline">
          {about.funFacts.title ? (
            <h3 className="about-offline-title">{about.funFacts.title}</h3>
          ) : null}
          <ul className="about-offline-list list-unstyled">
            {about.funFacts.items.map((fact, index) => (
              <li key={`${fact.label}-${index}`} className="about-offline-item">
                <Icon name={fact.icon} size={28} strokeWidth={1.5} />
                {fact.label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </PageSection>
  )
}
