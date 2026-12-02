'use client'

import { useEffect, useRef, type MouseEvent } from 'react'

import { Icon } from '@/components/icons/icon'
import { AvailabilityBadge } from '@/components/ui/availability-badge'
import { Brand } from '@/components/ui/brand'
import { ButtonLink } from '@/components/ui/button'
import type { SectionId } from '@/lib/content-types'

import { scrollToSection } from './scroll-to-section'
import type { SiteHeaderProps } from './site-header'

type Props = SiteHeaderProps & {
  id: string
  activeId: SectionId
  /** returnFocus: true when closed with Esc or X (focus goes back to the menu button). */
  onClose: (returnFocus: boolean) => void
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Full-screen menu dialog for phones and tablets (design handoff §3.4 and §8). */
export function MobileMenu({
  id,
  nav,
  monogram,
  displayName,
  resume,
  email,
  linkedin,
  badgeShort,
  activeId,
  onClose,
}: Props) {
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

  const onLinkClick = (event: MouseEvent<HTMLAnchorElement>, sectionId: SectionId) => {
    event.preventDefault()
    onClose(false)
    // Wait for the menu to unmount (and scrolling to unlock) before moving.
    requestAnimationFrame(() => {
      history.replaceState(history.state, '', `#${sectionId}`)
      scrollToSection(sectionId)
    })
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
        <Brand monogram={monogram} name={displayName} onClick={() => onClose(false)} />
        <button
          type="button"
          className="site-header-icon-button"
          aria-label="Close menu"
          onClick={() => onClose(true)}
        >
          <Icon name="x" size={22} />
        </button>
      </div>

      <nav aria-label="Menu" className="site-header-menu-nav">
        <p className="site-header-menu-label">Menu</p>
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
                  onClick={(event) => onLinkClick(event, item.id)}
                >
                  <span className="site-header-menu-index">{item.index}</span>
                  <span className="site-header-menu-text">{item.label}</span>
                  <span className="site-header-menu-dot" aria-hidden="true" />
                </a>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="site-header-menu-contact">
        <p className="site-header-menu-label">Get in touch</p>
        {email ? (
          <a href={`mailto:${email}`} className="site-header-menu-email">
            {email}
          </a>
        ) : null}
        {linkedin ? (
          <a
            href={linkedin.url}
            className="site-header-menu-linkedin"
            target="_blank"
            rel="noopener noreferrer"
          >
            {linkedin.label}
          </a>
        ) : null}
        <AvailabilityBadge long={badgeShort} short={badgeShort} mode="short" />
        {resume ? (
          <ButtonLink href={resume.url} download icon="download" isFullWidth>
            {resume.label}
          </ButtonLink>
        ) : null}
      </div>
    </div>
  )
}
