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

const chapterIndex = (page: Page) => page.getByRole('navigation', { name: 'On this page' })

test.beforeAll(async () => {
  // Known content for the CI database: the seed's Home (with the placeholder portrait) and
  // Resume (without a PDF). Locally the test only reads, so your own content is kept.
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

  const seed = buildSeedContent(() => portrait.id)
  const asSystem = { context, user: SYSTEM_USER, overrideAccess: true }
  await payload.updateGlobal({ slug: 'home', data: seed.home, ...asSystem })
  await payload.updateGlobal({
    slug: 'resume',
    data: { ...seed.resume, resumeFile: null },
    ...asSystem,
  })
})

test.describe('Homepage: structure', () => {
  test('shows the chapter index instead of the stat cards, hero buttons and badge', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)

    const index = chapterIndex(page)
    await expect(index).toBeVisible()
    await expect(index.getByRole('listitem')).toHaveCount(4)
    for (const [name, href] of [
      ['About Me', '#about'],
      ['Resume', '#resume'],
      ['Experiences', '#experiences'],
      ['Contact', '#contact'],
    ]) {
      await expect(index.getByRole('link', { name, exact: true })).toHaveAttribute('href', href)
    }
    await expect(index.getByRole('link', { name: 'Read more About Me' })).toBeVisible()

    await expect(page.locator('#home .btn-accent')).toHaveCount(0)
    await expect(page.locator('#home [class*="hero-stat"]')).toHaveCount(0)
    await expect(page.locator('[class*="availability-badge"]')).toHaveCount(0)
  })

  test('section headings carry their chapter number in their name', async ({ page }) => {
    await openHome(page)
    for (const [id, number, name] of [
      ['about', '01', 'About Me'],
      ['resume', '02', 'Resume'],
      ['experiences', '03', 'Experiences'],
      ['contact', '04', 'Contact'],
    ]) {
      // "Chapter 01, About Me: <title>" (the name may get a space around the hidden parts).
      await expect(page.locator(`#${id}-title`)).toHaveAccessibleName(
        new RegExp(`^Chapter ${number}\\s*,\\s*${name}\\s*:`),
      )
    }
  })
})

test.describe('Homepage: anchors', () => {
  test.use({ reducedMotion: 'reduce' })

  test('"Send a message" lands on the contact form below the header and focuses its title', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)
    await chapterIndex(page).getByRole('link', { name: 'Send a message' }).click()

    await expect(page).toHaveURL(/#contact-form$/)
    const title = page.locator('#contact-form h3')
    await expect(title).toBeFocused()
    // Focused by the jump, so no ring.
    expect(await title.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('none')

    const header = await box(page.locator('.site-header-bar'))
    const form = await box(page.locator('#contact-form'))
    expect(form.y).toBeGreaterThanOrEqual(header.y + header.height)
    expect(form.y).toBeLessThan(900)
  })

  test('"Read more" focuses the About heading below the sticky header', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openHome(page)
    await chapterIndex(page).getByRole('link', { name: 'Read more About Me' }).click()

    await expect(page).toHaveURL(/#about$/)
    const heading = page.locator('#about-title')
    await expect(heading).toBeFocused()
    const header = await box(page.locator('.site-header-mobile-bar'))
    const top = await box(heading)
    expect(top.y).toBeGreaterThanOrEqual(header.y + header.height)
  })
})

test.describe('Homepage: skill groups', () => {
  for (const width of [1024, 1440]) {
    test(`at ${width}px every skill card is as tall as the tallest`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await openHome(page)
      const heights = await page
        .locator('#resume .resume-group')
        .evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().height))
      test.skip(heights.length < 2, 'There are no skill groups to compare.')
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1)
    })
  }

  test('at 768px a collapsed card stays compact, and two open cards side by side match', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await openHome(page)
    const buttons = page.locator('#resume .resume-group-header')
    test.skip((await buttons.count()) < 2, 'There are not enough skill groups.')
    const cards = page.locator('#resume .resume-group')
    const height = async (index: number) => (await box(cards.nth(index))).height

    // The first row: open the first card and close the second.
    const setOpen = async (index: number, open: boolean) => {
      const button = buttons.nth(index)
      if ((await button.getAttribute('aria-expanded')) !== String(open)) await button.click()
      await expect(button).toHaveAttribute('aria-expanded', String(open))
    }
    await setOpen(0, true)
    await setOpen(1, false)
    expect(await height(1)).toBeLessThan(await height(0))

    await setOpen(1, true)
    expect(Math.abs((await height(0)) - (await height(1)))).toBeLessThanOrEqual(1)
  })
})

test.describe('Homepage: phones', () => {
  test.use({ reducedMotion: 'reduce' })

  for (const width of [360, 390, 430]) {
    test(`at ${width}px the Now card covers only the portrait band's bottom 24px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 })
      await openHome(page)
      const card = page.locator('.hero-now-card')
      test.skip((await card.count()) === 0, 'The content has no "Now" card.')

      const band = await box(page.locator('.hero-portrait'))
      const now = await box(card)
      const bandBottom = band.y + band.height
      expect(bandBottom - now.y).toBeGreaterThan(0)
      expect(bandBottom - now.y).toBeLessThanOrEqual(24.5)
      // It hangs below the band, inset from both sides.
      expect(now.y + now.height).toBeGreaterThan(bandBottom)
      expect(now.x).toBeGreaterThan(band.x)
      expect(now.x + now.width).toBeLessThan(band.x + band.width)
    })
  }

  test('the menu offers equal outlined pills, none filled, and no badge', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openHome(page)
    await page.getByRole('button', { name: 'Open menu' }).click()

    const menu = page.getByRole('dialog', { name: 'Menu' })
    const pills = menu.locator('.site-header-menu-actions a')
    expect(await pills.count()).toBeGreaterThanOrEqual(2)
    for (const pill of await pills.all()) await expect(pill).toHaveClass(/\bbtn-subtle\b/)
    await expect(menu.locator('.btn-accent')).toHaveCount(0)
    await expect(menu.locator('[class*="badge"]')).toHaveCount(0)

    // A pill that jumps closes the menu first, then lands on its section.
    await menu.getByRole('link', { name: 'See the work' }).click()
    await expect(menu).toHaveCount(0)
    await expect(page).toHaveURL(/#experiences$/)
    await expect(page.locator('#experiences-title')).toBeFocused()
  })
})

test.describe('Homepage: reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('nothing animates and the chapter rows show at once', async ({ page }) => {
    await page.goto(BASE_URL)
    expect(await page.evaluate(() => document.documentElement.classList.contains('js-anim'))).toBe(
      false,
    )
    const rows = await page
      .locator('.chapter-index-row')
      .evaluateAll((items) =>
        items.map((item) => [getComputedStyle(item).opacity, getComputedStyle(item).animationName]),
      )
    expect(rows).toEqual(Array(4).fill(['1', 'none']))
  })
})
