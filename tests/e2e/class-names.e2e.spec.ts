import { test, expect, type Page } from '@playwright/test'

const BASE_URL = 'http://localhost:3000'

// The website's class names are readable kebab-case, used alongside Bootstrap's own classes:
// `block`, `block-element`, `block-element--variant` and `is-*` states (README > Styling).
// Generated names such as `csZEva_fieldRow` (CSS Modules) would fail this.
const CLASS_NAME = /^[a-z0-9]+(-[a-z0-9]+)*(--[a-z0-9]+(-[a-z0-9]+)*)?$/

/** Every class name on the page right now, on HTML and SVG elements alike. */
async function classNames(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const names = new Set<string>()
    for (const element of Array.from(document.querySelectorAll('[class]'))) {
      for (const name of Array.from(element.classList)) names.add(name)
    }
    return [...names].sort()
  })
}

async function expectReadableClassNames(page: Page) {
  const names = await classNames(page)
  expect(names.length).toBeGreaterThan(0)
  expect(names.filter((name) => name.includes('_') || !CLASS_NAME.test(name))).toEqual([])
  return names
}

async function openHome(page: Page) {
  // Never let the test reach the contact form's server action: no message is ever sent.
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

test.describe('Readable class names', () => {
  test('the homepage and the form’s error state use only readable class names', async ({
    page,
  }) => {
    await openHome(page)
    const names = await expectReadableClassNames(page)
    // The site's own classes and Bootstrap's are both in use.
    expect(names).toEqual(
      expect.arrayContaining([
        'hero',
        'contact-form',
        'btn',
        'btn-pill',
        'btn-sun',
        'form-control',
      ]),
    )

    await page.locator('#contact form button[type="submit"]').click()
    await expect(page.locator('#contact [aria-invalid="true"]').first()).toBeVisible()
    expect(await expectReadableClassNames(page)).toContain('is-invalid')
  })

  test('the mobile menu uses only readable class names', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openHome(page)
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    expect(await expectReadableClassNames(page)).toContain('site-header-menu')
  })
})
