'use client'

import { useEffect, useState } from 'react'

/** The band under the header: the hero's black, an ink band or a paper band. */
export type HeaderBand = 'hero' | 'dark' | 'light'

function bandOf(element: Element): HeaderBand {
  if (element.id === 'home') return 'hero'
  return element.classList.contains('page-section--light') ? 'light' : 'dark'
}

/**
 * The header's pills take the colours of the band sitting under them: each band (the sections
 * and the footer) is watched in a thin strip at the top of the screen.
 */
export function useHeaderBand(): HeaderBand {
  const [band, setBand] = useState<HeaderBand>('hero')

  useEffect(() => {
    const bands = document.querySelectorAll('main > section[id], .site-footer')
    if (bands.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setBand(bandOf(entry.target))
        }
      },
      { rootMargin: '-30px 0px -95% 0px' },
    )
    bands.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  return band
}
