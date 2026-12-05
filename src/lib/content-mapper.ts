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
} from '../payload-types'
import { CONTACT_FORM_ID } from './anchors'
import type { LexicalRoot } from './bio'
import {
  CONTACT_DETAIL_LIMITS,
  toSafeDetailText,
  toSafeEmail,
  toSafeLinkedinUrl,
} from './contact-details'
import type {
  ChapterId,
  ChapterRow,
  ContactMethod,
  ContactMethodKind,
  CtaLink,
  ImageAsset,
  NavItem,
  SectionHeading,
  SectionId,
  SiteContent,
} from './content-types'
import {
  formatDateRange,
  formatIndex,
  joinWithDots,
  toDisplayUrl,
  toSafeExternalUrl,
} from './format'
import { isContentIconName, type ContentIconName } from './icons'

/** Raw documents as Payload returns them (depth 1, so uploads are populated). */
export type ContentDocs = {
  siteSettings: Partial<SiteSetting>
  home: Partial<Home>
  about: Partial<About>
  resume: Partial<Resume>
  experienceSection: Partial<ExperienceSection>
  contactSection: Partial<ContactSection>
  experiences: Experience[]
  projects: Project[]
}

const SECTION_ORDER: SectionId[] = ['home', 'about', 'resume', 'experiences', 'contact']
const CHAPTER_IDS: ChapterId[] = ['about', 'resume', 'experiences', 'contact']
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

function toCta(
  button: Home['primaryButton'] | undefined,
  fallback: { label: string; target: SectionId },
): CtaLink {
  const target = SECTION_ORDER.includes(button?.target as SectionId)
    ? (button?.target as SectionId)
    : fallback.target
  return { label: text(button?.label, fallback.label), href: `#${target}` }
}

function isLexicalRoot(value: unknown): value is LexicalRoot {
  const root = (value as { root?: { children?: unknown } } | null)?.root
  return Boolean(root && Array.isArray(root.children))
}

export function toSiteContent(docs: ContentDocs): SiteContent {
  const { siteSettings: s, home, about, resume, experienceSection, contactSection } = docs

  const displayName = text(s.displayName, 'Deo Co')
  const fullName = text(s.fullName, displayName)
  const jobTitle = text(s.jobTitle)
  // Contact details come from Contact section → Contact details. They are checked again here, so
  // an invalid value hides its row.
  const location = toSafeDetailText(contactSection.location, CONTACT_DETAIL_LIMITS.location)
  const timezone = toSafeDetailText(contactSection.timezone, CONTACT_DETAIL_LIMITS.timezone)
  const locationLine = location && timezone ? `${location} (${timezone})` : location
  const availability = toSafeDetailText(
    contactSection.availability,
    CONTACT_DETAIL_LIMITS.availability,
  )
  const availableFor = availability ? `Available for ${availability}` : ''
  const linkedinUrl = toSafeLinkedinUrl(contactSection.linkedinUrl)
  const email = toSafeEmail(contactSection.email) ?? ''

  const navLabels = s.navLabels
  const navFallback: Record<SectionId, string> = {
    home: 'Home',
    about: 'About Me',
    resume: 'Resume',
    experiences: 'Experiences',
    contact: 'Contact',
  }
  const nav: NavItem[] = SECTION_ORDER.map((id, i) => ({
    id,
    label: text(navLabels?.[id], navFallback[id]),
    index: formatIndex(i + 1),
  }))
  const navLabel = (id: SectionId) => nav.find((item) => item.id === id)?.label ?? navFallback[id]

  const heading = (
    id: Exclude<SectionId, 'home'>,
    doc: { title?: string | null; lede?: string | null; mobileLede?: string | null },
  ): SectionHeading => ({
    index: formatIndex(SECTION_ORDER.indexOf(id)),
    name: navLabel(id),
    title: text(doc.title),
    lede: optionalText(doc.lede),
    mobileLede: optionalText(doc.mobileLede),
  })

  const resumeFile = toImageAsset(resume.resumeFile as number | Media | null | undefined)
  const nowCard = home.nowCard
  const chapterIndex = home.chapterIndex

  // The hero's chapter index. Contact's proof line is built from the contact details, so the
  // email and availability are edited in one place only.
  const proofs: Record<ChapterId, string | null> = {
    about: optionalText(chapterIndex?.aboutProof),
    resume: optionalText(chapterIndex?.resumeProof),
    experiences: optionalText(chapterIndex?.experiencesProof),
    contact: optionalText(joinWithDots(availableFor, email)),
  }
  const chapters: ChapterRow[] = CHAPTER_IDS.map((id) => ({
    id,
    number: formatIndex(SECTION_ORDER.indexOf(id)),
    name: navLabel(id),
    href: `#${id}`,
    proof: proofs[id],
  }))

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
      locationLine,
      timezone,
      availability,
      email,
      linkedin: linkedinUrl ? { url: linkedinUrl, label: toDisplayUrl(linkedinUrl) } : null,
      badge: {
        long: joinWithDots(locationLine, availableFor),
        short: joinWithDots(timezone, availableFor),
      },
      footer: {
        copyright: `© ${new Date().getFullYear()} ${joinWithDots(displayName, fullName)}`,
        tagline: joinWithDots(jobTitle, locationLine),
      },
      seo: {
        title: text(s.seo?.title, joinWithDots(displayName, jobTitle)),
        description: text(s.seo?.description),
      },
    },

    nav,

    resumeDownload: resumeFile
      ? {
          url: resumeFile.url,
          label: text(resume.downloadLabel, 'Download Resume (PDF)'),
          shortLabel: text(resume.shortDownloadLabel, 'Resume (PDF)'),
        }
      : null,

    doors: {
      resume: resumeFile
        ? {
            href: resumeFile.url,
            label: text(resume.downloadLabel, 'Download Resume (PDF)'),
            compactLabel: text(chapterIndex?.resumeShortButtonLabel, 'Download PDF'),
          }
        : null,
      work: {
        href: '#experiences',
        label: text(chapterIndex?.experiencesButtonLabel, 'See the work'),
      },
      message: {
        href: `#${CONTACT_FORM_ID}`,
        label: text(chapterIndex?.contactButtonLabel, 'Send a message'),
      },
    },

    hero: {
      greeting: text(home.greeting, 'Hello, I’m'),
      bio: isLexicalRoot(home.bio) ? (home.bio as unknown as LexicalRoot) : null,
      chapters,
      readMoreLabel: text(chapterIndex?.aboutLinkLabel, 'Read more'),
      primaryCta: toCta(home.primaryButton, { label: 'View Experience', target: 'experiences' }),
      secondaryCta: toCta(home.secondaryButton, { label: 'Contact Me', target: 'contact' }),
      portrait: toImageAsset(home.portrait),
      nowCard:
        nowCard?.show && (nowCard.title || nowCard.details)
          ? {
              label: text(nowCard.label, 'Now'),
              title: text(nowCard.title),
              details: text(nowCard.details),
            }
          : null,
      stats: (home.stats ?? []).slice(0, 4).map((stat) => ({
        value: text(stat.value),
        label: text(stat.label),
        shortLabel: text(stat.shortLabel, text(stat.label)),
      })),
    },

    about: {
      heading: heading('about', about),
      avatar: toImageAsset(about.avatar),
      name: fullName,
      subtitle: text(about.subtitle),
      shortSubtitle: text(about.shortSubtitle, text(about.subtitle)),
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
        icon: iconOr(card.icon, 'briefcase'),
        title: text(card.title),
        body: text(card.body),
        tags: list(card.tags),
      })),
      funFacts: {
        eyebrow: text(about.funFactsEyebrow),
        title: text(about.funFactsTitle),
        items: (about.funFacts ?? []).map((fact) => ({
          icon: iconOr(fact.icon, 'coding'),
          label: text(fact.label),
        })),
      },
    },

    resume: {
      heading: heading('resume', resume),
      skillGroups: (resume.skillGroups ?? []).map((group) => ({
        title: text(group.title),
        skills: list(group.skills),
        openOnMobile: Boolean(group.openOnMobile),
      })),
      banner: {
        eyebrow: text(resume.banner?.eyebrow, 'Full resume'),
        title: text(resume.banner?.title, fullName),
        description: text(resume.banner?.description),
        shortDescription: text(resume.banner?.shortDescription, text(resume.banner?.description)),
      },
    },

    experience: {
      heading: heading('experiences', experienceSection),
      entries: docs.experiences.map((entry) => ({
        id: String(entry.id),
        role: text(entry.role),
        companyLine: joinWithDots(entry.company, entry.companyContext),
        meta: joinWithDots(
          entry.location,
          entry.workType ? WORK_TYPE_LABELS[entry.workType] : null,
        ),
        dateRange: formatDateRange(entry.startDate, entry.endDate, Boolean(entry.isCurrent)),
        isCurrent: Boolean(entry.isCurrent),
        highlights: (entry.highlights ?? []).map((item) => text(item.text)).filter(Boolean),
      })),
      projectsTitle: text(experienceSection.projectsTitle, 'Selected projects'),
      projectsNote: text(experienceSection.projectsNote),
      projects: docs.projects.map((project) => ({
        id: String(project.id),
        title: text(project.title),
        kicker: text(project.kicker),
        description: text(project.description),
        stack: list(project.stack),
        logo: toImageAsset(project.logoOnDark) ?? toImageAsset(project.logo),
        url: toSafeExternalUrl(project.url),
      })),
    },

    contact: {
      heading: heading('contact', contactSection),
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
