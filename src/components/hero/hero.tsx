import Image from 'next/image'
import type { CSSProperties } from 'react'

import { LiveClock } from '@/components/ui/live-clock'
import type { SiteContent } from '@/lib/content-types'
import { keepDotsOnLine } from '@/lib/format'

type Props = {
  hero: SiteContent['hero']
  site: SiteContent['site']
}

/** "Deo Co" → [["D","E","O"], ["C","O"]], each letter numbered in reading order for the intro. */
function letters(name: string): Array<Array<{ letter: string; index: number }>> {
  let index = 0
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => Array.from(word, (letter) => ({ letter, index: index++ })))
}

/**
 * The hero: the portrait on the black band, the name in giant letters, the job title and the
 * "Now" line on the left, and where and when on the right. The h1 reads "Hello, I'm Deo Co.";
 * the giant letters are decorative: hidden from screen readers, and drawn by CSS from
 * `data-letter` so they aren't part of the heading's text that search engines read either.
 */
export function Hero({ hero, site }: Props) {
  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      {hero.portrait ? (
        <div className="hero-photo">
          <Image
            src={hero.portrait.url}
            alt={hero.portrait.alt}
            width={hero.portrait.width ?? 880}
            height={hero.portrait.height ?? 1056}
            preload
            fetchPriority="high"
            sizes="(min-width: 768px) min(48vw, 720px), 112vw"
            className="hero-photo-image"
          />
        </div>
      ) : null}

      <h1 id="hero-title" className="hero-name" tabIndex={-1}>
        <span className="hero-hello">{hero.greeting}</span>{' '}
        <span className="visually-hidden">{site.displayName}.</span>
        <span className="hero-words" aria-hidden="true">
          {letters(site.displayName).map((word, wordIndex) => (
            <span key={wordIndex} className="hero-word">
              {word.map(({ letter, index }) => (
                <span key={index} data-letter={letter} style={{ '--i': index } as CSSProperties} />
              ))}
            </span>
          ))}
        </span>
      </h1>

      <div className="hero-intro">
        {site.jobTitle ? <p className="hero-role">{site.jobTitle}</p> : null}
        {hero.now ? (
          <p className="hero-now">
            <span className="hero-now-dot" aria-hidden="true" />
            <span>
              {hero.now.label}: {keepDotsOnLine(hero.now.text)}
            </span>
          </p>
        ) : null}
      </div>

      {site.location || site.timezone || site.availability ? (
        <div className="hero-where">
          {site.location ? <p className="hero-location">{site.location}</p> : null}
          {site.clockTimeZone || site.timezone ? (
            <p className="hero-clock">
              {site.clockTimeZone ? (
                <LiveClock timeZone={site.clockTimeZone} className="hero-clock-time" />
              ) : null}{' '}
              {site.timezone ? <span className="hero-clock-zone">{site.timezone}</span> : null}
            </p>
          ) : null}
          {site.availability ? <p className="hero-availability">{site.availability}</p> : null}
        </div>
      ) : null}
    </section>
  )
}
