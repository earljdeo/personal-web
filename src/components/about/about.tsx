import Image from 'next/image'

import { Icon } from '@/components/icons/icon'
import { PageSection } from '@/components/ui/page-section'
import { TagList } from '@/components/ui/tag-list'
import type { SiteContent } from '@/lib/content-types'

type Props = { about: SiteContent['about'] }

/** About Me (design handoff §4.3), with info cards (§3.14) and fun-fact tiles (§3.18). */
export function About({ about }: Props) {
  return (
    <PageSection id="about" heading={about.heading}>
      <div className="about-body">
        <aside className="about-profile" aria-label="Profile">
          <div className="about-identity">
            <div className="about-avatar">
              {about.avatar ? (
                <Image
                  src={about.avatar.url}
                  alt={about.avatar.alt}
                  width={96}
                  height={96}
                  sizes="96px"
                />
              ) : null}
            </div>
            <div className="about-identity-text">
              <p className="about-profile-name">{about.name}</p>
              {about.subtitle ? (
                <p className="about-profile-subtitle">
                  <span className="d-none d-lg-inline">{about.subtitle}</span>
                  <span className="d-lg-none">{about.shortSubtitle}</span>
                </p>
              ) : null}
            </div>
          </div>

          {about.facts.length > 0 ? (
            <dl className="about-facts">
              {about.facts.map((fact, index) => (
                <div
                  key={`${fact.label}-${index}`}
                  className={fact.hideOnMobile ? 'about-fact d-none d-lg-flex' : 'about-fact'}
                >
                  <dt className="about-fact-key">{fact.label}</dt>
                  <dd className="about-fact-value">{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </aside>

        <div className="about-content">
          <div className="about-summary">
            {about.summaryLead ? <p className="about-lead">{about.summaryLead}</p> : null}
            {about.summaryBody ? <p className="about-summary-body">{about.summaryBody}</p> : null}
          </div>

          {about.industries.length > 0 ? (
            <div className="about-industries">
              <h3 className="about-industries-label">{about.industriesLabel}</h3>
              <TagList tags={about.industries} />
            </div>
          ) : null}

          {about.infoCards.length > 0 ? (
            <ul className="about-cards list-unstyled">
              {about.infoCards.map((card, index) => (
                <li key={`${card.title}-${index}`} className="about-card">
                  <span className="about-card-icon">
                    <Icon name={card.icon} size={20} />
                  </span>
                  <h3 className="about-card-title">{card.title}</h3>
                  <p className="about-card-body">{card.body}</p>
                  <TagList tags={card.tags} variant="accent" />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      {about.funFacts.items.length > 0 ? (
        <div className="about-fun-facts">
          <div className="about-fun-facts-heading">
            {about.funFacts.eyebrow ? (
              <p className="about-fun-facts-eyebrow">{about.funFacts.eyebrow}</p>
            ) : null}
            {about.funFacts.title ? (
              <h3 className="about-fun-facts-title">{about.funFacts.title}</h3>
            ) : null}
          </div>
          <ul className="about-tiles list-unstyled">
            {about.funFacts.items.map((fact, index) => (
              <li key={`${fact.label}-${index}`} className="about-tile">
                <span className="about-tile-icon">
                  <Icon name={fact.icon} size={26} />
                </span>
                <span className="about-tile-label">{fact.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </PageSection>
  )
}
