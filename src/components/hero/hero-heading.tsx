import type { CSSProperties } from 'react'

import type { HeroTimeline } from '@/lib/hero-timeline'

import styles from './hero.module.scss'

type Props = {
  id: string
  greeting: string
  name: string
  timeline: HeroTimeline
}

const ms = (value: number) => `${value}ms`

/**
 * The hero H1 (design handoff §6). Screen readers get the aria-label once ("Hello, I’m Deo Co.");
 * the visible letters are aria-hidden spans. Each letter carries its reveal time (--t) and the
 * time its caret moves on (--u); the CSS only animates them under `html.js-anim`, so without
 * JavaScript, or with reduced motion, the full heading is simply shown.
 */
export function HeroHeading({ id, greeting, name, timeline }: Props) {
  const greetingChars = Array.from(greeting)
  const nameChars = Array.from(name)

  return (
    <h1 id={id} className={styles.h1} aria-label={`${greeting} ${name}.`} tabIndex={-1}>
      <span className={styles.greeting} aria-hidden="true">
        <span className={styles.leadCaret} />
        {greetingChars.map((char, i) => (
          <span
            key={i}
            className={styles.char}
            style={
              {
                '--t': ms(timeline.greetingChars[i]),
                // The last greeting caret hands over to the name line when the name starts.
                '--u': ms(timeline.greetingChars[i + 1] ?? timeline.nameChars[0] ?? timeline.dot),
              } as CSSProperties
            }
          >
            {char}
          </span>
        ))}
      </span>
      <span className={styles.name} aria-hidden="true">
        {nameChars.map((char, i) => (
          <span
            key={i}
            className={styles.char}
            style={
              {
                '--t': ms(timeline.nameChars[i]),
                '--u': ms(timeline.nameChars[i + 1] ?? timeline.dot),
              } as CSSProperties
            }
          >
            {char}
          </span>
        ))}
        <span className={styles.dot} style={{ '--t': ms(timeline.dot) } as CSSProperties}>
          .
        </span>
      </span>
    </h1>
  )
}
