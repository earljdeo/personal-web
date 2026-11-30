import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('shows the homepage with every section', async ({ page }) => {
    await page.goto('http://localhost:3000')

    await expect(page).toHaveTitle(/Deo Co/)
    // Screen readers hear the H1 once, not letter by letter.
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Hello, I’m Deo Co.')

    for (const id of ['home', 'about', 'resume', 'experiences', 'contact']) {
      await expect(page.locator(`section#${id}`)).toBeVisible()
    }
  })
})
