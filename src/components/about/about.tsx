import Image from 'next/image'

import { Icon } from '@/components/icons/icon'
import { PageSection } from '@/components/ui/page-section'
import { TagList } from '@/components/ui/tag-list'
import type { SiteContent } from '@/lib/content-types'

import styles from './about.module.scss'

type Props = { about: SiteContent['about'] }

/** About Me (design handoff §4.3), with info cards (§3.14) and fun-fact tiles (§3.18). */
export function About({ about }: Props) {
  return (
    <PageSection id="about" heading={about.heading}>
      <div className={styles.body}>
        <aside className={styles.profile} aria-label="Profile">
          <div className={styles.identity}>
            <div className={styles.avatar}>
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
            <div className={styles.identityText}>
              <p className={styles.profileName}>{about.name}</p>
              {about.subtitle ? (
                <p className={styles.profileSubtitle}>
                  <span className={styles.desktopOnly}>{about.subtitle}</span>
                  <span className={styles.mobileOnly}>{about.shortSubtitle}</span>
                </p>
              ) : null}
            </div>
          </div>

          {about.facts.length > 0 ? (
            <dl className={styles.facts}>
              {about.facts.map((fact, index) => (
                <div
                  key={`${fact.label}-${index}`}
                  className={`${styles.fact} ${fact.hideOnMobile ? styles.desktopOnly : ''}`}
                >
                  <dt className={styles.factKey}>{fact.label}</dt>
                  <dd className={styles.factValue}>{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </aside>

        <div className={styles.content}>
          <div className={styles.summary}>
            {about.summaryLead ? <p className={styles.lead}>{about.summaryLead}</p> : null}
            {about.summaryBody ? <p className={styles.summaryBody}>{about.summaryBody}</p> : null}
          </div>

          {about.industries.length > 0 ? (
            <div className={styles.industries}>
              <h3 className={styles.monoLabel}>{about.industriesLabel}</h3>
              <TagList tags={about.industries} />
            </div>
          ) : null}

          {about.infoCards.length > 0 ? (
            <ul className={styles.cards}>
              {about.infoCards.map((card, index) => (
                <li key={`${card.title}-${index}`} className={styles.card}>
                  <span className={styles.cardIcon}>
                    <Icon name={card.icon} size={20} />
                  </span>
                  <h3 className={styles.cardTitle}>{card.title}</h3>
                  <p className={styles.cardBody}>{card.body}</p>
                  <TagList tags={card.tags} variant="accent" />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      {about.funFacts.items.length > 0 ? (
        <div className={styles.funFacts}>
          <div className={styles.funFactsHeading}>
            {about.funFacts.eyebrow ? (
              <p className={styles.funFactsEyebrow}>{about.funFacts.eyebrow}</p>
            ) : null}
            {about.funFacts.title ? (
              <h3 className={styles.funFactsTitle}>{about.funFacts.title}</h3>
            ) : null}
          </div>
          <ul className={styles.tiles}>
            {about.funFacts.items.map((fact, index) => (
              <li key={`${fact.label}-${index}`} className={styles.tile}>
                <span className={styles.tileIcon}>
                  <Icon name={fact.icon} size={26} />
                </span>
                <span className={styles.tileLabel}>{fact.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </PageSection>
  )
}
