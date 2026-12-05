import type { AnchorHTMLAttributes, ReactNode } from 'react'

import { Icon, type IconName } from '@/components/icons/icon'

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  /** The ember icon after the label. */
  icon?: IconName
  children: ReactNode
}

/**
 * The quiet text link: secondary text with an ember arrow, at least 44px tall. Used by the hero
 * chapter index ("Read more") and the phone menu (LinkedIn).
 */
export function TextLink({ icon = 'arrow-right', children, className, ...anchorProps }: Props) {
  return (
    <a {...anchorProps} className={['text-link', className].filter(Boolean).join(' ')}>
      <span>{children}</span>
      <Icon name={icon} size={18} className="text-link-icon" />
    </a>
  )
}
