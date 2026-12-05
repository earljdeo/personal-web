'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Icon } from '@/components/icons/icon'
import { Brand } from '@/components/ui/brand'
import { ButtonLink } from '@/components/ui/button'
import type { Doors, NavItem, SectionId } from '@/lib/content-types'

import { MobileMenu } from './mobile-menu'
import { useActiveSection } from './use-active-section'
import { useAnchorJumps } from './use-anchor-jumps'

export type SiteHeaderProps = {
  nav: NavItem[]
  monogram: string
  displayName: string
  resume: { url: string; label: string; shortLabel: string } | null
  email: string
  linkedin: { url: string; label: string } | null
  /** The résumé, "See the work" and "Send a message": the phone menu's three equal pills. */
  doors: Doors
}

const MENU_ID = 'mobile-menu'

export function SiteHeader(props: SiteHeaderProps) {
  const { nav, monogram, displayName, resume } = props
  const ids = useMemo<SectionId[]>(() => nav.map((item) => item.id), [nav])
  const activeId = useActiveSection(ids)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const shouldReturnFocus = useRef(false)
  useAnchorJumps()

  const closeMenu = useCallback((returnFocus: boolean) => {
    shouldReturnFocus.current = returnFocus
    setIsMenuOpen(false)
  }, [])

  // Return focus to the menu button after closing with Esc or the X button.
  useEffect(() => {
    if (!isMenuOpen && shouldReturnFocus.current) {
      shouldReturnFocus.current = false
      menuButtonRef.current?.focus()
    }
  }, [isMenuOpen])

  return (
    <header className="site-header">
      <div className="site-header-desktop">
        <nav className="site-header-bar" aria-label="Main">
          <Brand monogram={monogram} name={displayName} />
          <ul className="site-header-links list-unstyled">
            {nav.map((item) => {
              const isActive = item.id === activeId
              return (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className={isActive ? 'site-header-link is-active' : 'site-header-link'}
                    aria-current={isActive ? 'true' : undefined}
                  >
                    <span className="site-header-link-dot" aria-hidden="true" />
                    {item.label}
                  </a>
                </li>
              )
            })}
          </ul>
          {resume ? (
            <ButtonLink
              href={resume.url}
              download
              variant="secondary"
              icon="download"
              className="site-header-cta"
            >
              {resume.shortLabel}
            </ButtonLink>
          ) : null}
        </nav>
      </div>

      <div className="site-header-mobile-bar">
        <Brand monogram={monogram} name={displayName} />
        <button
          ref={menuButtonRef}
          type="button"
          className="site-header-icon-button"
          aria-label="Open menu"
          aria-expanded={isMenuOpen}
          aria-controls={MENU_ID}
          onClick={() => setIsMenuOpen(true)}
        >
          <Icon name="menu" size={22} />
        </button>
      </div>

      {isMenuOpen ? (
        <MobileMenu {...props} id={MENU_ID} activeId={activeId} onClose={closeMenu} />
      ) : null}
    </header>
  )
}
