import { test, expect, type Page } from '@playwright/test'

const BASE_URL = 'http://localhost:3000'

type StyleReport = {
  /** Every stylesheet URL the page loaded. */
  sheets: string[]
  /** CSS rules that mention a Bootstrap custom property (--bs-*). */
  bootstrapRules: number
  /** CSS rules that mention the site's own tokens or global classes. */
  siteRules: number
  /** Computed values on <html>. */
  bsBodyBg: string
  bsPrimary: string
  siteCanvas: string
}

/** Reads every stylesheet on the page. A rule's text includes any rules nested in it (@media). */
async function readStyles(page: Page): Promise<StyleReport> {
  return page.evaluate(() => {
    const texts: string[] = []
    for (const sheet of Array.from(document.styleSheets)) {
      for (const rule of Array.from(sheet.cssRules)) texts.push(rule.cssText)
    }
    const root = getComputedStyle(document.documentElement)
    return {
      sheets: Array.from(document.styleSheets)
        .map((sheet) => sheet.href)
        .filter((href): href is string => Boolean(href)),
      bootstrapRules: texts.filter((text) => text.includes('--bs-')).length,
      siteRules: texts.filter((text) => /--hero-black|\.skip-link\b/.test(text)).length,
      bsBodyBg: root.getPropertyValue('--bs-body-bg').trim(),
      bsPrimary: root.getPropertyValue('--bs-primary').trim(),
      siteCanvas: root.getPropertyValue('--hero-black').trim(),
    }
  })
}

test.describe('Bootstrap stays on the website', () => {
  test('the homepage loads Bootstrap themed to the site, and the site styles', async ({ page }) => {
    await page.goto(BASE_URL)
    const styles = await readStyles(page)

    expect(styles.bsBodyBg).toBe('#0f0e0c')
    expect(styles.bsPrimary).toBe('#ffb320')
    // The markers the admin check below looks for are really there on the site.
    expect(styles.siteCanvas).toBe('#060403')
    expect(styles.bootstrapRules).toBeGreaterThan(0)
    expect(styles.siteRules).toBeGreaterThan(0)
  })

  test('the admin loads neither Bootstrap nor the site styles, and keeps Payload’s icon', async ({
    page,
  }) => {
    await page.goto(BASE_URL)
    const siteSheets = (await readStyles(page)).sheets

    // With no admin user yet (a fresh CI database), Payload redirects to its create-first-user
    // screen, which uses the same admin layout.
    await page.goto(`${BASE_URL}/admin/login`)
    await expect(page).toHaveURL(/\/admin\//)
    await expect(page.locator('form').first()).toBeVisible()
    const admin = await readStyles(page)

    expect(admin.sheets.length).toBeGreaterThan(0)
    expect(admin.sheets.filter((href) => siteSheets.includes(href))).toEqual([])
    expect(admin.bootstrapRules).toBe(0)
    expect(admin.siteRules).toBe(0)
    expect(admin.bsBodyBg).toBe('')
    expect(admin.bsPrimary).toBe('')
    expect(admin.siteCanvas).toBe('')

    const iconHrefs = await page
      .locator('head link[rel~="icon"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))
    expect(iconHrefs.some((href) => href.includes('payload-favicon'))).toBe(true)
  })
})
