import { test, expect, type Page } from '@playwright/test'

const BASE_URL = 'http://localhost:3000'

// The website's icons come from src/app/(frontend)/icon.jpg and apple-icon.jpg. Next.js adds a
// short suffix to icon routes inside a route group, for example /icon-4usi79.jpg?<hash>.
const SITE_ICON_PATH = /^\/(apple-)?icon(-\w+)?\.jpg(\?|$)/

/** The href of every icon link in the page's <head>. */
async function iconHrefs(page: Page): Promise<string[]> {
  return page
    .locator('head link[rel~="icon"], head link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))
}

test.describe('Favicon', () => {
  test('the website uses the profile photo as its icon and Apple touch icon', async ({ page }) => {
    await page.goto(BASE_URL)

    const icon = page.locator('head link[rel="icon"]')
    await expect(icon).toHaveCount(1)
    await expect(icon).toHaveAttribute('type', 'image/jpeg')
    await expect(icon).toHaveAttribute('sizes', '192x192')
    await expect(icon).toHaveAttribute('href', SITE_ICON_PATH)

    const appleIcon = page.locator('head link[rel="apple-touch-icon"]')
    await expect(appleIcon).toHaveCount(1)
    await expect(appleIcon).toHaveAttribute('type', 'image/jpeg')
    await expect(appleIcon).toHaveAttribute('href', SITE_ICON_PATH)

    for (const link of [icon, appleIcon]) {
      const href = await link.getAttribute('href')
      const response = await page.request.get(new URL(href ?? '', BASE_URL).href)
      expect(response.status(), href ?? '').toBe(200)
      expect(response.headers()['content-type']).toBe('image/jpeg')
    }
  })

  test('the admin keeps Payload’s own icon', async ({ page }) => {
    // With no admin user yet (a fresh CI database), Payload redirects to its create-first-user
    // screen, which uses the same admin layout.
    await page.goto(`${BASE_URL}/admin/login`)
    await expect(page).toHaveURL(/\/admin\//)

    const hrefs = await iconHrefs(page)
    expect(hrefs.some((href) => href.includes('payload-favicon'))).toBe(true)
    expect(hrefs.filter((href) => SITE_ICON_PATH.test(href))).toEqual([])
  })
})
