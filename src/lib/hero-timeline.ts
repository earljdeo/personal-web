/**
 * Timing for the hero intro (design handoff §6). All values are milliseconds from first paint.
 * The spec is written for "HELLO, I'M" (10 characters) and "Deo Co" (6). If the owner edits
 * either text in the CMS, later steps shift so the sequence still plays in order.
 */
export const HERO_TIMING = {
  greetingCaretAt: 200,
  greetingStart: 300,
  greetingStep: 40,
  nameStart: 900,
  nameStep: 80,
  /** Spec dot time; later steps are defined relative to it. */
  specDotAt: 1380,
  title: 1600,
  bio: [1680, 1760],
  primaryButton: 1840,
  secondaryButton: 1920,
  stats: [2000, 2080, 2160, 2240],
  nowCard: 2320,
  /** The caret blinks after the dot and is removed at this time (spec: 2700). */
  caretRemovedAfterDot: 1320,
} as const

export type HeroTimeline = {
  greetingChars: number[]
  nameChars: number[]
  dot: number
  /** Added to every step after the name (0 when the texts have the spec lengths). */
  shift: number
  title: number
  bio: (index: number) => number
  primaryButton: number
  secondaryButton: number
  stat: (index: number) => number
  nowCard: number
}

export function getHeroTimeline(greeting: string, name: string): HeroTimeline {
  const t = HERO_TIMING
  const greetingChars = Array.from(greeting).map((_, i) => t.greetingStart + t.greetingStep * i)
  const lastGreeting = greetingChars.at(-1) ?? t.greetingStart
  // Keep the spec's 240 ms gap (660 → 900) between the greeting and the name.
  const nameStart = Math.max(t.nameStart, lastGreeting + 240)
  const nameChars = Array.from(name).map((_, i) => nameStart + t.nameStep * i)
  const dot = (nameChars.at(-1) ?? nameStart) + t.nameStep
  const shift = Math.max(0, dot - t.specDotAt)

  const bioStep = t.bio[1] - t.bio[0]
  const statStep = t.stats[1] - t.stats[0]

  return {
    greetingChars,
    nameChars,
    dot,
    shift,
    title: t.title + shift,
    bio: (index) => t.bio[0] + bioStep * index + shift,
    primaryButton: t.primaryButton + shift,
    secondaryButton: t.secondaryButton + shift,
    stat: (index) => t.stats[0] + statStep * index + shift,
    nowCard: t.nowCard + shift,
  }
}
