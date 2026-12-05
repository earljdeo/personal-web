'use client'

import { useEffect, useRef, type MouseEvent } from 'react'

import { Icon } from '@/components/icons/icon'
import { Brand } from '@/components/ui/brand'
import { ButtonLink } from '@/components/ui/button'
import { TextLink } from '@/components/ui/text-link'
import { CONTACT_FORM_ID } from '@/lib/anchors'
import type { SectionId } from '@/lib/content-types'

import { scrollToTarget } from './scroll-to-target'
import type { SiteHeaderProps } from './site-header'

type Props = SiteHeaderProps & {
  id: string
  activeId: SectionId
  /** returnFocus: true when closed with Esc or X (focus goes back to the menu button). */
  onClose: (returnFocus: boolean) => void
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Full-screen menu dialog for phones and tablets: the numbered section links, then the email,
 * LinkedIn and three equal outlined pills (the résumé, "See the work", "Send a message").
 */
export function MobileMenu({
  id,
  nav,
  monogram,
  displayName,
  email,
  linkedin,
  doors,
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

  /** Closes the menu, then scrolls to the target and focuses its heading. */
  const jumpTo = (event: MouseEvent<HTMLAnchorElement>, targetId: string) => {
    event.preventDefault()
    onClose(false)
    // Wait for the menu to unmount (and scrolling to unlock) before moving.
    requestAnimationFrame(() => {
      history.replaceState(history.state, '', `#${targetId}`)
      scrollToTarget(targetId)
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
                  onClick={(event) => jumpTo(event, item.id)}
                >
                  {/* Home has no number; the empty column keeps the names aligned. */}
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
          <TextLink
            href={linkedin.url}
            icon="arrow-up-right"
            className="site-header-menu-linkedin"
            target="_blank"
            rel="noopener noreferrer"
          >
            LinkedIn<span className="visually-hidden"> (opens in a new tab)</span>
          </TextLink>
        ) : null}

        {/* Three equal actions, none filled. */}
        <div className="site-header-menu-actions">
          {doors.resume ? (
            <ButtonLink
              href={doors.resume.href}
              download
              variant="secondary"
              icon="download"
              isFullWidth
            >
              {doors.resume.label}
            </ButtonLink>
          ) : null}
          <ButtonLink
            href={doors.work.href}
            variant="secondary"
            icon="arrow-right"
            isFullWidth
            onClick={(event) => jumpTo(event, 'experiences')}
          >
            {doors.work.label}
          </ButtonLink>
          <ButtonLink
            href={doors.message.href}
            variant="secondary"
            icon="mail"
            isFullWidth
            onClick={(event) => jumpTo(event, CONTACT_FORM_ID)}
          >
            {doors.message.label}
          </ButtonLink>
        </div>
      </div>
    </div>
  )
}
