'use client'

/** The address for a jump target: the bare page for Home, otherwise "#id". */
function addressFor(id: string): string {
  return id === 'home' ? `${location.pathname}${location.search}` : `#${id}`
}

/**
 * Runs `callback` once scrolling has settled: on `scrollend`, or 150ms after the last scroll
 * event where `scrollend` isn't supported (150ms after the call if nothing scrolls).
 */
function afterScrolling(callback: () => void): void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let isDone = false
  const done = () => {
    if (isDone) return
    isDone = true
    clearTimeout(timer)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('scrollend', done)
    callback()
  }
  const onScroll = () => {
    clearTimeout(timer)
    timer = setTimeout(done, 150)
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('scrollend', done)
  timer = setTimeout(done, 150)
}

/**
 * Scrolls to an element by id (a section, or the contact form) and moves keyboard focus to its
 * first heading, or else to its first element with tabindex="-1" (the contact form's sent
 * message), so screen reader and keyboard users continue from there. Smooth only when motion is
 * allowed. The target lands below the sticky header through its CSS `scroll-margin-top`.
 *
 * The address bar shows the target, without adding a history entry. While a smooth scroll
 * passes other sections the scroll-spy rewrites the address, so it is written again once the
 * scroll settles.
 */
export function scrollToTarget(id: string): void {
  const target = document.getElementById(id)
  if (!target) return

  const address = addressFor(id)
  history.replaceState(history.state, '', address)

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' })

  const focusTarget =
    target.querySelector<HTMLElement>('h1, h2, h3') ??
    target.querySelector<HTMLElement>('[tabindex="-1"]')
  focusTarget?.focus({ preventScroll: true })

  afterScrolling(() => {
    // Only while the target is still on screen: the visitor may have scrolled elsewhere.
    const { top, bottom } = target.getBoundingClientRect()
    if (top < window.innerHeight && bottom > 0) history.replaceState(history.state, '', address)
  })
}
