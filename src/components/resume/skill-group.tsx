'use client'

import { useEffect, useId, useState } from 'react'

import { Icon } from '@/components/icons/icon'
import { TagList } from '@/components/ui/tag-list'
import { pluralize } from '@/lib/format'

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
 * this script runs, so nothing jumps on load. `is-open` marks an expanded card, so an open card
 * can match its open neighbour's height while a collapsed one stays compact.
 */
export function SkillGroup({ title, skills, isInitiallyOpen }: Props) {
  const isDesktop = useIsDesktop()
  const [isOpen, setIsOpen] = useState(isInitiallyOpen)
  const panelId = useId()
  const count = pluralize(skills.length, 'skill')

  const heading = (
    <span className="resume-group-heading">
      <span className="resume-group-title">{title}</span>
      <span className="resume-group-count">{count}</span>
    </span>
  )

  return (
    <li className={isDesktop || isOpen ? 'resume-group is-open' : 'resume-group'}>
      {isDesktop ? (
        <h3 className="resume-group-header">{heading}</h3>
      ) : (
        <h3 className="resume-group-header-wrap">
          <button
            type="button"
            className="resume-group-header"
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setIsOpen((open) => !open)}
          >
            {heading}
            <Icon
              name={isOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
              className="resume-group-chevron d-lg-none"
            />
          </button>
        </h3>
      )}
      <div id={panelId} className="resume-group-panel" hidden={!isDesktop && !isOpen}>
        <TagList tags={skills} label={`${title} skills`} />
      </div>
    </li>
  )
}
