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
  TestimonialsSection,
} from '../payload-types'
import { bioToLexical } from '../lib/bio'
import type { SeedMediaKey } from './media'

/**
 * The site's real content, used by `npm run seed` (to fill an empty database) and by the
 * development fallback (to preview the site before a database exists).
 *
 * Wording tags from the design handoff: the bio is owner-approved; résumé facts are
 * owner-provided; section titles, ledes, kickers and form text are draft copy for the owner to
 * review. All of it can be edited in the admin panel after seeding.
 */

type MediaValue = number | Media | null
type GlobalData<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'>
type DocData<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt' | '_order'>

export type SeedContent = {
  siteSettings: GlobalData<SiteSetting>
  home: GlobalData<Home>
  about: GlobalData<About>
  resume: GlobalData<Resume>
  experienceSection: GlobalData<ExperienceSection>
  contactSection: GlobalData<ContactSection>
  testimonialsSection: GlobalData<TestimonialsSection>
  experiences: DocData<Experience>[]
  projects: DocData<Project>[]
}

/** Approved homepage bio (design handoff §5). Apostrophes are kept as written. */
export const APPROVED_BIO = bioToLexical([
  [
    "I'm a ",
    { chip: 'senior frontend', icon: 'code' },
    ' engineer. I build fast ',
    { chip: 'web platforms', icon: 'monitor' },
    " with React & Next.js, and these days I'm focused on ",
    { chip: 'generative AI', icon: 'sparkles', variant: 'accent' },
    ', creating ',
    { chip: 'AI agents', icon: 'bot' },
    ' of all kinds.',
  ],
  [
    "Right now I'm building ",
    { chip: 'multi-agent workflows', icon: 'nodes' },
    ' every day, and I enjoy taking ',
    { chip: 'rough ideas', icon: 'pencil' },
    ' all the way to production.',
  ],
])

/**
 * The hero's chapter index (owner-approved copy). Migration 20261205_060303_home_chapter_index
 * filled the same proof lines into the databases that existed then.
 */
export const CHAPTER_INDEX = {
  aboutProof:
    '9+ years for US & European clients · insurance, healthcare, renewable energy, real estate',
  aboutLinkLabel: 'Read more',
  resumeProof: '6 skill groups · React, Next.js, TypeScript · AI engineering · CMS & delivery',
  resumeShortButtonLabel: 'Download PDF',
  experiencesProof:
    '20+ production apps · 10+ enterprise platforms · 90% faster new-site builds',
  experiencesButtonLabel: 'See the work',
  contactButtonLabel: 'Send a message',
} satisfies NonNullable<Home['chapterIndex']>

/** The skills in the moving strip (owner-approved, decision 5 of the v3 plan). */
export const MARQUEE_SKILLS = [
  'React',
  'Next.js',
  'TypeScript',
  'AI Agent Engineering & Orchestration',
  'MCP Integration',
  'Core Web Vitals',
  'Contentful',
  'PayloadCMS',
  'Node.js',
]

const published = 'published' as const

/** `media` turns a seed media key into whatever the target needs (an id, or a file object). */
export function buildSeedContent(media: (key: SeedMediaKey) => MediaValue): SeedContent {
  const highlights = (items: string[]) => items.map((text) => ({ text }))

  return {
    siteSettings: {
      displayName: 'Deo Co',
      fullName: 'Earl Johndeo Rafael Co',
      jobTitle: 'Senior Frontend Engineer',
      monogram: 'DC',
      navLabels: {
        home: 'Home',
        about: 'About Me',
        resume: 'Resume',
        experiences: 'Experiences',
        contact: 'Contact',
        projects: 'Projects',
        testimonials: 'Testimonials',
      },
      seo: {
        title: 'Deo Co · Senior Frontend Engineer',
        description:
          'Senior Frontend Engineer building fast web platforms with React & Next.js, now focused on generative AI and AI agents.',
      },
      _status: published,
    },

    home: {
      greeting: 'Hello, I’m',
      bio: APPROVED_BIO,
      chapterIndex: CHAPTER_INDEX,
      primaryButton: { label: 'View Experience', target: 'experiences' },
      secondaryButton: { label: 'Contact Me', target: 'contact' },
      portrait: media('portrait') as number | Media,
      nowCard: {
        show: true,
        label: 'Now',
        title: 'Senior Frontend Engineer · Gravstein Norge',
        details: '',
      },
      stats: [
        {
          value: '9+',
          label: 'Years building web platforms',
          shortLabel: 'Years building web platforms',
        },
        {
          value: '20+',
          label: 'Production applications delivered',
          shortLabel: 'Production apps delivered',
        },
        {
          value: '10+',
          label: 'Enterprise platforms owned',
          shortLabel: 'Enterprise platforms owned',
        },
        {
          value: '90%',
          label: 'Faster new-site builds with a shared component library',
          shortLabel: 'Faster new-site builds (shared library)',
        },
      ],
      _status: published,
    },

    about: {
      title: 'Earl Johndeo Rafael Co',
      lede: 'Goes by Deo. Senior Frontend Engineer building customer-acquisition and revenue-generating web platforms.',
      avatar: media('avatar'),
      subtitle: 'Goes by Deo · Senior Frontend Engineer',
      shortSubtitle: 'Goes by Deo',
      facts: [
        { label: 'Location', source: 'location', hideOnMobile: false },
        { label: 'Availability', source: 'availability', hideOnMobile: false },
        { label: 'Experience', source: 'custom', value: '9+ years', hideOnMobile: false },
        {
          label: 'Focus',
          source: 'custom',
          value: 'SSR/ISR · Core Web Vitals · Component systems',
          hideOnMobile: true,
        },
      ],
      summaryLead:
        'Frontend engineer with 9+ years building customer-acquisition and revenue-generating web platforms for US and European clients across insurance, healthcare, renewable energy and real estate.',
      summaryBody:
        'Specialist in React, Next.js, TypeScript and Contentful-driven architecture, with a focus on SSR/ISR, Core Web Vitals and reusable component systems shared across multiple brands. 4+ years as a core frontend engineer on the SelectQuote (NYSE: SLQT) digital platform, with 20+ production applications delivered. Comfortable owning delivery end to end, from architecture decisions to PR review.',
      industriesLabel: 'Industries',
      industries: ['Insurance', 'Healthcare', 'Renewable energy', 'Real estate'],
      infoCards: [
        {
          icon: 'briefcase',
          title: 'Leadership',
          body: 'Previously led a software development team while staying hands-on in implementation and delivery; maintained code quality through PR reviews and cross-functional collaboration.',
          tags: [],
        },
        {
          icon: 'graduation-cap',
          title: 'Education',
          body: 'BS Information Technology\nLaguna State Polytechnic University, Philippines · 2011',
          tags: ['Best Thesis Awardee (Capstone)', 'Silver Medalist, C++ Programming'],
        },
      ],
      funFactsEyebrow: 'Passions & fun facts',
      funFactsTitle: 'When I’m not shipping code',
      funFacts: [
        { icon: 'coding', label: 'Coding' },
        { icon: 'riding', label: 'Riding' },
        { icon: 'coffee', label: 'Coffee lover' },
        { icon: 'badminton', label: 'Badminton' },
        { icon: 'taekwondo', label: 'Taekwondo' },
        { icon: 'gaming', label: 'Gaming' },
      ],
      _status: published,
    },

    resume: {
      title: 'Skills & toolkit',
      lede: 'The stack I use to ship fast, accessible, CMS-driven web platforms, grouped by discipline.',
      mobileLede: 'Grouped by discipline.',
      // Owner-approved. Migration 20261210_193335_v3_homepage_fields fills the same list into the
      // databases that existed then.
      marqueeSkills: MARQUEE_SKILLS,
      skillGroups: [
        {
          title: 'Frontend',
          openOnMobile: true,
          skills: [
            'React',
            'Next.js',
            'TypeScript',
            'JavaScript (ES6+)',
            'HTML5',
            'CSS3',
            'SCSS/Sass',
            'Tailwind CSS',
            'Bootstrap',
            'Fabric.js (Canvas)',
          ],
        },
        {
          title: 'Architecture & Performance',
          openOnMobile: false,
          skills: [
            'SSR',
            'ISR',
            'Contentful webhooks',
            'Core Web Vitals',
            'Lighthouse',
            'Hydration debugging',
            'Reusable component libraries',
            'Responsive design',
          ],
        },
        {
          title: 'Backend & APIs',
          openOnMobile: false,
          skills: ['Node.js', 'REST APIs', 'PHP', 'Laravel', 'Livewire'],
        },
        { title: 'State & Testing', openOnMobile: false, skills: ['Redux', 'Jest'] },
        {
          title: 'AI Engineering',
          openOnMobile: false,
          skills: [
            'OpenAI API',
            'Anthropic Claude API',
            'Model Context Protocol (MCP)',
            'Ollama (local LLMs)',
          ],
        },
        {
          title: 'CMS, Tooling & Delivery',
          openOnMobile: false,
          skills: [
            'Contentful',
            'WordPress',
            'Git',
            'CI/CD pipelines',
            'Code review',
            'Figma',
            'Adobe XD',
          ],
        },
      ],
      resumeFile: media('resume'),
      downloadLabel: 'Download Resume (PDF)',
      shortDownloadLabel: 'Resume (PDF)',
      banner: {
        eyebrow: 'Full resume',
        title: 'Earl Johndeo Rafael Co',
        description: 'Senior Frontend Engineer · 9+ years · Central Luzon, Philippines (UTC+8)',
        shortDescription: 'Senior Frontend Engineer · 9+ years',
      },
      _status: published,
    },

    experienceSection: {
      title: 'Experience',
      lede: '9+ years shipping production web platforms for US and European clients.',
      projectsTitle: 'Selected projects',
      projectsNote: 'Client work at Ignite Visibility',
      _status: published,
    },

    contactSection: {
      title: 'Let’s work together',
      lede: 'Email is the fastest way to reach me. I’m based in Central Luzon, Philippines (UTC+8) and available for US business hours.',
      email: 'earljdeo@gmail.com',
      linkedinUrl: 'https://www.linkedin.com/in/deoco',
      location: 'Central Luzon, Philippines',
      timezone: 'UTC+8',
      clockTimeZone: 'Asia/Manila',
      availability: 'Working with teams worldwide, across time zones',
      clientTimeZones: {
        first: { label: 'US clients', timeZone: 'America/New_York', zoneName: 'Eastern Time' },
        second: {
          label: 'European clients',
          timeZone: 'Europe/Oslo',
          zoneName: 'Central European Time',
        },
      },
      methods: [
        { type: 'email', label: 'Email' },
        { type: 'linkedin', label: 'LinkedIn' },
        { type: 'location', label: 'Location' },
        { type: 'availability', label: 'Availability' },
      ],
      form: {
        title: 'Send a message',
        hint: 'All fields are required.',
        nameLabel: 'Name',
        namePlaceholder: 'Your name',
        emailLabel: 'Email',
        emailPlaceholder: 'name@company.com',
        messageLabel: 'Message',
        messagePlaceholder: 'Tell me about the role or project…',
        submitLabel: 'Send Message',
        privacyNote: '',
        successTitle: 'Message sent',
        successBody: 'Thanks for reaching out. I’ll reply to the email address you provided.',
        sendAnotherLabel: 'Send another message',
      },
      _status: published,
    },

    // Only the heading: the testimonials themselves are entered in the admin, never seeded.
    testimonialsSection: {
      title: 'In their words',
      linkLabel: 'View on LinkedIn',
      _status: published,
    },

    experiences: [
      {
        role: 'Senior Frontend Engineer',
        company: 'Gravstein Norge',
        companyContext: 'Sweden – Norway',
        location: 'Remote',
        workType: 'part-time',
        startDate: '2026-07-01T12:00:00.000Z',
        isCurrent: true,
        highlights: highlights([
          'Led the rewrite of the Lettering Design Generator (gravestone engraving designer), replacing a hand-rolled jQuery/CSS positioning system with a Fabric.js canvas editor.',
          'Eliminated recurring PDF/PNG export misalignment by driving the editor and server-side export from one canvas-based design state.',
          'Built a shared PHP design-state service as the single source of truth for editor and export renderer.',
          'Reached full feature parity with the legacy editor while keeping the rewrite isolated from production.',
        ]),
        _status: published,
      },
      {
        role: 'Frontend Engineer II',
        company: 'Ignite Visibility (formerly Outliant)',
        companyContext: 'US digital agency serving enterprise clients',
        location: 'Remote',
        startDate: '2021-04-01T12:00:00.000Z',
        endDate: '2026-07-01T12:00:00.000Z',
        isCurrent: false,
        highlights: highlights([
          "Led the proof of concept for SelectQuote's digital platform; the React/Next.js + Contentful architecture was later rolled out across 10 insurance properties.",
          'Owned frontend delivery for 10+ enterprise Contentful-driven platforms in insurance, healthcare, B2B and energy.',
          'Designed and maintained a shared component library used across 10+ applications, reducing new-site build time by 90%.',
          'Migrated Contentful-backed pages to ISR with webhook revalidation, ending full rebuilds.',
          'Improved Core Web Vitals on SelectQuote templates serving 20,000+ monthly sessions.',
          'Resolved production React hydration mismatches on high-traffic templates.',
          'Primary frontend reviewer (20+ PRs per week); set component API and SCSS conventions.',
        ]),
        _status: published,
      },
      {
        role: 'Frontend Web Developer',
        company: 'ThirtyOne Digital Media Solutions',
        startDate: '2017-04-01T12:00:00.000Z',
        endDate: '2021-02-01T12:00:00.000Z',
        isCurrent: false,
        highlights: highlights([
          'Delivered 8 client web products from design handoff to launch across telemedicine, franchising, luxury real estate and DTC e-commerce.',
          'Built the frontend for Kitika, a telemedicine platform: public website plus doctor, nurse and patient portals.',
          'Shipped WordPress marketing and property sites for Rockwell Land (Nara Residences, 8Benitez) and Tulco; delivered Easy Franchise and Industria; maintained the Sleepasil and Cardiclear DTC storefronts.',
        ]),
        _status: published,
      },
    ],

    projects: [
      {
        title: 'SelectQuote Digital Platform',
        kicker: 'Insurance · 10 properties',
        description:
          'Built and maintained 10 insurance and customer-acquisition properties, including SelectQuote Life, Term Life, Medicare SelectQuote, Medicare Helpline, Home & Auto Insurance, SelectRx and more.',
        stack: ['React', 'Next.js', 'TypeScript', 'Contentful'],
        logo: media('selectquoteLogo'),
        logoOnDark: media('selectquoteLogoOnDark'),
        _status: published,
      },
      {
        title: 'Crusoe Energy & Crusoe Cloud',
        kicker: 'Energy & cloud',
        description: 'Customer-facing web experiences for energy and cloud platforms.',
        stack: ['React', 'JavaScript', 'Bootstrap', 'SCSS'],
        logo: media('crusoeLogo'),
        logoOnDark: media('crusoeLogoOnDark'),
        _status: published,
      },
      {
        title: 'SmartSetter CMS',
        kicker: 'CMS application',
        description:
          'CMS-driven application focused on reusable interfaces and maintainable state management.',
        stack: ['React', 'Redux', 'JavaScript', 'SCSS', 'Bootstrap'],
        logo: media('smartsetterLogo'),
        _status: published,
      },
      {
        title: 'Freedom Solar Expense Calculator',
        kicker: 'Renewable energy',
        description:
          'Responsive, interactive calculator forms for a renewable-energy customer experience.',
        stack: ['React', 'JavaScript', 'Bootstrap', 'SCSS'],
        logo: media('freedomPowerLogo'),
        _status: published,
      },
    ],
  }
}
