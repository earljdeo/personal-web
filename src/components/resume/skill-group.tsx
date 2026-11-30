'use client'

import { useEffect, useId, useState } from 'react'

import { Icon } from '@/components/icons/icon'
import { TagList } from '@/components/ui/tag-list'
import { pluralize } from '@/lib/format'

import styles from './resume.module.scss'

type Props = {
  title: string
  skills: string[]
  isInitiallyOpen: boolean
}

const DESKTOP_QUERY = '(min-width: 1024px)'

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(false)

  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY)
    const update = () => setIsDesktop(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return isDesktop
}

/**
 * Skill group card (design handoff §3.13). Phones and tablets: an accordion header button.
 * Desktop: always expanded and not interactive. CSS shows desktop groups expanded even before
 * this script runs, so nothing jumps on load.
 */
export function SkillGroup({ title, skills, isInitiallyOpen }: Props) {
  const isDesktop = useIsDesktop()
  const [isOpen, setIsOpen] = useState(isInitiallyOpen)
  const panelId = useId()
  const count = pluralize(skills.length, 'skill')

  const heading = (
    <span className={styles.groupHeading}>
      <span className={styles.groupTitle}>{title}</span>
      <span className={styles.groupCount}>{count}</span>
    </span>
  )

  return (
    <li className={styles.group}>
      {isDesktop ? (
        <h3 className={styles.groupHeader}>{heading}</h3>
      ) : (
        <h3 className={styles.groupHeaderWrap}>
          <button
            type="button"
            className={styles.groupHeader}
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setIsOpen((open) => !open)}
          >
            {heading}
            <Icon
              name={isOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
              className={styles.chevron}
            />
          </button>
        </h3>
      )}
      <div id={panelId} className={styles.groupPanel} hidden={!isDesktop && !isOpen}>
        <TagList tags={skills} label={`${title} skills`} />
      </div>
    </li>
  )
}
