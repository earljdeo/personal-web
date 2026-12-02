import Image from 'next/image'
import type { CSSProperties } from 'react'

import { AvailabilityBadge } from '@/components/ui/availability-badge'
import { ButtonLink } from '@/components/ui/button'
import type { SiteContent } from '@/lib/content-types'
import { getHeroTimeline } from '@/lib/hero-timeline'

import { Bio } from './bio'
import { HeroHeading } from './hero-heading'

type Props = {
  hero: SiteContent['hero']
  site: SiteContent['site']
}

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

/** Marks an element that fades and lifts in during the intro animation, after its --d delay. */
const ENTER = 'hero-enter'

/** Home / hero section (design handoff §4.2) with the intro animation (§6). */
export function Hero({ hero, site }: Props) {
  const timeline = getHeroTimeline(hero.greeting, site.displayName)

  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      <div className="hero-inner">
        <div className="hero-row">
          <div className="hero-intro">
            <AvailabilityBadge
              long={site.badge.long}
              short={site.badge.short}
              className="hero-badge"
            />

            <div className="hero-heading-group">
              <HeroHeading
                id="hero-title"
                greeting={hero.greeting}
                name={site.displayName}
                timeline={timeline}
              />
              {site.jobTitle ? (
                <p className={`hero-job-title ${ENTER}`} style={delay(timeline.title)}>
                  {site.jobTitle}
                </p>
              ) : null}
              <Bio value={hero.bio} delayFor={timeline.bio} enterClassName={ENTER} />
            </div>

            <div className="hero-ctas">
              <ButtonLink
                href={hero.primaryCta.href}
                icon="arrow-right"
                isFullWidthOnMobile
                className={ENTER}
                style={delay(timeline.primaryButton)}
              >
                {hero.primaryCta.label}
              </ButtonLink>
              <ButtonLink
                href={hero.secondaryCta.href}
                variant="secondary"
                icon="mail"
                isFullWidthOnMobile
                className={ENTER}
                style={delay(timeline.secondaryButton)}
              >
                {hero.secondaryCta.label}
              </ButtonLink>
            </div>
          </div>

          <div className="hero-portrait-block">
            <div className="hero-portrait">
              {hero.portrait ? (
                <Image
                  src={hero.portrait.url}
                  alt={hero.portrait.alt}
                  fill
                  preload
                  fetchPriority="high"
                  sizes="(min-width: 1200px) 440px, (min-width: 900px) 320px, 100vw"
                  className="hero-portrait-image"
                />
              ) : null}
            </div>
            {hero.nowCard ? (
              <div className={`hero-now-card ${ENTER}`} style={delay(timeline.nowCard)}>
                <p className="hero-now-label">{hero.nowCard.label}</p>
                {hero.nowCard.title ? <p className="hero-now-title">{hero.nowCard.title}</p> : null}
                {hero.nowCard.details ? (
                  <p className="hero-now-details">{hero.nowCard.details}</p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {hero.stats.length > 0 ? (
          <ul className="hero-stats list-unstyled">
            {hero.stats.map((stat, index) => (
              <li
                key={`${stat.value}-${index}`}
                className={`hero-stat ${ENTER}`}
                style={delay(timeline.stat(index))}
              >
                <span className="hero-stat-bar" aria-hidden="true" />
                <span className="hero-stat-value">{stat.value}</span>
                <span className="hero-stat-label">
                  <span className="d-none d-lg-inline">{stat.label}</span>
                  <span className="d-lg-none">{stat.shortLabel}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  )
}
