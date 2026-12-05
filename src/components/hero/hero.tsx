import Image from 'next/image'
import type { CSSProperties } from 'react'

import type { Doors, SiteContent } from '@/lib/content-types'
import { keepDotsOnLine } from '@/lib/format'
import { getHeroTimeline } from '@/lib/hero-timeline'

import { Bio } from './bio'
import { ChapterIndex } from './chapter-index'
import { HeroHeading } from './hero-heading'

type Props = {
  hero: SiteContent['hero']
  site: SiteContent['site']
  doors: Doors
}

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

/** Marks an element that fades and lifts in during the intro animation, after its --d delay. */
const ENTER = 'hero-enter'

/**
 * Home / hero: the intro (H1, job title, bio), the chapter index, then the portrait with the
 * "Now" card. The DOM order is the reading order at every width.
 */
export function Hero({ hero, site, doors }: Props) {
  const timeline = getHeroTimeline(hero.greeting, site.displayName)

  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      <div className="hero-inner">
        <div className="hero-intro">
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

        <ChapterIndex
          chapters={hero.chapters}
          readMoreLabel={hero.readMoreLabel}
          doors={doors}
          delayFor={timeline.chapterRow}
          enterClassName={ENTER}
          className="hero-index"
        />

        <div className="hero-portrait-block">
          <div className="hero-portrait">
            {hero.portrait ? (
              <Image
                src={hero.portrait.url}
                alt={hero.portrait.alt}
                fill
                preload
                fetchPriority="high"
                sizes="(min-width: 1200px) 300px, (min-width: 1024px) 280px, (min-width: 768px) 240px, calc(100vw - 40px)"
                className="hero-portrait-image"
              />
            ) : null}
          </div>
          {hero.nowCard ? (
            <div className={`hero-now-card ${ENTER}`} style={delay(timeline.nowCard)}>
              <p className="hero-now-label">{hero.nowCard.label}</p>
              {hero.nowCard.title ? (
                <p className="hero-now-title">{keepDotsOnLine(hero.nowCard.title)}</p>
              ) : null}
              {hero.nowCard.details ? (
                <p className="hero-now-details">{keepDotsOnLine(hero.nowCard.details)}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
