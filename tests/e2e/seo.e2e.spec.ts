import { expect, test } from '@playwright/test'

const BASE_URL = 'http://localhost:3000'

// The share image is src/app/(frontend)/opengraph-image.png. Inside a route group Next.js adds a
// short suffix to its address, for example /opengraph-image-4usi79.png?<hash>.
const SHARE_IMAGE_PATH = /^\/opengraph-image(-\w+)?\.png(\?|$)/

const meta = (property: string) =>
  `head meta[property="${property}"], head meta[name="${property}"]`

test.describe('Search and link previews', () => {
  test('robots.txt keeps crawlers away from copies that are not production', async ({
    request,
  }) => {
    const response = await request.get(`${BASE_URL}/robots.txt`)
    expect(response.status()).toBe(200)
    const body = await response.text()
    expect(body).toContain('User-Agent: *')
    expect(body).toContain('Disallow: /')
    expect(body).not.toContain('Sitemap:')
  })

  test('sitemap.xml lists the homepage', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/sitemap.xml`)
    expect(response.status()).toBe(200)
    expect(await response.text()).toContain(`<loc>${BASE_URL}/</loc>`)
  })

  test('the homepage has a canonical link, Open Graph and X card tags', async ({ page }) => {
    await page.goto(BASE_URL)
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href', BASE_URL)
    await expect(page.locator(meta('og:type'))).toHaveAttribute('content', 'website')
    await expect(page.locator(meta('og:url'))).toHaveAttribute('content', BASE_URL)
    await expect(page.locator(meta('og:locale'))).toHaveAttribute('content', 'en_US')
    await expect(page.locator(meta('og:image:width'))).toHaveAttribute('content', '1200')
    await expect(page.locator(meta('og:image:height'))).toHaveAttribute('content', '630')
    await expect(page.locator(meta('og:image:alt'))).toHaveAttribute('content', /\S/)
    await expect(page.locator(meta('twitter:card'))).toHaveAttribute(
      'content',
      'summary_large_image',
    )

    const imageUrl = new URL((await page.locator(meta('og:image')).getAttribute('content')) ?? '')
    expect(imageUrl.origin).toBe(BASE_URL)
    expect(imageUrl.pathname + imageUrl.search).toMatch(SHARE_IMAGE_PATH)
    await expect(page.locator(meta('twitter:image'))).toHaveAttribute('content', imageUrl.href)
    const image = await page.request.get(imageUrl.href)
    expect(image.status()).toBe(200)
    expect(image.headers()['content-type']).toBe('image/png')
  })

  test('the homepage describes its owner as a schema.org Person, without the email', async ({
    page,
  }) => {
    await page.goto(BASE_URL)
    const json = await page.locator('script[type="application/ld+json"]').textContent()
    const person = JSON.parse(json ?? '')
    expect(person).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Person',
      url: `${BASE_URL}/`,
    })
    expect(person.name).toBeTruthy()
    expect(person).not.toHaveProperty('email')
  })
})
