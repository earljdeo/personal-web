'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'

type Props = { skills: string[] }

/**
 * The moving strip of featured skills. Moving content needs a way to stop it (WCAG 2.2.2): the
 * Pause button stops it, and hovering pauses it too. The button's label says what it will do
 * (Pause or Play), as in the WAI carousel pattern. With reduced motion the strip is a still,
 * wrapped list and the button is hidden (CSS). The second copy only fills the loop and is hidden
 * from screen readers.
 */
export function SkillsMarquee({ skills }: Props) {
  const [isPaused, setIsPaused] = useState(false)

  if (skills.length === 0) return null

  const items = skills.map((skill, index) => (
    <li key={`${skill}-${index}`} className="skills-marquee-item">
      {skill}
    </li>
  ))

  return (
    <div className={isPaused ? 'skills-marquee is-paused' : 'skills-marquee'}>
      <div className="skills-marquee-rail">
        <ul className="skills-marquee-track list-unstyled" aria-label="Featured skills">
          {items}
        </ul>
        <ul className="skills-marquee-track skills-marquee-track--copy list-unstyled" aria-hidden="true">
          {items}
        </ul>
      </div>
      <Button size="sm" className="skills-marquee-toggle" onClick={() => setIsPaused(!isPaused)}>
        {isPaused ? 'Play' : 'Pause'}
        <span className="visually-hidden"> the moving skills</span>
      </Button>
    </div>
  )
}
