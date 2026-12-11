import type {
  About,
  ContactSection,
  Experience,
  ExperienceSection,
  Home,
  Media,
  Project,
  Resume,
  SiteSetting,
  Testimonial,
  TestimonialsSection,
} from '../payload-types'
import type { LexicalRoot } from './bio'
import {
  CONTACT_DETAIL_LIMITS,
  toSafeDetailText,
  toSafeEmail,
  toSafeLinkedinUrl,
} from './contact-details'
import type {
  ContactMethod,
  ContactMethodKind,
  ImageAsset,
  NavItem,
  SectionHeading,
  SiteContent,
  TimeZoneStop,
} from './content-types'
import { formatDateRange, joinWithDots, toDisplayUrl, toSafeExternalUrl } from './format'
import { isContentIconName, type ContentIconName } from './icons'
import { toSafeTimeZone } from './time-zones'

/** Raw documents as Payload returns them (depth 1, so uploads are populated). */
export type ContentDocs = {
  siteSettings: Partial<SiteSetting>
  home: Partial<Home>
  about: Partial<About>
  resume: Partial<Resume>
  experienceSection: Partial<ExperienceSection>
  contactSection: Partial<ContactSection>
  testimonialsSection: Partial<TestimonialsSection>
  experiences: Experience[]
  projects: Project[]
  /** Published only, in their drag-and-drop order. */
  testimonials: Testimonial[]
}

type NavId = NavItem['id']

/** The sections after the hero, in page order. */
const NAV_ORDER: NavId[] = ['about', 'experiences', 'projects', 'resume', 'testimonials', 'contact']
const NAV_FALLBACK: Record<NavId | 'home', string> = {
  home: 'Home',
  about: 'About Me',
  experiences: 'Experiences',
  projects: 'Projects',
  resume: 'Resume',
  testimonials: 'Testimonials',
  contact: 'Contact',
}
const WORK_TYPE_LABELS: Record<NonNullable<Experience['workType']>, string> = {
  'full-time': 'Full-time',
  'part-time': 'Part-time',
  contract: 'Contract',
  freelance: 'Freelance',
}

const text = (value: string | null | undefined, fallback = ''): string => value?.trim() || fallback
const optionalText = (value: string | null | undefined): string | null => value?.trim() || null
const list = (values: Array<string | null | undefined> | null | undefined): string[] =>
  (values ?? []).map((value) => value?.trim() ?? '').filter(Boolean)

/** Quotation marks pasted at either end of a quote. The page adds its own. */
const OUTER_QUOTES = /^[\s"“”„«»]+|[\s"“”„«»]+$/g

export function toImageAsset(value: number | Media | null | undefined): ImageAsset | null {
  if (!value || typeof value === 'number' || !value.url) return null
  return {
    url: value.url,
    alt: value.alt ?? '',
    width: value.width ?? null,
    height: value.height ?? null,
  }
}

function iconOr(value: unknown, fallback: ContentIconName): ContentIconName {
  return isContentIconName(value) ? value : fallback
}

function isLexicalRoot(value: unknown): value is LexicalRoot {
  const root = (value as { root?: { children?: unknown } } | null)?.root
  return Boolean(root && Array.isArray(root.children))
}

const heading = (doc: {
  title?: string | null
  lede?: string | null
  mobileLede?: string | null
}): SectionHeading => ({
  title: text(doc.title),
  lede: optionalText(doc.lede),
  mobileLede: optionalText(doc.mobileLede),
})

export function toSiteContent(docs: ContentDocs): SiteContent {
  const { siteSettings: s, home, about, resume, experienceSection, contactSection } = docs

  const displayName = text(s.displayName, 'Deo Co')
  const fullName = text(s.fullName, displayName)
  const jobTitle = text(s.jobTitle)
  // Contact details come from Contact section → Contact details. They are checked again here, so
  // an invalid value hides its row, and an invalid time zone hides its clock (Intl would throw).
  const location = toSafeDetailText(contactSection.location, CONTACT_DETAIL_LIMITS.location)
  const timezone = toSafeDetailText(contactSection.timezone, CONTACT_DETAIL_LIMITS.timezone)
  const locationLine = location && timezone ? `${location} (${timezone})` : location
  // Shown as written. CI's revalidation check looks for this exact text on the built page.
  const availability = toSafeDetailText(
    contactSection.availability,
    CONTACT_DETAIL_LIMITS.availability,
  )
  const clockTimeZone = toSafeTimeZone(contactSection.clockTimeZone)
  const linkedinUrl = toSafeLinkedinUrl(contactSection.linkedinUrl)
  const email = toSafeEmail(contactSection.email) ?? ''

  const testimonials = docs.testimonials
    .map((item) => ({
      id: String(item.id),
      quote: text(item.quote).replace(OUTER_QUOTES, ''),
      name: text(item.name),
      role: text(item.role),
      company: text(item.company),
      url: toSafeExternalUrl(item.sourceUrl),
    }))
    .filter((item) => item.quote && item.name)

  // Projects and Testimonials get a pill only while they have something to show.
  const isShown: Record<NavId, boolean> = {
    about: true,
    experiences: true,
    projects: docs.projects.length > 0,
    resume: true,
    testimonials: testimonials.length > 0,
    contact: true,
  }
  const navLabel = (id: NavId | 'home') => text(s.navLabels?.[id], NAV_FALLBACK[id])
  const nav: NavItem[] = NAV_ORDER.filter((id) => isShown[id]).map((id) => ({
    id,
    label: navLabel(id),
  }))

  // Two client stops, then home. The line is drawn for exactly three stops, so it shows only
  // when all three have a name.
  const clients = contactSection.clientTimeZones
  const clientStop = (stop: NonNullable<typeof clients>['first']): TimeZoneStop => ({
    label: toSafeDetailText(stop?.label, CONTACT_DETAIL_LIMITS.label),
    timeZone: toSafeTimeZone(stop?.timeZone),
    zoneName: toSafeDetailText(stop?.zoneName, CONTACT_DETAIL_LIMITS.zoneName),
    isHome: false,
  })
  const timeZones: TimeZoneStop[] = [
    clientStop(clients?.first),
    clientStop(clients?.second),
    {
      label: location,
      timeZone: clockTimeZone,
      zoneName: joinWithDots(timezone, availability),
      isHome: true,
    },
  ]

  const resumeFile = toImageAsset(resume.resumeFile as number | Media | null | undefined)
  const nowCard = home.nowCard

  const methodValue: Record<ContactMethodKind, Omit<ContactMethod, 'kind' | 'label'> | null> = {
    email: email ? { value: email, href: `mailto:${email}`, isExternal: false } : null,
    linkedin: linkedinUrl
      ? { value: toDisplayUrl(linkedinUrl), href: linkedinUrl, isExternal: true }
      : null,
    location: locationLine ? { value: locationLine, href: null, isExternal: false } : null,
    availability: availability ? { value: availability, href: null, isExternal: false } : null,
  }

  return {
    site: {
      displayName,
      fullName,
      jobTitle,
      monogram: text(s.monogram, displayName.slice(0, 2).toUpperCase()),
      location,
      timezone,
      locationLine,
      availability,
      clockTimeZone,
      email,
      linkedin: linkedinUrl ? { url: linkedinUrl, label: toDisplayUrl(linkedinUrl) } : null,
      footer: {
        copyright: `© ${new Date().getFullYear()} ${joinWithDots(displayName, fullName)}`,
        tagline: joinWithDots(jobTitle, locationLine),
      },
      seo: {
        title: text(s.seo?.title, joinWithDots(displayName, jobTitle)),
        description: text(s.seo?.description),
      },
    },

    homeLabel: navLabel('home'),
    nav,

    resumeDownload: resumeFile
      ? {
          url: resumeFile.url,
          label: text(resume.downloadLabel, 'Download Resume (PDF)'),
          shortLabel: text(resume.shortDownloadLabel, 'Resume (PDF)'),
        }
      : null,

    hero: {
      greeting: text(home.greeting, 'Hello, I’m'),
      portrait: toImageAsset(home.portrait),
      now:
        nowCard?.show && (nowCard.title || nowCard.details)
          ? {
              label: text(nowCard.label, 'Now'),
              text: joinWithDots(nowCard.title, nowCard.details),
            }
          : null,
    },

    about: {
      label: navLabel('about'),
      bio: isLexicalRoot(home.bio) ? (home.bio as unknown as LexicalRoot) : null,
      timeZones: timeZones.every((stop) => stop.label) ? timeZones : [],
      heading: heading(about),
      avatar: toImageAsset(about.avatar),
      facts: (about.facts ?? [])
        .map((fact) => ({
          label: text(fact.label),
          value:
            fact.source === 'location'
              ? locationLine
              : fact.source === 'availability'
                ? availability
                : text(fact.value),
          hideOnMobile: Boolean(fact.hideOnMobile),
        }))
        .filter((fact) => fact.label && fact.value),
      summaryLead: text(about.summaryLead),
      summaryBody: text(about.summaryBody),
      industriesLabel: text(about.industriesLabel, 'Industries'),
      industries: list(about.industries),
      infoCards: (about.infoCards ?? []).map((card) => ({
        title: text(card.title),
        body: text(card.body),
        tags: list(card.tags),
      })),
      funFacts: {
        title: text(about.funFactsTitle),
        items: (about.funFacts ?? []).map((fact) => ({
          icon: iconOr(fact.icon, 'coding'),
          label: text(fact.label),
        })),
      },
    },

    experience: {
      heading: heading(experienceSection),
      entries: docs.experiences.map((entry) => ({
        id: String(entry.id),
        role: text(entry.role),
        company: text(entry.company),
        companyContext: text(entry.companyContext),
        meta: joinWithDots(
          entry.location,
          entry.workType ? WORK_TYPE_LABELS[entry.workType] : null,
        ),
        dateRange: formatDateRange(entry.startDate, entry.endDate, Boolean(entry.isCurrent)),
        isCurrent: Boolean(entry.isCurrent),
        highlights: (entry.highlights ?? []).map((item) => text(item.text)).filter(Boolean),
        // The slides are dark, so the logo for dark backgrounds comes first.
        logo: toImageAsset(entry.logoOnDark) ?? toImageAsset(entry.logo),
        logoIncludesName: Boolean(entry.logoIncludesName),
      })),
    },

    projects: {
      title: text(experienceSection.projectsTitle, 'Selected projects'),
      note: text(experienceSection.projectsNote),
      items: docs.projects.map((project) => ({
        id: String(project.id),
        title: text(project.title),
        kicker: text(project.kicker),
        description: text(project.description),
        stack: list(project.stack),
        // The projects sit on the cream band, so the main logo comes first.
        logo: toImageAsset(project.logo) ?? toImageAsset(project.logoOnDark),
        url: toSafeExternalUrl(project.url),
      })),
    },

    resume: {
      heading: heading(resume),
      marqueeSkills: list(resume.marqueeSkills),
      skillGroups: (resume.skillGroups ?? []).map((group) => ({
        title: text(group.title),
        skills: list(group.skills),
      })),
      banner: {
        title: text(resume.banner?.title, fullName),
        description: text(resume.banner?.description),
        shortDescription: text(resume.banner?.shortDescription, text(resume.banner?.description)),
      },
    },

    testimonials: {
      title: text(docs.testimonialsSection.title, 'In their words'),
      link: linkedinUrl
        ? { url: linkedinUrl, label: text(docs.testimonialsSection.linkLabel, 'View on LinkedIn') }
        : null,
      items: testimonials,
    },

    contact: {
      heading: heading(contactSection),
      methods: (contactSection.methods ?? []).flatMap((method) => {
        const details = methodValue[method.type]
        return details ? [{ kind: method.type, label: text(method.label), ...details }] : []
      }),
      form: {
        title: text(contactSection.form?.title, 'Send a message'),
        hint: text(contactSection.form?.hint),
        nameLabel: text(contactSection.form?.nameLabel, 'Name'),
        namePlaceholder: text(contactSection.form?.namePlaceholder),
        emailLabel: text(contactSection.form?.emailLabel, 'Email'),
        emailPlaceholder: text(contactSection.form?.emailPlaceholder),
        messageLabel: text(contactSection.form?.messageLabel, 'Message'),
        messagePlaceholder: text(contactSection.form?.messagePlaceholder),
        submitLabel: text(contactSection.form?.submitLabel, 'Send Message'),
        privacyNote: text(contactSection.form?.privacyNote),
        successTitle: text(contactSection.form?.successTitle, 'Message sent'),
        successBody: text(contactSection.form?.successBody),
        sendAnotherLabel: text(contactSection.form?.sendAnotherLabel, 'Send another message'),
      },
    },
  }
}
