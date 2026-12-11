'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Brand } from '@/components/ui/brand'
import { ButtonLink } from '@/components/ui/button'
import type { NavItem, SectionId } from '@/lib/content-types'

import { MobileMenu } from './mobile-menu'
import { useActiveSection } from './use-active-section'
import { useAnchorJumps } from './use-anchor-jumps'
import { useHeaderBand } from './use-header-band'

export type SiteHeaderProps = {
  nav: NavItem[]
  monogram: string
  displayName: string
  /** The "DC" pill's link name, after the display name ("Deo Co, Home"). */
  homeLabel: string
  resume: { url: string; label: string; shortLabel: string } | null
}

const MENU_ID = 'mobile-menu'
const BAND_CLASS = { hero: ' is-on-hero', dark: '', light: ' is-on-light' } as const

/**
 * The fixed pill bar. Desktop: the "DC" pill and a pill per section on the left, the résumé and
 * Contact on the right. Phones and tablets: Menu and Contact. The pill for the section in the
 * middle of the screen is highlighted, and the pills take the colours of the band under them.
 */
export function SiteHeader(props: SiteHeaderProps) {
  const { nav, monogram, displayName, homeLabel, resume } = props
  const ids = useMemo<SectionId[]>(() => ['home', ...nav.map((item) => item.id)], [nav])
  const activeId = useActiveSection(ids)
  const band = useHeaderBand()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const shouldReturnFocus = useRef(false)
  useAnchorJumps()

  const closeMenu = useCallback((returnFocus: boolean) => {
    shouldReturnFocus.current = returnFocus
    setIsMenuOpen(false)
  }, [])

  // Return focus to the menu button after closing with Esc or the Close pill.
  useEffect(() => {
    if (!isMenuOpen && shouldReturnFocus.current) {
      shouldReturnFocus.current = false
      menuButtonRef.current?.focus()
    }
  }, [isMenuOpen])

  const contact = nav.find((item) => item.id === 'contact')
  const pill = (item: NavItem, extraClass = '') => {
    const isActive = item.id === activeId
    return (
      <a
        href={`#${item.id}`}
        className={`btn btn-pill site-header-link${extraClass}${isActive ? ' is-active' : ''}`}
        aria-current={isActive ? 'true' : undefined}
      >
        {item.label}
      </a>
    )
  }

  return (
    <header className={`site-header${BAND_CLASS[band]}`}>
      <nav className="site-header-bar" aria-label="Main">
        <ul className="site-header-links list-unstyled">
          <li>
            <Brand monogram={monogram} name={displayName} homeLabel={homeLabel} />
          </li>
          {nav
            .filter((item) => item.id !== 'contact')
            .map((item) => (
              <li key={item.id}>{pill(item)}</li>
            ))}
        </ul>

        <button
          ref={menuButtonRef}
          type="button"
          className="btn btn-pill site-header-menu-button"
          aria-expanded={isMenuOpen}
          aria-controls={MENU_ID}
          onClick={() => setIsMenuOpen(true)}
        >
          Menu
        </button>

        <div className="site-header-end">
          {resume ? (
            <ButtonLink
              href={resume.url}
              download
              icon="arrow-down"
              className="site-header-resume"
            >
              {resume.shortLabel}
            </ButtonLink>
          ) : null}
          {contact ? pill(contact, ' site-header-link--contact') : null}
        </div>
      </nav>

      {isMenuOpen ? (
        <MobileMenu {...props} id={MENU_ID} activeId={activeId} onClose={closeMenu} />
      ) : null}
    </header>
  )
}
