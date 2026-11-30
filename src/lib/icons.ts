/**
 * Icons the owner can pick in the CMS (bio chips, fun facts, highlight cards).
 * The SVG drawings live in `src/components/icons/icon.tsx`; this file has no JSX so the
 * Payload config can import it from the CLI.
 */
export const CONTENT_ICONS = {
  code: 'Code brackets </>',
  monitor: 'Monitor',
  sparkles: 'Sparkles (AI)',
  bot: 'Robot',
  nodes: 'Connected nodes (workflow)',
  pencil: 'Pencil',
  coding: 'Laptop with code',
  riding: 'Bike',
  coffee: 'Coffee cup',
  badminton: 'Badminton racket',
  taekwondo: 'Martial arts kick',
  gaming: 'Game controller',
  briefcase: 'Briefcase',
  'graduation-cap': 'Graduation cap',
} as const

export type ContentIconName = keyof typeof CONTENT_ICONS

export const CONTENT_ICON_OPTIONS = Object.entries(CONTENT_ICONS).map(([value, label]) => ({
  label,
  value,
}))

export function isContentIconName(value: unknown): value is ContentIconName {
  return typeof value === 'string' && Object.hasOwn(CONTENT_ICONS, value)
}
