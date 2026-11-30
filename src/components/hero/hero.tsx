import Image from 'next/image'
import type { CSSProperties } from 'react'

import { AvailabilityBadge } from '@/components/ui/availability-badge'
import { ButtonLink } from '@/components/ui/button'
import type { SiteContent } from '@/lib/content-types'
import { getHeroTimeline } from '@/lib/hero-timeline'

import { Bio } from './bio'
import { HeroHeading } from './hero-heading'
import styles from './hero.module.scss'

type Props = {
  hero: SiteContent['hero']
  site: SiteContent['site']
}

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

/** Home / hero section (design handoff §4.2) with the intro animation (§6). */
export function Hero({ hero, site }: Props) {
  const timeline = getHeroTimeline(hero.greeting, site.displayName)
  const enter = styles.enter

  return (
    <section id="home" className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.inner}>
        <div className={styles.row}>
          <div className={styles.intro}>
            <AvailabilityBadge
              long={site.badge.long}
              short={site.badge.short}
              className={styles.badge}
            />

            <div className={styles.headingGroup}>
              <HeroHeading
                id="hero-title"
                greeting={hero.greeting}
                name={site.displayName}
                timeline={timeline}
              />
              {site.jobTitle ? (
                <p className={`${styles.title} ${enter}`} style={delay(timeline.title)}>
                  {site.jobTitle}
                </p>
              ) : null}
              <Bio value={hero.bio} delayFor={timeline.bio} enterClassName={enter} />
            </div>

            <div className={styles.ctas}>
              <ButtonLink
                href={hero.primaryCta.href}
                icon="arrow-right"
                isFullWidthOnMobile
                className={enter}
                style={delay(timeline.primaryButton)}
              >
                {hero.primaryCta.label}
              </ButtonLink>
              <ButtonLink
                href={hero.secondaryCta.href}
                variant="secondary"
                icon="mail"
                isFullWidthOnMobile
                className={enter}
                style={delay(timeline.secondaryButton)}
              >
                {hero.secondaryCta.label}
              </ButtonLink>
            </div>
          </div>

          <div className={styles.portraitBlock}>
            <div className={styles.portrait}>
              {hero.portrait ? (
                <Image
                  src={hero.portrait.url}
                  alt={hero.portrait.alt}
                  fill
                  preload
                  fetchPriority="high"
                  sizes="(min-width: 1200px) 440px, (min-width: 900px) 320px, 100vw"
                  className={styles.portraitImage}
                />
              ) : null}
            </div>
            {hero.nowCard ? (
              <div className={`${styles.nowCard} ${enter}`} style={delay(timeline.nowCard)}>
                <p className={styles.nowLabel}>{hero.nowCard.label}</p>
                {hero.nowCard.title ? (
                  <p className={styles.nowTitle}>{hero.nowCard.title}</p>
                ) : null}
                {hero.nowCard.details ? (
                  <p className={styles.nowDetails}>{hero.nowCard.details}</p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {hero.stats.length > 0 ? (
          <ul className={styles.stats}>
            {hero.stats.map((stat, index) => (
              <li
                key={`${stat.value}-${index}`}
                className={`${styles.stat} ${enter}`}
                style={delay(timeline.stat(index))}
              >
                <span className={styles.statBar} aria-hidden="true" />
                <span className={styles.statValue}>{stat.value}</span>
                <span className={styles.statLabel}>
                  <span className={styles.statLabelLong}>{stat.label}</span>
                  <span className={styles.statLabelShort}>{stat.shortLabel}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  )
}
