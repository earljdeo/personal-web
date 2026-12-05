'use client'

import { useEffect } from 'react'

import { CONTACT_FORM_ID } from '@/lib/anchors'
import type { SectionId } from '@/lib/content-types'

import { scrollToTarget } from './scroll-to-target'

/**
 * The same-page targets that get the jump below. Listed in code, never taken from CMS data. The
 * skip link (#main) is not one of them, so it keeps the browser's own behaviour.
 */
const SECTION_IDS: SectionId[] = ['home', 'about', 'resume', 'experiences', 'contact']
const JUMP_TARGETS = new Set<string>([...SECTION_IDS, CONTACT_FORM_ID])

/**
 * One delegated click listener for same-page links to a section or the contact form: the desktop
 * nav, the hero chapter index and its actions. It scrolls the target below the sticky header and
 * focuses its heading (scrollToTarget), as the phone menu already does.
 *
 * Left alone: modified clicks (Ctrl, Cmd, Shift, Alt, middle click), clicks another handler has
 * already handled, and links inside the phone menu, which closes itself first. Without
 * JavaScript the links still work as plain anchors with the same header offset.
 */
export function useAnchorJumps(): void {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

      const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null
      if (!(link instanceof HTMLAnchorElement) || link.closest('[aria-modal="true"]')) return

      const id = link.getAttribute('href')?.slice(1) ?? ''
      if (!JUMP_TARGETS.has(id) || !document.getElementById(id)) return

      event.preventDefault()
      const url = id === 'home' ? `${location.pathname}${location.search}` : `#${id}`
      history.replaceState(history.state, '', url)
      scrollToTarget(id)
    }

    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
}
