import { act, createElement as h, type ReactElement } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { About } from '@/components/about/about'
import { AboutStatement } from '@/components/about/about-statement'
import { TimeZoneLine } from '@/components/about/time-zone-line'
import { Contact } from '@/components/contact/contact'
import { Experience } from '@/components/experience/experience'
import { Hero } from '@/components/hero/hero'
import { Projects } from '@/components/projects/projects'
import { Resume } from '@/components/resume/resume'
import { SkillsMarquee } from '@/components/resume/skills-marquee'
import { MobileMenu } from '@/components/site-header/mobile-menu'
import { scrollToTarget } from '@/components/site-header/scroll-to-target'
import { SiteHeader } from '@/components/site-header/site-header'
import { useActiveSection } from '@/components/site-header/use-active-section'
import { useAnchorJumps } from '@/components/site-header/use-anchor-jumps'
import { useHeaderBand } from '@/components/site-header/use-header-band'
import { Testimonials } from '@/components/testimonials/testimonials'
import { FigureText } from '@/components/ui/figure-text'
import { LiveClock } from '@/components/ui/live-clock'
import { SectionHeading, SectionLede } from '@/components/ui/section-heading'
import { bioToLexical } from '@/lib/bio'
import { toSiteContent } from '@/lib/content-mapper'
import type { SiteContent, TestimonialData } from '@/lib/content-types'
import { buildFallbackDocs } from '@/lib/dev-fallback'

/** Renders a component to static HTML (as the server does) and returns it as a DOM fragment. */
function render(element: ReactElement): HTMLElement {
  const container = document.createElement('div')
  container.innerHTML = renderToStaticMarkup(element)
  return container
}

/** The text a screen reader gets: everything except aria-hidden parts. */
function spokenText(element: Element): string {
  const collect = (parent: Node): string =>
    [...parent.childNodes]
      .map((node) => {
        if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
        if (node instanceof Element && node.getAttribute('aria-hidden') !== 'true') {
          return collect(node)
        }
        return ''
      })
      .join('')
  return collect(element).replace(/\s+/g, ' ').trim()
}

/** The text sighted visitors see: visually hidden helper text removed. */
function visibleText(element: Element): string {
  const copy = element.cloneNode(true) as Element
  copy.querySelectorAll('.visually-hidden').forEach((node) => node.remove())
  return copy.textContent?.replace(/\s+/g, ' ').trim() ?? ''
}

function siteContent(): SiteContent {
  vi.stubEnv('SEED_ASSETS_DIR', '')
  const docs = buildFallbackDocs()
  docs.contactSection = { ...docs.contactSection, email: 'hello@example.com' }
  return toSiteContent(docs)
}

const RESUME = {
  url: '/media/resume.pdf',
  label: 'Download Resume (PDF)',
  shortLabel: 'Resume (PDF)',
}

// Invented people only: real testimonials are entered by the owner in the admin, never here.
const TESTIMONIALS: TestimonialData[] = [
  {
    id: '1',
    quote: 'An invented quote, used only by the tests.',
    name: 'Alex Example',
    role: 'Example Role',
    company: 'Example Co',
    url: 'https://example.com/recommendation',
  },
  {
    id: '2',
    quote: 'A second invented quote.',
    name: 'Sam Example',
    role: '',
    company: '',
    url: null,
  },
]

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Hero', () => {
  const hero = () => {
    const { hero, site } = siteContent()
    return render(h(Hero, { hero, site }))
  }

  it('reads "Hello, I’m Deo Co." while the giant letters are decorative', () => {
    const title = hero().querySelector('h1')!
    expect(spokenText(title)).toBe('Hello, I’m Deo Co.')
    // Search engines read the text itself, aria-hidden or not: the giant letters add nothing.
    expect(title.textContent).toBe('Hello, I’m Deo Co.')
    const letters = title.querySelector('.hero-words')!
    expect(letters.getAttribute('aria-hidden')).toBe('true')
    const spans = [...letters.querySelectorAll('.hero-word > span')]
    // CSS draws each letter from data-letter (see _hero.scss).
    expect(spans.map((span) => span.getAttribute('data-letter')).join('')).toBe('DeoCo')
    // Numbered in reading order, so they rise one by one.
    expect(spans.map((span) => span.getAttribute('style'))).toEqual([
      '--i:0',
      '--i:1',
      '--i:2',
      '--i:3',
      '--i:4',
    ])
  })

  it('shows the job title, the "Now" line, the place, the clock and the availability as written', () => {
    const container = hero()
    expect(container.querySelector('.hero-role')?.textContent).toBe('Senior Frontend Engineer')
    expect(container.querySelector('.hero-now')?.textContent).toBe(
      'Now: Senior Frontend Engineer\u00a0· Gravstein Norge',
    )
    expect(container.querySelector('.hero-location')?.textContent).toBe(
      'Central Luzon, Philippines',
    )
    expect(container.querySelector('.hero-clock-zone')?.textContent).toBe('UTC+8')
    expect(container.querySelector('.hero-availability')?.textContent).toBe(
      'Working with teams worldwide, across time zones',
    )
    expect(container.textContent).not.toContain('Available for')
  })

  it('renders no clock on the server, only a hidden placeholder that holds its space', () => {
    const clock = hero().querySelector('.hero-clock time')!
    expect(clock.className).toBe('live-clock is-pending hero-clock-time')
    expect(clock.textContent).toBe('00:00')
  })
})

describe('LiveClock', () => {
  it('hydrates the server placeholder without a mismatch, then shows the time', async () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const host = document.createElement('div')
    host.innerHTML = renderToString(h(LiveClock, { timeZone: 'Asia/Manila' }))
    document.body.append(host)
    const onRecoverableError = vi.fn()
    const root = await act(async () =>
      hydrateRoot(host, h(LiveClock, { timeZone: 'Asia/Manila' }), { onRecoverableError }),
    )
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(host.querySelector('time')?.textContent).toMatch(/^\d{2}:\d{2}$/)
    expect(host.querySelector('time')?.className).toBe('live-clock')
    await act(async () => root.unmount())
    host.remove()
  })

  it('stays hidden, without crashing, when the browser does not know the zone', async () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const host = document.createElement('div')
    const root = createRoot(host)
    await act(async () => root.render(h(LiveClock, { timeZone: 'Mars/Base' })))
    expect(host.querySelector('time')?.className).toBe('live-clock is-pending')
    await act(async () => root.unmount())
  })

  let root: Root
  let host: HTMLElement

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-11T12:00:00Z'))
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    host.remove()
    vi.useRealTimers()
  })

  it('shows the time in the zone, 24-hour, and moves on every 30 seconds', async () => {
    await act(async () => root.render(h(LiveClock, { timeZone: 'Asia/Manila' })))
    const time = host.querySelector('time')!
    expect(time.textContent).toBe('20:00')
    expect(time.className).toBe('live-clock')
    // Not a live region: screen readers are never interrupted by it.
    expect(time.closest('[aria-live]')).toBeNull()

    await act(async () => {
      vi.setSystemTime(new Date('2026-12-11T12:01:00Z'))
      vi.advanceTimersByTime(30_000)
    })
    expect(time.textContent).toBe('20:01')
  })
})

describe('SectionHeading', () => {
  it('reads as one heading while each word rises on its own', () => {
    const heading = render(
      h(SectionHeading, {
        id: 'resume-title',
        text: 'Skills & toolkit',
        className: 'resume-title',
      }),
    ).querySelector('h2')!
    expect(heading.id).toBe('resume-title')
    expect(heading.className).toBe('section-heading resume-title')
    expect(heading.getAttribute('tabindex')).toBe('-1')
    expect(spokenText(heading)).toBe('Skills & toolkit')
    expect(heading.querySelectorAll('.section-heading-word')).toHaveLength(3)
  })

  it('shows the phone intro on phones only, and figures emphasized only when asked', () => {
    const container = render(
      h(SectionLede, {
        heading: { lede: '9+ years shipping.', mobileLede: 'Since 2017.' },
        className: 'experience-lede',
        emphasizeFigures: true,
      }),
    )
    const [main, phone] = container.querySelectorAll('p')
    expect(main.className).toBe('experience-lede d-none d-lg-block')
    expect(main.querySelector('.figure-text-value')?.textContent).toBe('9+ years')
    expect(phone.className).toBe('experience-lede d-lg-none')

    const single = render(
      h(SectionLede, { heading: { lede: 'Grouped.', mobileLede: null }, className: 'resume-lede' }),
    )
    expect(single.querySelectorAll('p')).toHaveLength(1)
    expect(single.querySelector('p')?.className).toBe('resume-lede')
  })
})

describe('About me', () => {
  it('renders the bio as text with outlined chips, "generative AI" in sun, and no icons', () => {
    const value = bioToLexical([
      [
        'I build ',
        { chip: 'web platforms', icon: 'monitor' },
        ' with <b>React</b>, focused on ',
        { chip: 'generative AI', icon: 'sparkles', variant: 'accent' },
        ', creating agents.',
      ],
    ])
    const container = render(h(AboutStatement, { value }))
    const statement = container.querySelector('p.about-statement')!
    expect(statement.textContent).toBe(
      'I build web platforms with <b>React</b>, focused on generative AI, creating agents.',
    )
    expect(statement.querySelector('b, svg')).toBeNull()
    expect(
      [...statement.querySelectorAll('.about-chip')].map((chip) => [
        chip.className,
        chip.textContent,
      ]),
    ).toEqual([
      ['about-chip', 'web platforms'],
      ['about-chip about-chip--accent', 'generative AI'],
    ])
    // The comma stays on the chip's line.
    expect(statement.querySelector('.about-chip-group')?.textContent).toBe('generative AI,')
  })

  it('lists the time-zone stops in order, the home stop with the sun mark', () => {
    const { about } = siteContent()
    const line = render(h(TimeZoneLine, { stops: about.timeZones }))
    const stops = [...line.querySelectorAll('.time-zone-line-stop')]
    expect(stops.map((stop) => stop.querySelector('.time-zone-line-name')?.textContent)).toEqual([
      'US clients',
      'European clients',
      'Central Luzon, Philippines',
    ])
    expect(stops[2].className).toContain('time-zone-line-stop--home')
    expect(line.querySelectorAll('.time-zone-line-home')).toHaveLength(2)
    expect(line.querySelectorAll('svg[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2)
    expect(line.querySelector('ul')?.getAttribute('aria-label')).toBe('Time zones')
  })

  it('hides a stop’s clock when its zone was refused, and the line without three stops', () => {
    const { about } = siteContent()
    const stops = about.timeZones.map((stop, index) =>
      index === 0 ? { ...stop, timeZone: null } : stop,
    )
    const line = render(h(TimeZoneLine, { stops }))
    expect(line.querySelectorAll('.time-zone-line-stop')[0].querySelector('time')).toBeNull()
    expect(render(h(TimeZoneLine, { stops: [] })).innerHTML).toBe('')
  })

  it('names the section with its small label, and lists the awards without icons', () => {
    const { about } = siteContent()
    const container = render(h(About, { about }))
    const section = container.querySelector('section#about')!
    expect(section.getAttribute('aria-labelledby')).toBe('about-title')
    expect(section.className).toContain('page-section--light')
    expect(container.querySelector('#about-title')?.textContent).toBe('About Me')
    expect(container.querySelector('.about-awards svg')).toBeNull()
    expect(container.querySelectorAll('.about-awards li').length).toBeGreaterThan(0)
  })
})

describe('Experiences', () => {
  it('gives each job a slide named by its role, with three highlights and the rest behind "N more"', () => {
    const { experience } = siteContent()
    const container = render(h(Experience, { experience }))
    const slides = [...container.querySelectorAll('article.experience-slide')]
    expect(slides).toHaveLength(3)

    const [first, second] = slides
    const titleId = first.getAttribute('aria-labelledby')!
    expect(first.querySelector(`h3#${titleId}`)).not.toBeNull()
    expect(
      first.querySelectorAll('.experience-highlights:not(.experience-highlights--more) li'),
    ).toHaveLength(3)
    expect(first.querySelector('summary')?.textContent).toBe('1 moreShow less')
    expect(second.querySelector('summary .experience-more-open')?.textContent).toBe('4 more')
    expect(slides[2].querySelector('details')).toBeNull()
    // The titles rise once, by time (a scroll timeline stops while a slide is pinned).
    expect(first.querySelector('h3')?.className).toContain('section-heading--once')
  })

  it('leaves out the logo slot when a job has no logo, so the highlights move up', () => {
    const { experience } = siteContent()
    const logo = { url: '/api/media/file/logo.svg', alt: 'Example logo', width: 100, height: 56 }
    experience.entries = [
      { ...experience.entries[0], logo },
      { ...experience.entries[1], logo: null },
    ]
    const [withLogo, withoutLogo] = render(h(Experience, { experience })).querySelectorAll(
      'article.experience-slide',
    )
    expect(withLogo.querySelector('.experience-slide-logo img')).not.toBeNull()
    expect(withLogo.querySelector('.experience-slide-middle--no-logo')).toBeNull()
    expect(withoutLogo.querySelector('.experience-slide-logo')).toBeNull()
    expect(withoutLogo.querySelector('.experience-slide-middle--no-logo')).not.toBeNull()
  })

  it('shows the logo without alt text (the company is named above it), larger with its name', () => {
    const { experience } = siteContent()
    const logo = { url: '/api/media/file/logo.svg', alt: 'Example logo', width: 100, height: 56 }
    experience.entries = [
      { ...experience.entries[0], logo },
      { ...experience.entries[1], logo, logoIncludesName: true },
    ]
    const images = render(h(Experience, { experience })).querySelectorAll('img')
    expect([...images].map((image) => image.getAttribute('alt'))).toEqual(['', ''])
    expect(images[1].className).toContain('experience-slide-logo-image--with-name')
  })
})

describe('Projects', () => {
  it('lists the projects as ruled rows, with the stack read as a list', () => {
    const { projects } = siteContent()
    const container = render(h(Projects, { projects }))
    const rows = container.querySelectorAll('li.projects-row')
    expect(rows).toHaveLength(4)
    expect(spokenText(rows[0].querySelector('.projects-row-stack')!)).toMatch(
      /^Tech stack: React, Next\.js, TypeScript/,
    )
    expect(visibleText(rows[0].querySelector('.projects-row-stack')!)).toMatch(
      /^React \/ Next\.js \/ TypeScript/,
    )
  })

  it('opens a project link in a new tab and says so', () => {
    const { projects } = siteContent()
    projects.items = [{ ...projects.items[0], url: 'https://example.com/' }]
    const link = render(h(Projects, { projects })).querySelector('a.projects-row-link')!
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(spokenText(link)).toMatch(/\(opens in a new tab\)$/)
  })

  it('is left out while there are no projects', () => {
    const { projects } = siteContent()
    expect(render(h(Projects, { projects: { ...projects, items: [] } })).innerHTML).toBe('')
  })
})

describe('Skills', () => {
  it('shows the static groups with their counts, and the résumé band only with a PDF', () => {
    const { resume } = siteContent()
    const withPdf = render(h(Resume, { resume, download: RESUME }))
    expect(withPdf.querySelector('section#resume')?.getAttribute('aria-labelledby')).toBe(
      'resume-title',
    )
    expect(withPdf.querySelectorAll('.resume-group')).toHaveLength(resume.skillGroups.length)
    expect(withPdf.querySelector('.resume-group-count')?.textContent).toBe(
      `${resume.skillGroups[0].skills.length} skills`,
    )
    expect(withPdf.querySelector('button[aria-expanded]')).toBeNull()
    const download = withPdf.querySelector('.resume-banner a')!
    expect(download.hasAttribute('download')).toBe(true)
    expect(download.className).toContain('btn-sun')

    expect(render(h(Resume, { resume, download: null })).querySelector('.resume-banner')).toBeNull()
  })

  it('leaves out the moving strip when it has no skills', () => {
    expect(render(h(SkillsMarquee, { skills: [] })).innerHTML).toBe('')
  })

  describe('the moving strip', () => {
    let root: Root
    let host: HTMLElement

    beforeEach(async () => {
      ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
      host = document.createElement('div')
      document.body.append(host)
      root = createRoot(host)
      await act(async () => root.render(h(SkillsMarquee, { skills: ['React', 'Next.js'] })))
    })

    afterEach(async () => {
      await act(async () => root.unmount())
      host.remove()
    })

    it('reads the skills once: the loop’s second copy is hidden from screen readers', () => {
      const [list, copy] = host.querySelectorAll('ul')
      expect(list.getAttribute('aria-label')).toBe('Featured skills')
      expect(list.textContent).toBe('ReactNext.js')
      expect(copy.getAttribute('aria-hidden')).toBe('true')
    })

    it('can be paused and played again with its button', async () => {
      const button = host.querySelector('button')!
      expect(spokenText(button)).toBe('Pause the moving skills')
      expect(visibleText(button)).toBe('Pause')

      await act(async () => button.click())
      expect(host.firstElementChild?.className).toBe('skills-marquee is-paused')
      expect(visibleText(button)).toBe('Play')

      await act(async () => button.click())
      expect(host.firstElementChild?.className).toBe('skills-marquee')
    })
  })
})

describe('Testimonials', () => {
  it('shows each quote with its source, and a LinkedIn pill that opens a new tab', () => {
    const { testimonials } = siteContent()
    const container = render(
      h(Testimonials, { testimonials: { ...testimonials, items: TESTIMONIALS } }),
    )
    const quotes = container.querySelectorAll('figure.testimonials-item')
    expect(quotes).toHaveLength(2)
    expect(quotes[0].querySelector('blockquote')?.getAttribute('cite')).toBe(
      'https://example.com/recommendation',
    )
    // The quotation marks come from CSS, so pasted text is never doubled up.
    expect(quotes[0].querySelector('blockquote p')?.textContent).toBe(
      'An invented quote, used only by the tests.',
    )
    expect(visibleText(quotes[0].querySelector('figcaption')!)).toBe(
      'Alex Example · Example Role, Example Co',
    )
    // With a link to the recommendation, the name opens it in a new tab.
    const source = quotes[0].querySelector('figcaption a')!
    expect(source.getAttribute('href')).toBe('https://example.com/recommendation')
    expect(source.getAttribute('target')).toBe('_blank')
    expect(spokenText(source)).toBe('Alex Example (recommendation, opens in a new tab)')
    expect(quotes[1].querySelector('figcaption a')).toBeNull()
    expect(quotes[1].querySelector('figcaption')?.textContent).toBe('Sam Example')

    const link = container.querySelector('.testimonials-head a')!
    expect(link.getAttribute('href')).toBe('https://www.linkedin.com/in/deoco')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(spokenText(link)).toBe('View on LinkedIn (opens in a new tab)')
  })

  it('is left out while no testimonial is published', () => {
    const { testimonials } = siteContent()
    expect(render(h(Testimonials, { testimonials })).innerHTML).toBe('')
  })
})

describe('Contact', () => {
  it('shows the email and LinkedIn as pills, the place and availability as facts, then the form', () => {
    const { contact } = siteContent()
    const container = render(h(Contact, { contact }))
    const [email, linkedin] = container.querySelectorAll('.contact-links a')
    expect(email.getAttribute('href')).toBe('mailto:hello@example.com')
    expect(spokenText(email)).toBe('Email: hello@example.com')
    expect(linkedin.getAttribute('target')).toBe('_blank')
    expect(spokenText(linkedin)).toBe('LinkedIn: linkedin.com/in/deoco (opens in a new tab)')
    expect(
      [...container.querySelectorAll('.contact-fact-key')].map((key) => key.textContent),
    ).toEqual(['Location', 'Availability'])
    expect(container.querySelector('#contact-form form h3')?.getAttribute('tabindex')).toBe('-1')
    expect(container.querySelector('.contact-arrow')?.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('SiteHeader', () => {
  const header = () => {
    const content = siteContent()
    return render(
      h(SiteHeader, {
        nav: content.nav,
        monogram: 'DC',
        displayName: 'Deo Co',
        homeLabel: content.homeLabel,
        resume: RESUME,
      }),
    )
  }

  it('shows the "DC" pill and a pill per section, then the résumé and Contact', () => {
    const container = header()
    const brand = container.querySelector('a.brand')!
    expect(brand.getAttribute('href')).toBe('#home')
    expect(brand.getAttribute('aria-label')).toBe('Deo Co, Home')
    expect(
      [...container.querySelectorAll('.site-header-links .site-header-link')].map(
        (link) => link.textContent,
      ),
    ).toEqual(['About Me', 'Experiences', 'Projects', 'Resume'])
    const end = container.querySelectorAll('.site-header-end a')
    expect(end[0].hasAttribute('download')).toBe(true)
    expect(end[0].textContent).toBe('Resume (PDF)')
    expect(end[1].getAttribute('href')).toBe('#contact')
    expect(end[1].className).toContain('site-header-link--contact')
  })

  it('has a Menu pill that controls the phone menu', () => {
    const button = header().querySelector('.site-header-menu-button')!
    expect(button.textContent).toBe('Menu')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.getAttribute('aria-controls')).toBe('mobile-menu')
  })

  it('lists every section in the phone menu, then the résumé', () => {
    const content = siteContent()
    const container = render(
      h(MobileMenu, {
        id: 'mobile-menu',
        nav: content.nav,
        monogram: 'DC',
        displayName: 'Deo Co',
        homeLabel: 'Home',
        resume: RESUME,
        activeId: 'about',
        onClose: () => {},
      }),
    )
    const dialog = container.querySelector('[role="dialog"]')!
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    const links = [...dialog.querySelectorAll('.site-header-menu-link')]
    expect(links.map((link) => link.textContent)).toEqual([
      'About Me',
      'Experiences',
      'Projects',
      'Resume',
      'Contact',
    ])
    expect(links[0].getAttribute('aria-current')).toBe('true')
    expect(dialog.querySelector('button')?.getAttribute('aria-label')).toBe('Close menu')
    expect(dialog.querySelector('a[download]')?.textContent).toBe('Download Resume (PDF)')
  })

  describe('band colours', () => {
    let root: Root
    let report: (target: Element) => void
    let band = ''

    function Band() {
      band = useHeaderBand()
      return null
    }

    beforeEach(async () => {
      ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
      class FakeObserver {
        constructor(
          callback: (entries: Array<{ isIntersecting: boolean; target: Element }>) => void,
        ) {
          report = (target) => callback([{ isIntersecting: true, target }])
        }
        observe() {}
        disconnect() {}
      }
      vi.stubGlobal('IntersectionObserver', FakeObserver)
      document.body.innerHTML = `
        <main>
          <section id="home"></section>
          <section id="about" class="page-section page-section--light"></section>
          <section id="experiences" class="page-section page-section--dark"></section>
        </main>
        <footer class="site-footer"></footer>
        <div id="react-host"></div>`
      root = createRoot(document.getElementById('react-host')!)
      await act(async () => root.render(h(Band)))
    })

    afterEach(async () => {
      await act(async () => root.unmount())
      vi.unstubAllGlobals()
      document.body.innerHTML = ''
    })

    it('follows the band under the header: the hero, paper, then ink', async () => {
      expect(band).toBe('hero')
      await act(async () => report(document.getElementById('about')!))
      expect(band).toBe('light')
      await act(async () => report(document.getElementById('experiences')!))
      expect(band).toBe('dark')
      await act(async () => report(document.querySelector('.site-footer')!))
      expect(band).toBe('dark')
    })
  })
})

describe('FigureText', () => {
  it('wraps each figure in a span and never renders HTML from the text', () => {
    const container = render(h('p', null, h(FigureText, { text: '<b>9+</b> years & 90% <img>' })))
    expect(container.querySelector('b, img')).toBeNull()
    expect(container.querySelector('p')?.textContent).toBe('<b>9+</b> years & 90% <img>')
    expect(
      [...container.querySelectorAll('.figure-text-value')].map((node) => node.textContent),
    ).toEqual(['9+', '90%'])
  })

  it('keeps the surrounding weight on request', () => {
    const container = render(h(FigureText, { text: '9+ years', keepWeight: true }))
    expect(container.querySelector('span')?.className).toBe(
      'figure-text-value figure-text-value--keep-weight',
    )
  })
})

describe('anchor jumps', () => {
  let root: Root
  let host: HTMLElement
  const scrollIntoView = vi.fn()

  function AnchorJumps() {
    useAnchorJumps()
    return null
  }

  beforeEach(async () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    Element.prototype.scrollIntoView = scrollIntoView
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as typeof window.matchMedia
    scrollIntoView.mockClear()

    document.body.innerHTML = `
      <a id="to-about" href="#about">About</a>
      <a id="to-form" href="#contact-form">Send a message</a>
      <a id="to-main" href="#main">Skip</a>
      <a id="to-elsewhere" href="#somewhere">Elsewhere</a>
      <div aria-modal="true"><a id="in-menu" href="#about">About</a></div>
      <main id="main" tabindex="-1">
        <section id="about"><h2 tabindex="-1">About</h2></section>
        <div id="contact-form"><form><h3 tabindex="-1">Send a message</h3></form></div>
        <div id="sent"><div tabindex="-1" class="contact-success">Sent</div></div>
      </main>
      <div id="react-host"></div>`
    host = document.getElementById('react-host')!
    root = createRoot(host)
    await act(async () => root.render(h(AnchorJumps)))
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.innerHTML = ''
    history.replaceState(null, '', location.pathname)
  })

  const click = (id: string, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
    document.getElementById(id)!.dispatchEvent(event)
    return event
  }

  it('scrolls to the section and focuses its heading', () => {
    const event = click('to-about')
    expect(event.defaultPrevented).toBe(true)
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
    expect(document.activeElement?.textContent).toBe('About')
    expect(location.hash).toBe('#about')
  })

  it('lands "Send a message" on the contact form and focuses its title', () => {
    click('to-form')
    expect(document.activeElement?.tagName).toBe('H3')
    expect(location.hash).toBe('#contact-form')
  })

  it('does not animate the scroll when reduced motion is asked for', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as typeof window.matchMedia
    click('to-about')
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
  })

  it('leaves modified clicks, other targets, the skip link and the phone menu alone', () => {
    expect(click('to-about', { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(click('to-about', { metaKey: true }).defaultPrevented).toBe(false)
    expect(click('to-about', { button: 1 }).defaultPrevented).toBe(false)
    expect(click('to-main').defaultPrevented).toBe(false)
    expect(click('to-elsewhere').defaultPrevented).toBe(false)
    expect(click('in-menu').defaultPrevented).toBe(false)
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('focuses the sent message when the form has been replaced by it', () => {
    scrollToTarget('sent')
    expect(document.activeElement?.className).toBe('contact-success')
  })

  describe('once the scroll settles', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    const placeForm = (top: number) => {
      const form = document.getElementById('contact-form')!
      form.getBoundingClientRect = () => ({ top, bottom: top + 500 }) as DOMRect
    }

    it('writes the address again after the scroll-spy changed it on the way', () => {
      placeForm(120)
      click('to-form')
      history.replaceState(null, '', '#about') // the scroll-spy, passing About Me
      window.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(200)
      expect(location.hash).toBe('#contact-form')
    })

    it('leaves the address alone when the visitor has scrolled away', () => {
      placeForm(3000)
      click('to-form')
      history.replaceState(null, '', '#about')
      vi.advanceTimersByTime(200)
      expect(location.hash).toBe('#about')
    })
  })
})

describe('scroll-spy address', () => {
  let root: Root
  let report: (target: Element) => void

  function Spy() {
    useActiveSection(['home', 'about', 'contact'])
    return null
  }

  beforeEach(async () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    // The observer reports whichever section the test says crossed the middle band.
    class FakeObserver {
      constructor(
        callback: (entries: Array<{ isIntersecting: boolean; target: Element }>) => void,
      ) {
        report = (target) => callback([{ isIntersecting: true, target }])
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    document.body.innerHTML = `
      <section id="home"></section>
      <section id="about"></section>
      <section id="contact"><div id="contact-form"></div></section>
      <div id="react-host"></div>`
    root = createRoot(document.getElementById('react-host')!)
    await act(async () => root.render(h(Spy)))
    // A tall page, so the scroll below is not at the bottom (which activates the last section).
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      value: 5000,
      configurable: true,
    })
    window.dispatchEvent(new Event('scroll'))
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
    Reflect.deleteProperty(document.documentElement, 'scrollHeight')
    history.replaceState(null, '', location.pathname)
    document.body.innerHTML = ''
  })

  const activate = (id: string) => act(async () => report(document.getElementById(id)!))

  it('follows the active section', async () => {
    await activate('about')
    expect(location.hash).toBe('#about')
  })

  it('keeps #contact-form when its section becomes active', async () => {
    history.replaceState(null, '', '#contact-form')
    await activate('contact')
    expect(location.hash).toBe('#contact-form')
  })

  it('replaces #contact-form once another section is active', async () => {
    history.replaceState(null, '', '#contact-form')
    await activate('about')
    expect(location.hash).toBe('#about')
  })
})
