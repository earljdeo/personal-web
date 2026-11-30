'use client'

/**
 * Scrolls to a section and moves keyboard focus to its heading, so screen reader and keyboard
 * users continue from there. Smooth only when motion is allowed.
 */
export function scrollToSection(id: string): void {
  const section = document.getElementById(id)
  if (!section) return

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  section.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' })

  const focusTarget = section.querySelector<HTMLElement>('h1, h2')
  focusTarget?.focus({ preventScroll: true })
}
