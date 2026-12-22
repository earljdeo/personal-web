import { expect, test, type Locator, type Page } from '@playwright/test'
import { getPayload } from 'payload'

import type { User } from '../../src/payload-types'
import config from '../../src/payload.config.js'
import { buildSeedContent } from '../../src/seed/content'

const BASE_URL = 'http://localhost:3000'

// A 10 × 12 px grey placeholder for the hero portrait. It is uploaded to the CI database only,
// because publishing Home needs a portrait.
const TEST_PORTRAIT_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAMCAIAAADUCbv3AAAAE0lEQVR4nGPQ0rfAgxhGpakvDQBf80P53n5GmQAAAABJRU5ErkJggg=='
const TEST_PORTRAIT_ALT = 'Placeholder portrait for the homepage test'

// Invented people for the testimonials section. Real recommendations are only ever entered in the
// admin, never kept in this repository.
const FAKE_TESTIMONIALS = [
  {
    quote: 'An invented quote for the homepage test.',
    name: 'Alex Example',
    role: 'Example Role',
    company: 'Example Co',
  },
  {
    quote: 'A second invented quote for the homepage test.',
    name: 'Sam Example',
    role: 'Another Role',
    company: 'Example Inc',
  },
]

// Payload 3.94 checks a global's upload fields with the public media rules unless a user is
// passed, and those hide a file until published content uses it (see src/seed/save-content.ts).
// Saving as a system user passes that check; the user is never saved anywhere.
const SYSTEM_USER = { id: 0, collection: 'users', email: 'e2e@localhost' } as unknown as User

async function openHome(page: Page) {
  // Never let a test reach the contact form's server action: no message is ever sent.
  await page.route('**/*', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  )
  await page.goto(BASE_URL)
  // Clicks only work once React has hydrated the page; it then tags elements with its props.
  await page.waitForFunction(() => {
    const submit = document.querySelector('#contact form button[type="submit"]')
    return submit !== null && Object.keys(submit).some((key) => key.startsWith('__reactProps'))
  })
}

const box = async (locator: Locator) => {
  const rect = await locator.boundingBox()
  if (!rect) throw new Error('The element is not visible.')
  return rect
}

const position = (locator: Locator) =>
  locator.evaluateAll((items) => items.map((item) => getComputedStyle(item).position))

test.beforeAll(async () => {
  // Known content for the CI database: the seed's settings, Home (with the placeholder
  // portrait), Resume (without a PDF), contact details, jobs and projects, plus invented
  // testimonials. Locally the test only reads, so your own content is kept.
  if (!process.env.CI) return
  const payload = await getPayload({ config })
  const context = { disableRevalidate: true }

  const existing = await payload.find({
    collection: 'media',
    where: { alt: { equals: TEST_PORTRAIT_ALT } },
    limit: 1,
    depth: 0,
  })
  const data = Buffer.from(TEST_PORTRAIT_PNG, 'base64')
  const portrait =
    existing.docs[0] ??
    (await payload.create({
      collection: 'media',
      data: { alt: TEST_PORTRAIT_ALT },
      file: { data, mimetype: 'image/png', name: 'homepage-test-portrait.png', size: data.length },
      context,
    }))

  const seed = buildSeedContent((key) => (key === 'portrait' ? portrait.id : null))
  const asSystem = { context, user: SYSTEM_USER, overrideAccess: true }
  await payload.updateGlobal({ slug: 'site-settings', data: seed.siteSettings, ...asSystem })
  await payload.updateGlobal({ slug: 'home', data: seed.home, ...asSystem })
  await payload.updateGlobal({
    slug: 'resume',
    data: { ...seed.resume, resumeFile: null },
    ...asSystem,
  })
  await payload.updateGlobal({ slug: 'contact-section', data: seed.contactSection, ...asSystem })

  // Added once: a retried run finds them already there.
  if ((await payload.count({ collection: 'experiences' })).totalDocs === 0) {
    for (const job of seed.experiences) {
      await payload.create({ collection: 'experiences', data: job, ...asSystem })
    }
  }
  if ((await payload.count({ collection: 'projects' })).totalDocs === 0) {
    for (const project of seed.projects) {
      await payload.create({ collection: 'projects', data: project, ...asSystem })
    }
  }
  if ((await payload.count({ collection: 'testimonials' })).totalDocs === 0) {
    for (const testimonial of FAKE_TESTIMONIALS) {
      await payload.create({
        collection: 'testimonials',
        data: { ...testimonial, _status: 'published' },
        ...asSystem,
      })
    }
  }
})

test.describe('Homepage: menu and anchors', () => {
  test.use({ reducedMotion: 'reduce' })

  test('every menu pill lands on its section below the header and focuses its heading', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)
    const menu = page.getByRole('navigation', { name: 'Main' })

    for (const [id, name] of [
      ['about', 'About Me'],
      ['experiences', 'Experiences'],
      ['projects', 'Projects'],
      ['resume', 'Resume'],
      ['testimonials', 'Testimonials'],
      ['contact', 'Contact'],
    ]) {
      const pill = menu.getByRole('link', { name, exact: true })
      // Projects and Testimonials show only with published content.
      if ((await pill.count()) === 0 && ['projects', 'testimonials'].includes(id)) continue
      await pill.click()

      await expect(page).toHaveURL(new RegExp(`#${id}$`))
      const heading = page.locator(`#${id}-title`)
      await expect(heading).toBeFocused()
      const header = await box(page.locator('.site-header-bar'))
      const top = await box(heading)
      expect(top.y).toBeGreaterThanOrEqual(header.y + header.height)
      expect(top.y).toBeLessThan(900)
    }
  })

  test('a link to the contact form lands on it and focuses its title', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)
    // No v3 control links to the form itself, but the jump target stays supported.
    await page.evaluate(() => {
      const link = document.createElement('a')
      link.href = '#contact-form'
      document.body.append(link)
      link.click()
      link.remove()
    })

    await expect(page).toHaveURL(/#contact-form$/)
    const title = page.locator('#contact-form h3')
    await expect(title).toBeFocused()
    // Focused by the jump, so no ring.
    expect(await title.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('none')
    const header = await box(page.locator('.site-header-bar'))
    expect((await box(title)).y).toBeGreaterThanOrEqual(header.y + header.height)
  })

  test('the header takes the colours of the band under it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)
    const header = page.locator('.site-header')
    await expect(header).toHaveClass(/\bis-on-hero\b/)

    const scrollInto = (id: string) =>
      page.evaluate((target) => {
        const section = document.getElementById(target)!
        window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY + 200)
      }, id)

    await scrollInto('about')
    await expect(header).toHaveClass(/\bis-on-light\b/)
    await scrollInto('resume')
    await expect(header).not.toHaveClass(/\bis-on-(light|hero)\b/)
  })

  test('the phone menu opens, closes with Esc and returns focus, and its links land', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openHome(page)
    const open = page.getByRole('button', { name: 'Menu', exact: true })
    await open.click()

    const menu = page.getByRole('dialog', { name: 'Menu' })
    await expect(menu).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(open).toBeFocused()

    // A link closes the menu first, then lands on its section.
    await open.click()
    await menu.getByRole('link', { name: 'Experiences', exact: true }).click()
    await expect(menu).toHaveCount(0)
    await expect(page).toHaveURL(/#experiences$/)
    await expect(page.locator('#experiences-title')).toBeFocused()
  })

  test('an empty submit shows the errors, and nothing is sent', async ({ page }) => {
    await openHome(page)
    await page.locator('#contact form button[type="submit"]').click()
    await expect(page.locator('#contact form [role="alert"]')).toBeVisible()
    await expect(page.locator('#contact form [aria-invalid="true"]').first()).toBeVisible()
  })
})

test.describe('Homepage: layout', () => {
  for (const width of [390, 768, 1024, 1440, 1920]) {
    test(`at ${width}px nothing overflows sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await openHome(page)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }

  test('the h1 reads "Hello, I’m Deo Co." for people and search engines alike', async ({
    page,
  }) => {
    await openHome(page)
    const title = page.locator('h1')
    await expect(title).toHaveAccessibleName('Hello, I’m Deo Co.')
    // Search engines read the text itself, aria-hidden or not: the giant letters add nothing.
    expect((await title.textContent())?.replace(/\s+/g, ' ').trim()).toBe('Hello, I’m Deo Co.')
    // The letters still show: CSS draws each one from its data-letter.
    const letters = await page
      .locator('.hero-word > span')
      .evaluateAll((spans) => spans.map((span) => getComputedStyle(span, '::before').content))
    expect(letters).toEqual(['"D"', '"e"', '"o"', '"C"', '"o"'])
  })

  test('on a short phone the name sits on one row, inside the gutters', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await openHome(page)
    await page.evaluate(() => document.fonts.ready)
    const words = page.locator('.hero-word')
    await expect(words).toHaveCount(2)
    const [first, second] = [await box(words.nth(0)), await box(words.nth(1))]
    expect(Math.abs(first.y - second.y)).toBeLessThanOrEqual(1)
    expect(second.x).toBeGreaterThanOrEqual(first.x + first.width)
    // The hero clips what sticks out, so the page can't overflow: check the row against the gutter.
    expect(second.x + second.width).toBeLessThanOrEqual(375 - 20)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test('the fonts come from the site itself, never from Google', async ({ page }) => {
    const requests: URL[] = []
    page.on('request', (request) => requests.push(new URL(request.url())))
    await openHome(page)
    await page.evaluate(() => document.fonts.ready)
    const googleHosts = ['fonts.googleapis.com', 'fonts.gstatic.com']
    expect(requests.filter((url) => googleHosts.includes(url.hostname))).toEqual([])
    expect(requests.some((url) => url.origin === BASE_URL && url.pathname.endsWith('.woff2'))).toBe(
      true,
    )
  })
})

test.describe('Homepage: motion', () => {
  test('the skills strip pauses on hover, and with its button by mouse or keyboard', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)
    const strip = page.locator('.skills-marquee')
    test.skip((await strip.count()) === 0, 'The content has no strip skills.')
    const playState = () =>
      strip
        .locator('.skills-marquee-track')
        .first()
        .evaluate((track) => getComputedStyle(track).animationPlayState)

    expect(await playState()).toBe('running')
    await strip.hover()
    expect(await playState()).toBe('paused')
    await page.mouse.move(0, 0)
    expect(await playState()).toBe('running')

    // Keyboard: the label says what the button will do next (Pause, then Play).
    const pause = page.getByRole('button', { name: 'Pause the moving skills' })
    await pause.focus()
    await page.keyboard.press('Enter')
    const play = page.getByRole('button', { name: 'Play the moving skills' })
    await expect(play).toBeFocused()
    await expect(strip).toHaveClass(/\bis-paused\b/)
    expect(await playState()).toBe('paused')

    // Mouse: Play starts it again.
    await play.click()
    await page.mouse.move(0, 0)
    await expect(strip).not.toHaveClass(/\bis-paused\b/)
    expect(await playState()).toBe('running')
  })

  test('job slides pin where a whole slide fits, and "more" releases one', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)
    const slides = page.locator('.experience-slide')
    test.skip((await slides.count()) < 2, 'There are not enough jobs to pin.')
    expect(await position(slides)).toEqual(Array(await slides.count()).fill('sticky'))

    const withMore = slides.filter({ has: page.locator('.experience-more') }).first()
    test.skip((await withMore.count()) === 0, 'No job has more than three highlights.')
    await withMore.locator('.experience-more-toggle').click()
    await expect(withMore.locator('.experience-more')).toHaveAttribute('open', '')
    expect(await position(withMore)).toEqual(['relative'])

    // Too short a screen for a whole slide: nothing pins.
    await page.setViewportSize({ width: 1280, height: 720 })
    expect(await position(slides)).not.toContain('sticky')
  })

  // Short and zoomed-out laptop screens, the usual desktop sizes, and a phone.
  for (const [width, height] of [
    [1280, 650],
    [1600, 810],
    [1440, 900],
    [1920, 1080],
    [390, 844],
  ]) {
    test(`at ${width} × ${height} each job title is whole and risen before the next slide covers it`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await openHome(page)
      const slides = page.locator('.experience-slide')
      const count = await slides.count()
      test.skip(count === 0, 'There are no jobs.')
      // Jump straight to each position; the page's smooth scrolling would only slow this down.
      await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' })

      for (let index = 0; index < count; index++) {
        // The last scroll position before the next slide starts to cover this one: the slide's
        // top at the top of the screen, or for a taller slide its bottom at the bottom. Phones
        // don't pin and show the title first, so there the slide's top is enough.
        await page.evaluate(
          ({ index, isPhone }) => {
            const list = Array.from(document.querySelectorAll<HTMLElement>('.experience-slide'))
            const container = document.querySelector<HTMLElement>('.experience-slides')!
            let top = container.getBoundingClientRect().top + window.scrollY
            for (const slide of list.slice(0, index)) top += slide.offsetHeight
            const extra = isPhone ? 0 : Math.max(0, list[index].offsetHeight - window.innerHeight)
            window.scrollTo(0, top + extra)
          },
          { index, isPhone: width < 768 },
        )
        const title = slides.nth(index).locator('h3')
        const words = title.locator('.section-heading-word > span')
        // Risen: every word at rest (the rise runs once, by time, as the title comes into view).
        await expect
          .poll(() =>
            words.evaluateAll((items) =>
              items.every((item) =>
                ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(item).transform),
              ),
            ),
          )
          .toBe(true)

        // Whole: inside the screen, below the fixed header, and nothing on top of any word.
        const header = await box(page.locator('.site-header-bar'))
        const rect = await box(title)
        expect(rect.y).toBeGreaterThanOrEqual(header.y + header.height - 1)
        expect(rect.y + rect.height).toBeLessThanOrEqual(height + 1)
        const covered = await words.evaluateAll(
          (items) =>
            items.filter((item) => {
              const { left, top, width: w, height: h } = item.getBoundingClientRect()
              const hit = document.elementFromPoint(left + w / 2, top + h / 2)
              return !(hit && item.closest('h3')!.contains(hit))
            }).length,
        )
        expect(covered).toBe(0)
      }
    })
  }

  test('keyboard focus is never hidden under a pinned slide', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)
    const toggles = page.locator('.experience-more-toggle')
    test.skip((await toggles.count()) === 0, 'No job has more than three highlights.')

    const isUncovered = (toggle: Locator) =>
      toggle.evaluate((element) => {
        const rect = element.getBoundingClientRect()
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        return hit !== null && element.contains(hit)
      })

    const all = await toggles.all()
    // Forwards, then backwards (as Shift+Tab goes): a script's focus counts as keyboard focus.
    for (const toggle of [...all, ...all.slice().reverse()]) {
      await toggle.focus()
      expect(await toggle.evaluate((element) => element.matches(':focus-visible'))).toBe(true)
      // The page scrolls smoothly to the focused control, so wait for it to arrive.
      await expect.poll(() => isUncovered(toggle)).toBe(true)
    }
  })
})

test.describe('Homepage: reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('nothing moves, and everything shows in its final state', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)

    // The page's own animations only (the dev server's indicator lives in a shadow root).
    const running = await page.evaluate(
      () =>
        document.getAnimations().filter((animation) => {
          const target = (animation.effect as KeyframeEffect | null)?.target
          return target instanceof Element && document.body.contains(target)
        }).length,
    )
    expect(running).toBe(0)

    // The strip is a still list: no loop copy, no Pause button.
    if ((await page.locator('.skills-marquee').count()) > 0) {
      await expect(page.locator('.skills-marquee-track--copy')).toBeHidden()
      await expect(page.locator('.skills-marquee-toggle')).toBeHidden()
    }
    // No slide pins.
    expect(await position(page.locator('.experience-slide'))).not.toContain('sticky')
    // The drawn lines are whole.
    const dashed = await page
      .locator('.time-zone-line-path, .contact-arrow path')
      .evaluateAll((paths) =>
        paths
          .map((path) => getComputedStyle(path).strokeDasharray)
          .filter((dash) => dash !== 'none'),
      )
    expect(dashed).toEqual([])
    // Nothing on the page is faded.
    const faded = await page.evaluate(() =>
      Array.from(document.querySelectorAll('main *'))
        .filter((element) => getComputedStyle(element).opacity !== '1')
        .map((element) => element.getAttribute('class')),
    )
    expect(faded).toEqual([])
  })
})
