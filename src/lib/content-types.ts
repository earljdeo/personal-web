import type { ChipVariant, LexicalRoot } from './bio'
import type { ContentIconName } from './icons'

/** What the page renders. Built from Payload documents (or the dev fallback) in content-mapper.ts. */

export type SectionId = 'home' | 'about' | 'resume' | 'experiences' | 'contact'

export type ImageAsset = {
  url: string
  alt: string
  width: number | null
  height: number | null
}

export type SectionHeading = {
  index: string
  name: string
  title: string
  lede: string | null
  mobileLede: string | null
}

export type NavItem = { id: SectionId; label: string; index: string }

export type CtaLink = { label: string; href: `#${SectionId}` }

/** The four sections after the hero, listed by the hero's chapter index. */
export type ChapterId = Exclude<SectionId, 'home'>

/** One row of the hero's chapter index. Its action comes from `doors` (or `readMoreLabel`). */
export type ChapterRow = {
  id: ChapterId
  /** "01" to "04", the same number as the section heading. */
  number: string
  /** The menu label, e.g. "About Me". */
  name: string
  href: `#${ChapterId}`
  /** Shown with its figures emphasized; null hides the line. */
  proof: string | null
}

/** A same-page or file link with its visible label. */
export type DoorLink = { href: string; label: string }

/**
 * The three ways into the page, shared by the chapter index and the phone menu: the résumé PDF
 * (null while none is uploaded), the work and the contact form.
 */
export type Doors = {
  resume: (DoorLink & { compactLabel: string }) | null
  work: DoorLink
  message: DoorLink
}

export type ContactMethodKind = 'email' | 'linkedin' | 'location' | 'availability'

export type ContactMethod = {
  kind: ContactMethodKind
  label: string
  value: string
  href: string | null
  isExternal: boolean
}

export type TimelineEntry = {
  id: string
  role: string
  companyLine: string
  meta: string
  dateRange: string
  isCurrent: boolean
  highlights: string[]
}

export type ProjectCardData = {
  id: string
  title: string
  kicker: string
  description: string
  stack: string[]
  logo: ImageAsset | null
  url: string | null
}

export type ContactFormCopy = {
  title: string
  hint: string
  nameLabel: string
  namePlaceholder: string
  emailLabel: string
  emailPlaceholder: string
  messageLabel: string
  messagePlaceholder: string
  submitLabel: string
  privacyNote: string
  successTitle: string
  successBody: string
  sendAnotherLabel: string
}

export type SiteContent = {
  site: {
    displayName: string
    fullName: string
    jobTitle: string
    monogram: string
    /** "Central Luzon, Philippines (UTC+8)" */
    locationLine: string
    timezone: string
    availability: string
    email: string
    linkedin: { url: string; label: string } | null
    badge: { long: string; short: string }
    footer: { copyright: string; tagline: string }
    seo: { title: string; description: string }
  }
  nav: NavItem[]
  resumeDownload: { url: string; label: string; shortLabel: string } | null
  doors: Doors
  hero: {
    greeting: string
    bio: LexicalRoot | null
    chapters: ChapterRow[]
    /** Row 01's quiet text link ("Read more"). */
    readMoreLabel: string
    primaryCta: CtaLink
    secondaryCta: CtaLink
    portrait: ImageAsset | null
    nowCard: { label: string; title: string; details: string } | null
    stats: Array<{ value: string; label: string; shortLabel: string }>
  }
  about: {
    heading: SectionHeading
    avatar: ImageAsset | null
    name: string
    subtitle: string
    shortSubtitle: string
    facts: Array<{ label: string; value: string; hideOnMobile: boolean }>
    summaryLead: string
    summaryBody: string
    industriesLabel: string
    industries: string[]
    infoCards: Array<{ icon: ContentIconName; title: string; body: string; tags: string[] }>
    funFacts: {
      eyebrow: string
      title: string
      items: Array<{ icon: ContentIconName; label: string }>
    }
  }
  resume: {
    heading: SectionHeading
    skillGroups: Array<{ title: string; skills: string[]; openOnMobile: boolean }>
    banner: { eyebrow: string; title: string; description: string; shortDescription: string }
  }
  experience: {
    heading: SectionHeading
    entries: TimelineEntry[]
    projectsTitle: string
    projectsNote: string
    projects: ProjectCardData[]
  }
  contact: {
    heading: SectionHeading
    methods: ContactMethod[]
    form: ContactFormCopy
  }
}

export type BioChipData = { icon: ContentIconName; label: string; variant: ChipVariant }
