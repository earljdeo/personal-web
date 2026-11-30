import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

import { Icon, type IconName } from '@/components/icons/icon'

import styles from './button.module.scss'

type Variant = 'primary' | 'secondary' | 'ghost'

type CommonProps = {
  variant?: Variant
  icon?: IconName
  /** Full width on phones (stacked layouts), natural width from tablet up. */
  isFullWidthOnMobile?: boolean
  /** Full width at every size. */
  isFullWidth?: boolean
  children: ReactNode
}

function classNames({
  variant = 'primary',
  isFullWidthOnMobile,
  isFullWidth,
}: Omit<CommonProps, 'children'>) {
  return [
    styles.button,
    styles[variant],
    isFullWidthOnMobile ? styles.fullWidthOnMobile : '',
    isFullWidth ? styles.fullWidth : '',
  ]
    .filter(Boolean)
    .join(' ')
}

function Content({ icon, children }: Pick<CommonProps, 'icon' | 'children'>) {
  return (
    <>
      <span>{children}</span>
      {icon ? <Icon name={icon} size={18} /> : null}
    </>
  )
}

export function ButtonLink({
  variant,
  icon,
  isFullWidthOnMobile,
  isFullWidth,
  children,
  className,
  ...anchorProps
}: CommonProps & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...anchorProps}
      className={[classNames({ variant, isFullWidthOnMobile, isFullWidth }), className]
        .filter(Boolean)
        .join(' ')}
    >
      <Content icon={icon}>{children}</Content>
    </a>
  )
}

export function Button({
  variant,
  icon,
  isFullWidthOnMobile,
  isFullWidth,
  children,
  className,
  type = 'button',
  ...buttonProps
}: CommonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...buttonProps}
      type={type}
      className={[classNames({ variant, isFullWidthOnMobile, isFullWidth }), className]
        .filter(Boolean)
        .join(' ')}
    >
      <Content icon={icon}>{children}</Content>
    </button>
  )
}
