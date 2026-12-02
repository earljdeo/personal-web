import { expect, test, type Page } from '@playwright/test'
import { getPayload } from 'payload'

import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

const SERVER_URL = 'http://localhost:3000'

// Known values for the CI database. Locally the test only reads, so your own content is kept.
const CI_DETAILS = {
  email: 'hello@example.com',
  linkedinUrl: 'https://www.linkedin.com/in/someone',
  location: 'Central Luzon, Philippines',
  timezone: 'UTC+8',
  availability: 'US business hours',
}

test.describe('Admin: Contact section → Contact details', () => {
  let page: Page
  let expected: typeof CI_DETAILS

  test.beforeAll(async ({ browser }) => {
    await seedTestUser()
    const payload = await getPayload({ config })

    if (process.env.CI) {
      await payload.updateGlobal({
        slug: 'contact-section',
        data: {
          title: 'Let’s work together',
          ...CI_DETAILS,
          methods: [{ type: 'email', label: 'Email' }],
          _status: 'published',
        },
        context: { disableRevalidate: true },
      })
    }

    // The admin shows the latest draft, so compare against that.
    const saved = await payload.findGlobal({ slug: 'contact-section', draft: true, depth: 0 })
    expected = {
      email: saved.email ?? '',
      linkedinUrl: saved.linkedinUrl ?? '',
      location: saved.location ?? '',
      timezone: saved.timezone ?? '',
      availability: saved.availability ?? '',
    }

    page = await (await browser.newContext()).newPage()
    await login({ page, user: testUser })
  })

  test.afterAll(async () => {
    await cleanupTestUser()
  })

  test('shows the saved values in the Contact details tab', async () => {
    if (process.env.CI) expect(expected).toEqual(CI_DETAILS)

    await page.goto(`${SERVER_URL}/admin/globals/contact-section`)
    await page.getByRole('button', { name: 'Contact details', exact: true }).click()

    for (const [name, value] of Object.entries(expected)) {
      await expect(page.locator(`#field-${name}`)).toHaveValue(value)
    }
    // The contact rows stay on the same tab, under the details.
    await expect(page.getByText('Contact rows', { exact: true }).first()).toBeVisible()
  })
})
