import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

// next/font only works inside the Next.js compiler, so the fonts are stubbed.
vi.mock('next/font/google', () => {
  const font = () => ({ style: { fontFamily: 'font' } })
  return { Inter: font, JetBrains_Mono: font, Space_Grotesk: font }
})

// A marker stands in for the real component, which loads a script in the browser.
vi.mock('@vercel/analytics/next', async () => {
  const react = await import('react')
  return { Analytics: () => react.createElement('span', { 'data-testid': 'vercel-analytics' }) }
})

const { default: RootLayout } = await import('@/app/(frontend)/layout')

const renderLayout = () =>
  renderToStaticMarkup(RootLayout({ children: createElement('main', null, 'Page') }))

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Vercel Web Analytics', () => {
  it('is added to public pages on Vercel deployments', () => {
    vi.stubEnv('VERCEL', '1')
    expect(renderLayout()).toContain('data-testid="vercel-analytics"')
  })

  it('is left out elsewhere (local dev, CI, next start)', () => {
    vi.stubEnv('VERCEL', '')
    const html = renderLayout()
    expect(html).toContain('<main>Page</main>')
    expect(html).not.toContain('vercel-analytics')
  })
})
