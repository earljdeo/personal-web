'use client'

import { useEffect, useRef, type MouseEvent } from 'react'

import { ButtonLink } from '@/components/ui/button'
import type { SectionId } from '@/lib/content-types'

import { scrollToTarget } from './scroll-to-target'
import type { SiteHeaderProps } from './site-header'

type Props = SiteHeaderProps & {
  id: string
  activeId: SectionId
  /** returnFocus: true when closed with Esc or Close (focus goes back to the Menu pill). */
  onClose: (returnFocus: boolean) => void
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * The full-screen menu dialog for phones and tablets, on the ink band: the sections in large
 * display type, then the résumé. Focus stays inside it; Esc and Close return focus to the Menu
 * pill.
 */
export function MobileMenu({ id, nav, resume, activeId, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const firstLinkRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    firstLinkRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose(true)
        return
      }
      if (event.key !== 'Tab' || !dialog) return

      // Keep Tab and Shift+Tab inside the dialog.
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    // The menu is for small screens only; close it if the window grows to desktop width.
    const desktop = window.matchMedia('(min-width: 1024px)')
    const onDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) onClose(false)
    }

    document.addEventListener('keydown', onKeyDown)
    desktop.addEventListener('change', onDesktop)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
      desktop.removeEventListener('change', onDesktop)
    }
  }, [onClose])

  /** Closes the menu, then scrolls to the target and focuses its heading. */
  const jumpTo = (event: MouseEvent<HTMLAnchorElement>, targetId: string) => {
    event.preventDefault()
    onClose(false)
    // Wait for the menu to unmount (and scrolling to unlock) before moving.
    requestAnimationFrame(() => scrollToTarget(targetId))
  }

  return (
    <div
      ref={dialogRef}
      id={id}
      className="site-header-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
    >
      <div className="site-header-menu-top">
        <button
          type="button"
          className="btn btn-pill"
          aria-label="Close menu"
          onClick={() => onClose(true)}
        >
          Close
        </button>
      </div>

      <nav aria-label="Menu">
        <ul className="site-header-menu-links list-unstyled">
          {nav.map((item, index) => {
            const isActive = item.id === activeId
            return (
              <li key={item.id}>
                <a
                  ref={index === 0 ? firstLinkRef : undefined}
                  href={`#${item.id}`}
                  className={isActive ? 'site-header-menu-link is-active' : 'site-header-menu-link'}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={(event) => jumpTo(event, item.id)}
                >
                  {item.label}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>

      {resume ? (
        <ButtonLink
          href={resume.url}
          download
          size="lg"
          icon="arrow-down"
          className="site-header-menu-resume"
        >
          {resume.label}
        </ButtonLink>
      ) : null}
    </div>
  )
}
