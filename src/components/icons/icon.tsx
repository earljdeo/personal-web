import type { ReactNode } from 'react'

import type { ContentIconName } from '@/lib/icons'

/**
 * Inline SVG icons (24×24, stroked with currentColor). UI icons follow Lucide geometry
 * (ISC license); chip and fun-fact icons come from the approved design assets.
 */

export type UiIconName =
  | 'arrow-right'
  | 'arrow-up-right'
  | 'arrow-up'
  | 'arrow-down'
  | 'download'
  | 'mail'
  | 'link'
  | 'map-pin'
  | 'clock'
  | 'menu'
  | 'x'
  | 'alert-circle'
  | 'check'
  | 'chevron-down'
  | 'chevron-up'
  | 'send'

export type IconName = UiIconName | ContentIconName

const PATHS: Record<IconName, ReactNode> = {
  // UI icons (design handoff §7.4)
  'arrow-right': (
    <>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </>
  ),
  'arrow-up-right': (
    <>
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </>
  ),
  'arrow-up': (
    <>
      <path d="m5 12 7-7 7 7" />
      <path d="M12 19V5" />
    </>
  ),
  'arrow-down': (
    <>
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </>
  ),
  download: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
      <path d="M12 15V3" />
    </>
  ),
  mail: (
    <>
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </>
  ),
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </>
  ),
  'map-pin': (
    <>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  menu: (
    <>
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </>
  ),
  x: (
    <>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </>
  ),
  'alert-circle': (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  'chevron-down': <path d="m6 9 6 6 6-6" />,
  'chevron-up': <path d="m18 15-6-6-6 6" />,
  send: (
    <>
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </>
  ),
  briefcase: (
    <>
      <rect width="20" height="14" x="2" y="7" rx="2" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </>
  ),
  'graduation-cap': (
    <>
      <path d="M22 10 12 5 2 10l10 5 10-5Z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
      <path d="M22 10v6" />
    </>
  ),

  // Bio chip icons (design handoff §5)
  code: <path d="m8 8-4 4 4 4M16 8l4 4-4 4" />,
  monitor: (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M9 20.5h6M12 16.5v4" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z" />
      <path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z" />
    </>
  ),
  bot: (
    <>
      <rect x="4" y="8" width="16" height="11" rx="3" />
      <path d="M12 8V4.5M9.5 4.5h5" />
      <path d="M9 13h.01M15 13h.01" strokeWidth={2.6} />
    </>
  ),
  nodes: (
    <>
      <circle cx="6" cy="6" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <circle cx="12" cy="18" r="2.5" />
      <path d="M8.5 6h7M7.3 8.2l3.4 7.4M16.7 8.2l-3.4 7.4" />
    </>
  ),
  pencil: <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z" />,

  // Fun-fact icons (design assets, icons/fun-facts)
  coding: (
    <>
      <rect x="2.5" y="3.5" width="19" height="13" rx="2" />
      <path d="M8 20.5h8M12 16.5v4" />
      <path d="M9.5 7.5 7 10l2.5 2.5M14.5 7.5 17 10l-2.5 2.5" />
    </>
  ),
  riding: (
    <>
      <circle cx="5" cy="16.5" r="3.25" />
      <circle cx="19" cy="16.5" r="3.25" />
      <path d="M5 16.5 8.5 11h5.5l5 5.5" />
      <path d="M14 11l2-4h2.5" />
      <path d="M8.5 11 11 16.5h2.5" />
    </>
  ),
  coffee: (
    <>
      <path d="M4 10h12v3.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V10Z" />
      <path d="M16 11h1.25a2.75 2.75 0 0 1 0 5.5H15.5" />
      <path d="M8 3c0 1 1 1.5 1 2.5S8 7 8 8M12 3c0 1 1 1.5 1 2.5S12 7 12 8" />
      <path d="M3 21.5h14" />
    </>
  ),
  badminton: (
    <>
      <circle cx="6" cy="18" r="2.75" />
      <path d="M5.8 15.1 11.7 3.9 20.1 12.3 8.9 18.2" />
      <path d="M7.4 16.6 15.9 8.1M9.7 9.3l5 5" />
      <path d="M11.7 3.9c3.2 1.1 7.3 5.2 8.4 8.4" />
    </>
  ),
  taekwondo: (
    <>
      <circle cx="6.5" cy="4.5" r="2" />
      <path d="M7.5 7.5 9.5 13" />
      <path d="M9.5 13 20.5 9.5" />
      <path d="M9.5 13 8 21" />
      <path d="M8 9 4 11.5M8 9l3.5-2" />
    </>
  ),
  gaming: (
    <>
      <path d="M6.75 7.5h10.5a4.5 4.5 0 0 1 4.4 5.45l-.85 4a2.4 2.4 0 0 1-4 1.2L14.75 16.5h-5.5L7.2 18.15a2.4 2.4 0 0 1-4-1.2l-.85-4A4.5 4.5 0 0 1 6.75 7.5Z" />
      <path d="M7.75 10.5v3.5M6 12.25h3.5" />
      <path d="M15.5 11h.01M17.5 13h.01" strokeWidth={2.5} />
    </>
  ),
}

type IconProps = {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
}

/** Decorative icon: always hidden from screen readers; the surrounding text carries the meaning. */
export function Icon({ name, size = 24, strokeWidth = 1.75, className }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {PATHS[name]}
    </svg>
  )
}

/** The LinkedIn mark, filled with currentColor. Decorative: the link text names LinkedIn. */
export function LinkedinIcon({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path
        fillRule="evenodd"
        d="M2.5 0h11A2.5 2.5 0 0 1 16 2.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 0 13.5v-11A2.5 2.5 0 0 1 2.5 0ZM2.9 6.3h2.2v6.4H2.9ZM4 2.9a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6ZM6.6 6.3h2.1v.9c.4-.6 1.1-1.1 2.2-1.1 1.8 0 2.4 1.1 2.4 3v3.6h-2.2V9.4c0-.9-.3-1.5-1.1-1.5-.9 0-1.3.6-1.3 1.6v3.2H6.6Z"
      />
    </svg>
  )
}
