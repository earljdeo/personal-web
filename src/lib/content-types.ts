import type { LexicalRoot } from './bio'
import type { ContentIconName } from './icons'

/** What the page renders. Built from Payload documents (or the dev fallback) in content-mapper.ts. */

/**
 * The page's sections, in page order. The ids are the page's addresses (`#resume` is the Skills
 * section), kept from v1 so old links, the scroll-spy and the checks keep working.
 */
export type SectionId =
  'home' | 'about' | 'experiences' | 'projects' | 'resume' | 'testimonials' | 'contact'

export type ImageAsset = {
  url: string
  alt: string
  width: number | null
  height: number | null
}

export type SectionHeading = {
  title: string
  lede: string | null
  mobileLede: string | null
}

/** A menu pill. Home is the "DC" pill, so it is not listed. */
export type NavItem = { id: Exclude<SectionId, 'home'>; label: string }

export type ContactMethodKind = 'email' | 'linkedin' | 'location' | 'availability'

export type ContactMethod = {
  kind: ContactMethodKind
  label: string
  value: string
  href: string | null
  isExternal: boolean
}

/** One stop on the About me time-zone line. `timeZone` is null when its clock is hidden. */
export type TimeZoneStop = {
  label: string
  timeZone: string | null
  zoneName: string
  isHome: boolean
}

export type ExperienceSlideData = {
  id: string
  role: string
  company: string
  companyContext: string
  /** "Remote · Part-time" */
  meta: string
  dateRange: string
  isCurrent: boolean
  highlights: string[]
  logo: ImageAsset | null
  /** A logo with the company name in it is shown larger. */
  logoIncludesName: boolean
}

export type ProjectRowData = {
  id: string
  title: string
  kicker: string
  description: string
  stack: string[]
  logo: ImageAsset | null
  url: string | null
}

export type TestimonialData = {
  id: string
  /** Without quotation marks at either end: the page adds them. */
  quote: string
  name: string
  role: string
  company: string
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
    location: string
    /** "UTC+8" */
    timezone: string
    /** "Central Luzon, Philippines (UTC+8)" */
    locationLine: string
    availability: string
    /** A checked IANA zone for the live clock, or null to hide the clock. */
    clockTimeZone: string | null
    email: string
    linkedin: { url: string; label: string } | null
    footer: { copyright: string; tagline: string }
    seo: { title: string; description: string }
  }
  /** The "DC" pill's link name, after the display name ("Deo Co, Home"). */
  homeLabel: string
  /** The sections after the hero that have content, in page order. */
  nav: NavItem[]
  resumeDownload: { url: string; label: string; shortLabel: string } | null
  hero: {
    greeting: string
    portrait: ImageAsset | null
    /** "Now: Senior Frontend Engineer · Gravstein Norge" */
    now: { label: string; text: string } | null
  }
  about: {
    /** The section's small heading: the menu label ("About Me"). */
    label: string
    bio: LexicalRoot | null
    /** Two client stops and the home stop, or empty to hide the line. */
    timeZones: TimeZoneStop[]
    heading: SectionHeading
    avatar: ImageAsset | null
    facts: Array<{ label: string; value: string; hideOnMobile: boolean }>
    summaryLead: string
    summaryBody: string
    industriesLabel: string
    industries: string[]
    infoCards: Array<{ title: string; body: string; tags: string[] }>
    funFacts: {
      title: string
      items: Array<{ icon: ContentIconName; label: string }>
    }
  }
  experience: {
    heading: SectionHeading
    entries: ExperienceSlideData[]
  }
  projects: {
    title: string
    note: string
    items: ProjectRowData[]
  }
  resume: {
    heading: SectionHeading
    /** The moving strip; empty hides it. */
    marqueeSkills: string[]
    skillGroups: Array<{ title: string; skills: string[] }>
    banner: { title: string; description: string; shortDescription: string }
  }
  testimonials: {
    title: string
    /** The LinkedIn pill, or null while there is no LinkedIn profile URL. */
    link: { url: string; label: string } | null
    items: TestimonialData[]
  }
  contact: {
    heading: SectionHeading
    methods: ContactMethod[]
    form: ContactFormCopy
  }
}
