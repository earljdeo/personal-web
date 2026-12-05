import { act, createElement as h, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ChapterIndex } from '@/components/hero/chapter-index'
import { Hero } from '@/components/hero/hero'
import { MobileMenu } from '@/components/site-header/mobile-menu'
import { scrollToTarget } from '@/components/site-header/scroll-to-target'
import { useActiveSection } from '@/components/site-header/use-active-section'
import { useAnchorJumps } from '@/components/site-header/use-anchor-jumps'
import { FigureText } from '@/components/ui/figure-text'
import { SectionHeading } from '@/components/ui/section-heading'
import { toSiteContent } from '@/lib/content-mapper'
import type { Doors, SiteContent } from '@/lib/content-types'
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

const DOORS: Doors = {
  resume: {
    href: '/media/resume.pdf',
    label: 'Download Resume (PDF)',
    compactLabel: 'Download PDF',
  },
  work: { href: '#experiences', label: 'See the work' },
  message: { href: '#contact-form', label: 'Send a message' },
}

function chapterIndex(doors: Doors = DOORS) {
  const content = siteContent()
  return render(
    h(ChapterIndex, {
      chapters: content.hero.chapters,
      readMoreLabel: content.hero.readMoreLabel,
      doors,
      delayFor: (index: number) => 1840 + 80 * index,
      enterClassName: 'hero-enter',
    }),
  )
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('ChapterIndex', () => {
  it('is an ordered list of the four chapters in a navigation landmark named "On this page"', () => {
    const nav = chapterIndex().querySelector('nav')
    expect(nav?.getAttribute('aria-label')).toBe('On this page')

    const rows = nav!.querySelectorAll('ol > li')
    expect(rows).toHaveLength(4)
    expect([...rows].map((row) => row.querySelector('.chapter-index-name')?.textContent)).toEqual([
      'About Me',
      'Resume',
      'Experiences',
      'Contact',
    ])
    expect(
      [...rows].map((row) => row.querySelector('.chapter-index-name')?.getAttribute('href')),
    ).toEqual(['#about', '#resume', '#experiences', '#contact'])
  })

  it('hides the row numbers from screen readers, because the list gives the order', () => {
    const numbers = chapterIndex().querySelectorAll('.chapter-index-number')
    expect([...numbers].map((number) => number.textContent)).toEqual(['01', '02', '03', '04'])
    numbers.forEach((number) => expect(number.getAttribute('aria-hidden')).toBe('true'))
  })

  it('staggers the rows in the intro animation', () => {
    const rows = chapterIndex().querySelectorAll<HTMLElement>('li.hero-enter')
    expect([...rows].map((row) => row.style.getPropertyValue('--d'))).toEqual([
      '1840ms',
      '1920ms',
      '2000ms',
      '2080ms',
    ])
  })

  it('gives About Me a quiet text link whose name says where it goes', () => {
    const link = chapterIndex().querySelectorAll('li')[0].querySelector('a.text-link')!
    expect(link.getAttribute('href')).toBe('#about')
    expect(visibleText(link)).toBe('Read more')
    expect(spokenText(link)).toBe('Read more About Me')
  })

  it('gives Resume a download pill with a short phone label that keeps the label in its name', () => {
    const button = chapterIndex().querySelectorAll('li')[1].querySelector('a.btn')!
    expect(button.className).toContain('btn-subtle')
    expect(button.hasAttribute('download')).toBe(true)
    expect(button.getAttribute('href')).toBe('/media/resume.pdf')

    const compact = button.querySelector('.d-md-none')!
    const full = button.querySelector('.d-none.d-md-inline')!
    expect(visibleText(compact)).toBe('Download PDF')
    expect(spokenText(compact)).toBe('Download PDF of my resume')
    expect(spokenText(full)).toBe('Download Resume (PDF)')
  })

  it('shows no Resume button while no résumé PDF is uploaded', () => {
    const resumeRow = chapterIndex({ ...DOORS, resume: null }).querySelectorAll('li')[1]
    expect(resumeRow.querySelector('a[download]')).toBeNull()
    expect(resumeRow.querySelectorAll('a')).toHaveLength(1)
  })

  it('gives Experiences and Contact equal outlined pills, and nothing is filled', () => {
    const container = chapterIndex()
    const [, , work, contact] = container.querySelectorAll('li')
    expect(work.querySelector('a.btn-subtle')?.getAttribute('href')).toBe('#experiences')
    expect(work.querySelector('a.btn-subtle')?.textContent).toBe('See the work')
    expect(contact.querySelector('a.btn-subtle')?.getAttribute('href')).toBe('#contact-form')
    expect(contact.querySelector('a.btn-subtle')?.textContent).toBe('Send a message')
    expect(container.querySelector('.btn-accent')).toBeNull()
  })

  it('emphasizes the figures in the proof lines and keeps the Contact line as one text', () => {
    const proofs = chapterIndex().querySelectorAll('.chapter-index-proof')
    const figures = (index: number) =>
      [...proofs[index].querySelectorAll('.figure-text-value')].map((node) => node.textContent)

    expect(figures(0)).toEqual(['9+ years'])
    expect(figures(1)).toEqual(['6'])
    expect(figures(2)).toEqual(['20+', '10+', '90%'])
    expect(figures(3)).toEqual([])
    expect(proofs[3].innerHTML).toBe('Available for US business hours · hello@example.com')
  })

  it('leaves out an empty proof line', () => {
    const content = siteContent()
    const chapters = content.hero.chapters.map((row) =>
      row.id === 'resume' ? { ...row, proof: null } : row,
    )
    const container = render(
      h(ChapterIndex, {
        chapters,
        readMoreLabel: 'Read more',
        doors: DOORS,
        delayFor: () => 0,
        enterClassName: 'hero-enter',
      }),
    )
    const rows = container.querySelectorAll('li')
    expect(rows[1].querySelector('.chapter-index-proof')).toBeNull()
    expect(container.querySelectorAll('.chapter-index-proof')).toHaveLength(3)
  })
})

describe('Hero', () => {
  it('has no stat cards, hero buttons or availability badge, and reads intro, index, portrait', () => {
    const content = siteContent()
    const container = render(h(Hero, { hero: content.hero, site: content.site, doors: DOORS }))

    expect(container.querySelector('[class*="hero-stat"]')).toBeNull()
    expect(container.querySelector('.hero-ctas')).toBeNull()
    expect(container.querySelector('[class*="badge"]')).toBeNull()
    expect(container.querySelector('.btn-accent')).toBeNull()

    const blocks = [...container.querySelector('.hero-inner')!.children].map(
      (child) => child.className.split(' ')[0],
    )
    expect(blocks).toEqual(['hero-intro', 'chapter-index', 'hero-portrait-block'])
  })

  it('keeps the Now card’s dot on its first line', () => {
    const content = siteContent()
    const container = render(h(Hero, { hero: content.hero, site: content.site, doors: DOORS }))
    expect(container.querySelector('.hero-now-title')?.textContent).toBe(
      'Senior Frontend Engineer · Gravstein Norge',
    )
  })
})

describe('SectionHeading', () => {
  const heading = {
    index: '02',
    name: 'Resume',
    title: 'Skills & toolkit',
    lede: '9+ years of tools, 20,000+ users',
    mobileLede: null,
  }

  it('puts the chapter number inside the h2 and speaks it with the section name', () => {
    const container = render(h(SectionHeading, { heading, titleId: 'resume-title' }))
    const title = container.querySelector('h2')!

    expect(spokenText(title)).toBe('Chapter 02, Resume: Skills & toolkit')
    expect(visibleText(title)).toBe('02Skills & toolkit')
    expect(title.querySelector('.section-heading-number')?.getAttribute('aria-hidden')).toBeNull()
    // Nothing sits above the heading.
    expect(container.querySelector('header')?.firstElementChild).toBe(title)
  })

  it('emphasizes the intro’s figures only when asked', () => {
    const plain = render(h(SectionHeading, { heading, titleId: 't' }))
    expect(plain.querySelector('.figure-text-value')).toBeNull()

    const emphasized = render(h(SectionHeading, { heading, titleId: 't', emphasizeFigures: true }))
    expect(
      [...emphasized.querySelectorAll('.figure-text-value')].map((node) => node.textContent),
    ).toEqual(['9+ years', '20,000+'])
  })
})

describe('MobileMenu', () => {
  function menu(doors: Doors = DOORS) {
    const content = siteContent()
    return render(
      h(MobileMenu, {
        id: 'mobile-menu',
        nav: content.nav,
        monogram: 'DC',
        displayName: 'Deo Co',
        resume: null,
        email: 'hello@example.com',
        linkedin: {
          url: 'https://www.linkedin.com/in/your-name',
          label: 'linkedin.com/in/your-name',
        },
        doors,
        activeId: 'home',
        onClose: () => {},
      }),
    )
  }

  it('offers three equal outlined pills, none filled, and no availability badge', () => {
    const container = menu()
    const pills = container.querySelectorAll('.site-header-menu-actions a.btn')
    expect([...pills].map((pill) => pill.textContent)).toEqual([
      'Download Resume (PDF)',
      'See the work',
      'Send a message',
    ])
    pills.forEach((pill) => expect(pill.className).toContain('btn-subtle'))
    expect(pills[0].hasAttribute('download')).toBe(true)
    expect([...pills].map((pill) => pill.getAttribute('href'))).toEqual([
      '/media/resume.pdf',
      '#experiences',
      '#contact-form',
    ])
    expect(container.querySelector('.btn-accent')).toBeNull()
    expect(container.querySelector('[class*="badge"]')).toBeNull()
  })

  it('leaves out the résumé pill while no PDF is uploaded', () => {
    const pills = menu({ ...DOORS, resume: null }).querySelectorAll('.site-header-menu-actions a')
    expect([...pills].map((pill) => pill.textContent)).toEqual(['See the work', 'Send a message'])
  })

  it('shows LinkedIn as a quiet text link that says it opens a new tab', () => {
    const link = menu().querySelector('a.site-header-menu-linkedin')!
    expect(link.className).toContain('text-link')
    expect(spokenText(link)).toBe('LinkedIn (opens in a new tab)')
    expect(visibleText(link)).toBe('LinkedIn')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('numbers the sections like the chapters, with Home unnumbered', () => {
    const indexes = menu().querySelectorAll('.site-header-menu-index')
    expect([...indexes].map((index) => index.textContent)).toEqual(['', '01', '02', '03', '04'])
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
