'use client'

/**
 * Scrolls to an element by id (a section, or the contact form) and moves keyboard focus to its
 * first heading, or else to its first element with tabindex="-1" (the contact form's sent
 * message), so screen reader and keyboard users continue from there. Smooth only when motion is
 * allowed. The target lands below the sticky header through its CSS `scroll-margin-top`.
 */
export function scrollToTarget(id: string): void {
  const target = document.getElementById(id)
  if (!target) return

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' })

  const focusTarget =
    target.querySelector<HTMLElement>('h1, h2, h3') ??
    target.querySelector<HTMLElement>('[tabindex="-1"]')
  focusTarget?.focus({ preventScroll: true })
}
