import { test, expect, type Locator, type Page } from '@playwright/test'

// Visual before/after comparison: see playwright.visual.config.ts for how to run it.
// Each screenshot is taken with reduced motion, animations stopped, every image loaded and the
// web fonts ready, so two builds with the same look give identical pixels.

/** Waits until the page can be compared pixel for pixel. */
async function settle(page: Page) {
  // The Next.js development indicator, if the server runs in development mode.
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })
  await page.evaluate(async () => {
    // Lazy images below the fold would still be empty in a full-page screenshot.
    const images = Array.from(document.images)
    for (const image of images) image.loading = 'eager'
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)))
    await document.fonts.ready
  })
}

/**
 * The element's box plus a margin, so a focus ring drawn outside it is compared too. Rounded out
 * to whole pixels: a clip that starts between pixels makes the capture itself vary.
 */
async function around(locator: Locator, margin = 8) {
  await locator.scrollIntoViewIfNeeded()
  const box = await locator.boundingBox()
  if (!box) throw new Error('The element is not visible.')
  const x = Math.max(0, Math.floor(box.x - margin))
  const y = Math.max(0, Math.floor(box.y - margin))
  return {
    x,
    y,
    width: Math.ceil(box.x + box.width + margin) - x,
    height: Math.ceil(box.y + box.height + margin) - y,
  }
}

async function openHome(page: Page) {
  // Never let a test reach the contact form's server action: no message is ever sent.
  await page.route('**/*', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  )
  await page.goto('/')
  // Clicks only work once React has hydrated the page; it then tags elements with its props.
  await page.waitForFunction(() => {
    const submit = document.querySelector('#contact form button[type="submit"]')
    return submit !== null && Object.keys(submit).some((key) => key.startsWith('__reactProps'))
  })
  await settle(page)
}

test.describe('Homepage', () => {
  test('full page', async ({ page }) => {
    await openHome(page)
    // Chromium can scale the large hero photo a few pixels differently from one load to the next,
    // even with the same build. A box of the same size and place covers it, so its layout is
    // still compared.
    await expect(page).toHaveScreenshot('home.png', {
      fullPage: true,
      mask: [page.locator('#home img')],
    })
  })

  test('contact row hover', async ({ page }) => {
    await openHome(page)
    const row = page.locator('#contact ul a').first()
    test.skip((await row.count()) === 0, 'The content has no linked contact rows.')
    await row.hover()
    // The rows, not the whole section: scrolling a tall section would move the row from the mouse.
    // Their own boxes, not the list's: as a grid column, the list's box includes the gutter.
    const edges = await page
      .locator('#contact ul')
      .first()
      .locator(':scope > li')
      .evaluateAll((items) =>
        items.map((item) => {
          const { left, top, right, bottom } = item.getBoundingClientRect()
          return { left, top, right, bottom }
        }),
      )
    const x = Math.floor(Math.min(...edges.map((edge) => edge.left)))
    const y = Math.floor(Math.min(...edges.map((edge) => edge.top)))
    const clip = {
      x,
      y,
      width: Math.ceil(Math.max(...edges.map((edge) => edge.right))) - x,
      height: Math.ceil(Math.max(...edges.map((edge) => edge.bottom))) - y,
    }
    await expect(page).toHaveScreenshot('contact-row-hover.png', { clip })
  })

  test('input focus', async ({ page }) => {
    await openHome(page)
    await page.locator('#contact form').getByRole('textbox').first().click()
    await expect(page.locator('#contact form')).toHaveScreenshot('input-focus.png')
  })

  test('form errors after an empty submit', async ({ page }) => {
    await openHome(page)
    await page.locator('#contact form button[type="submit"]').click()
    await expect(page.locator('#contact form [role="alert"]')).toBeVisible()
    await expect(page.locator('#contact form')).toHaveScreenshot('form-errors.png')
  })

  test('invalid input hover', async ({ page }) => {
    await openHome(page)
    await page.locator('#contact form button[type="submit"]').click()
    await expect(page.locator('#contact form [aria-invalid="true"]').first()).toBeVisible()
    await page.locator('#contact form [aria-invalid="true"]').first().hover()
    await expect(page.locator('#contact form')).toHaveScreenshot('invalid-input-hover.png')
  })

  test('button hover', async ({ page }) => {
    await openHome(page)
    // The chapter index's quiet text link and its first outlined pill, and the footer's ghost
    // button.
    const buttons = [
      page.locator('#home nav a.text-link').first(),
      page.locator('#home nav a.btn-subtle').first(),
      page.locator('footer button'),
    ]
    for (const [index, button] of buttons.entries()) {
      await button.hover()
      await expect(page).toHaveScreenshot(`button-hover-${index + 1}.png`, {
        clip: await around(button),
      })
    }
  })

  test('button keyboard focus', async ({ page }) => {
    await openHome(page)
    for (const [index, button] of [
      page.locator('#home nav a.btn-subtle').first(),
      page.locator('footer button'),
    ].entries()) {
      // Focus from a script, before any mouse use, counts as keyboard focus (:focus-visible).
      await button.focus()
      expect(await button.evaluate((element) => element.matches(':focus-visible'))).toBe(true)
      await expect(page).toHaveScreenshot(`button-focus-${index + 1}.png`, {
        clip: await around(button),
      })
    }
  })

  test('mobile menu open', async ({ page }) => {
    await openHome(page)
    const openMenu = page.getByRole('button', { name: 'Open menu' })
    test.skip(!(await openMenu.isVisible()), 'The full navigation shows at this width.')
    await openMenu.click()
    await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible()
    await expect(page).toHaveScreenshot('mobile-menu-open.png')
  })

  test('resume group open', async ({ page }) => {
    await openHome(page)
    const closedGroup = page.locator('#resume button[aria-expanded="false"]').first()
    test.skip((await closedGroup.count()) === 0, 'Skill groups are always open at this width.')
    await closedGroup.click()
    await expect(page.locator('#resume button[aria-expanded="true"]').first()).toBeVisible()
    await expect(page.locator('#resume')).toHaveScreenshot('resume-group-open.png')
  })
})

test('admin login page', async ({ page }) => {
  await page.goto('/admin/login')
  await expect(page.locator('form').first()).toBeVisible()
  await settle(page)
  await expect(page).toHaveScreenshot('admin-login.png', { fullPage: true })
})
