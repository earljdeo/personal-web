'use client'

import { useEffect, useRef, useState } from 'react'

import type { SectionId } from '@/lib/content-types'

/**
 * Scroll-spy (design handoff §8): the section crossing the middle band of the viewport is
 * active. The URL hash follows along with replaceState, so the history isn't spammed. A hash
 * that points inside the newly active section, such as #contact-form, is kept.
 */
export function useActiveSection(ids: SectionId[]): SectionId {
  const [activeId, setActiveId] = useState<SectionId>(ids[0] ?? 'home')
  const activeIdRef = useRef(activeId)

  useEffect(() => {
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null)
    if (sections.length === 0) return

    let hasScrolled = false

    // The URL update stays out of the setState updater: React may run updaters while
    // rendering, and Next.js turns replaceState into a Router update, which React rejects
    // during another component's render.
    const activate = (id: SectionId) => {
      if (activeIdRef.current === id) return
      activeIdRef.current = id
      setActiveId(id)
      // A jump to a target inside the section (#contact-form) keeps its more specific hash.
      const target = location.hash ? document.getElementById(location.hash.slice(1)) : null
      if (target && target.id !== id && target.closest(`#${id}`)) return
      if (hasScrolled) {
        const url = id === ids[0] ? `${location.pathname}${location.search}` : `#${id}`
        history.replaceState(history.state, '', url)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting)
        if (visible.length > 0) activate(visible[0].target.id as SectionId)
      },
      { rootMargin: '-40% 0px -55% 0px' },
    )
    sections.forEach((section) => observer.observe(section))

    // A short last section may never reach the middle band: activate it at the page bottom.
    const onScroll = () => {
      hasScrolled = true
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      if (atBottom) activate(ids[ids.length - 1])
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
    }
  }, [ids])

  return activeId
}
