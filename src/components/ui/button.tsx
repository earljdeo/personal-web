import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

import { Icon, type IconName } from '@/components/icons/icon'

type Variant = 'pill' | 'sun'
type Size = 'sm' | 'md' | 'lg' | 'xl'

/** Bootstrap's `btn` with the site's pill variants and sizes, themed in src/styles/bootstrap.scss. */
const VARIANT_CLASS: Record<Variant, string> = { pill: 'btn-pill', sun: 'btn-sun' }
const SIZE_CLASS: Record<Size, string> = { sm: 'btn-sm', md: '', lg: 'btn-lg', xl: 'btn-xl' }

type CommonProps = {
  /** `pill` is outlined in the band's colours; `sun` is the one filled accent. */
  variant?: Variant
  size?: Size
  /** Shown after the label. */
  icon?: IconName
  /** Full width on phones, natural width from tablet up. */
  isFullWidthOnMobile?: boolean
  children: ReactNode
}

function classNames(
  { variant = 'pill', size = 'md', isFullWidthOnMobile }: Omit<CommonProps, 'children'>,
  className?: string,
) {
  return [
    'btn',
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    isFullWidthOnMobile ? 'w-100 w-md-auto' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

function Content({ icon, children }: Pick<CommonProps, 'icon' | 'children'>) {
  return (
    <>
      {children}
      {icon ? <Icon name={icon} size={16} strokeWidth={1.75} /> : null}
    </>
  )
}

export function ButtonLink({
  variant,
  size,
  icon,
  isFullWidthOnMobile,
  children,
  className,
  ...anchorProps
}: CommonProps & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a {...anchorProps} className={classNames({ variant, size, isFullWidthOnMobile }, className)}>
      <Content icon={icon}>{children}</Content>
    </a>
  )
}

export function Button({
  variant,
  size,
  icon,
  isFullWidthOnMobile,
  children,
  className,
  type = 'button',
  ...buttonProps
}: CommonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...buttonProps}
      type={type}
      className={classNames({ variant, size, isFullWidthOnMobile }, className)}
    >
      <Content icon={icon}>{children}</Content>
    </button>
  )
}
