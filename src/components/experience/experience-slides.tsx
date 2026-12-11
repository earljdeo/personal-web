'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/** How much of a title must be on screen before it rises. */
const REVEAL_THRESHOLD = 0.4

/**
 * The job slides' two small scripts (styles in _experience.scss and _section-heading.scss):
 *
 * - Each slide's height goes into `--experience-slide-height`, so a slide taller than the screen
 *   pins only once its bottom (the title) is on screen, instead of being covered unseen.
 * - The titles rise once, by time, as they come into view. A scroll timeline can't drive them:
 *   it stops while the slide is pinned, which left the words half risen.
 *
 * Without JavaScript or with reduced motion, the titles simply show and the slides pin at the top.
 */
export function ExperienceSlides({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root) return

    const sizes = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const height = entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height
        ;(entry.target as HTMLElement).style.setProperty('--experience-slide-height', `${height}px`)
      }
    })
    for (const slide of root.querySelectorAll('.experience-slide')) sizes.observe(slide)

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => sizes.disconnect()
    }

    const titles = root.querySelectorAll('.section-heading--once')
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.replace('is-waiting', 'is-shown')
          reveal.unobserve(entry.target)
        }
      },
      { threshold: REVEAL_THRESHOLD },
    )
    for (const title of titles) {
      title.classList.add('is-waiting')
      reveal.observe(title)
    }

    return () => {
      sizes.disconnect()
      reveal.disconnect()
      for (const title of titles) title.classList.remove('is-waiting')
    }
  }, [])

  return (
    <div ref={ref} className="experience-slides">
      {children}
    </div>
  )
}
