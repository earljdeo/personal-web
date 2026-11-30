'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Icon } from '@/components/icons/icon'
import { Brand } from '@/components/ui/brand'
import { ButtonLink } from '@/components/ui/button'
import type { NavItem, SectionId } from '@/lib/content-types'

import { MobileMenu } from './mobile-menu'
import styles from './site-header.module.scss'
import { useActiveSection } from './use-active-section'

export type SiteHeaderProps = {
  nav: NavItem[]
  monogram: string
  displayName: string
  resume: { url: string; label: string; shortLabel: string } | null
  email: string
  linkedin: { url: string; label: string } | null
  badgeShort: string
}

const MENU_ID = 'mobile-menu'

export function SiteHeader(props: SiteHeaderProps) {
  const { nav, monogram, displayName, resume } = props
  const ids = useMemo<SectionId[]>(() => nav.map((item) => item.id), [nav])
  const activeId = useActiveSection(ids)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const shouldReturnFocus = useRef(false)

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
    <header className={styles.header}>
      <div className={styles.desktopWrap}>
        <nav className={styles.bar} aria-label="Main">
          <Brand monogram={monogram} name={displayName} />
          <ul className={styles.links}>
            {nav.map((item) => {
              const isActive = item.id === activeId
              return (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className={`${styles.link} ${isActive ? styles.active : ''}`}
                    aria-current={isActive ? 'true' : undefined}
                  >
                    <span className={styles.dot} aria-hidden="true" />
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
              className={styles.cta}
            >
              {resume.shortLabel}
            </ButtonLink>
          ) : null}
        </nav>
      </div>

      <div className={styles.mobileBar}>
        <Brand monogram={monogram} name={displayName} />
        <button
          ref={menuButtonRef}
          type="button"
          className={styles.iconButton}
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
