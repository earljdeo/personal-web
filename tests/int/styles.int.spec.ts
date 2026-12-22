// @vitest-environment node
// (Sass detects a browser when jsdom provides `window`, and then cannot read files.)
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'

import * as sass from 'sass'
import { beforeAll, describe, expect, it } from 'vitest'

import nextConfig from '../../next.config'

const root = process.cwd()
const stylesDir = path.join(root, 'src/styles')
const readRepoFile = (relativePath: string) =>
  readFileSync(path.join(root, relativePath), 'utf8').replace(/\r\n/g, '\n')

type Compiled = { css: string; deprecations: string[] }

/** Compiles a Sass file and collects every deprecation warning Sass would print. */
function compile(file: string, options: sass.Options<'sync'> = {}): Compiled {
  const deprecations: string[] = []
  const { css } = sass.compile(file, {
    ...options,
    logger: {
      warn(message, details) {
        if (details.deprecation) {
          deprecations.push(`${details.deprecationType.id}: ${message.split('\n')[0]}`)
        }
      },
    },
  })
  return { css, deprecations }
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** True when the expanded CSS has a rule whose selector list includes this exact selector. */
const hasSelector = (css: string, selector: string) =>
  new RegExp(`(^|[\\s,])${escapeRegExp(selector)}(?=[\\s,{])`, 'm').test(css)

// The options next build uses (next.config.ts → sassOptions).
const buildSassOptions = nextConfig.sassOptions as sass.Options<'sync'>
const bootstrapFile = path.join(stylesDir, 'bootstrap.scss')

describe('Bootstrap theme (src/styles/bootstrap.scss)', () => {
  let expanded: Compiled
  let compressed: Compiled

  beforeAll(() => {
    expanded = compile(bootstrapFile, buildSassOptions)
    compressed = compile(bootstrapFile, { ...buildSassOptions, style: 'compressed' })
  }, 60_000)

  it('compiles without deprecation warnings under the build’s Sass options', () => {
    expect(expanded.deprecations).toEqual([])
    // Without those options, Bootstrap 5.3 would print hundreds.
    expect(compile(bootstrapFile, { verbose: true }).deprecations.length).toBeGreaterThan(100)
  }, 60_000)

  it('is themed with the site’s palette, fonts, breakpoints and radii', () => {
    for (const declaration of [
      '--bs-primary: #ffb320;',
      '--bs-danger: #ff8f7a;',
      '--bs-body-bg: #0f0e0c;',
      '--bs-body-color: #efe9de;',
      '--bs-border-color: #36322b;',
      '--bs-body-font-family: var(--font-body);',
      '--bs-body-line-height: 1.55;',
      '--bs-border-radius: 0;',
      '--bs-border-radius-pill: 999px;',
    ]) {
      expect(expanded.css, declaration).toContain(declaration)
    }
    // The design's breakpoints: `lg` is 1024px, where the header shows every pill.
    expect(expanded.css).toMatch(/@media \(min-width: 1024px\) \{[^@]*\.d-lg-none/)
    expect(expanded.css).toMatch(/@media \(min-width: 768px\) \{[^@]*\.w-md-auto/)
    expect(expanded.css).not.toContain('--bs-success')
    // Dark theme only, and none of Bootstrap's own palette.
    expect(expanded.css).not.toContain('[data-bs-theme=dark]')
    expect(expanded.css).not.toContain('--bs-blue:')
    expect(expanded.css).not.toContain('--bs-gray-100:')
  })

  it('includes the forms, pills and utilities the site uses', () => {
    for (const selector of [
      '.form-label',
      '.form-control',
      '.form-control.is-invalid',
      '.btn',
      '.btn-pill',
      '.btn-sun',
      '.btn-sm',
      '.btn-lg',
      '.btn-xl',
      '.list-unstyled',
      '.visually-hidden',
      '.w-100',
      '.w-md-auto',
      '.d-none',
      '.d-lg-none',
      '.d-lg-grid',
      '.d-lg-inline',
      '.d-lg-block',
      '.gap-3',
      '.mb-0',
      '.px-6',
    ]) {
      expect(hasSelector(expanded.css, selector), selector).toBe(true)
    }
  })

  it('leaves out what the site does not use', () => {
    for (const selector of [
      '.container',
      // No grid: layouts use CSS grid in the component styles.
      '.row',
      '.col-lg',
      '.g-5',
      // The v1 buttons.
      '.btn-accent',
      '.btn-subtle',
      '.btn-ghost',
      '.navbar',
      '.dropdown',
      '.modal',
      '.card',
      '.btn-info',
      '.btn-secondary',
      '.btn-outline-warning',
      '.text-bg-primary',
      '.link-primary',
      '.is-valid',
      '.d-print-none',
      // Spacing utilities are not responsive (component styles handle that).
      '.mb-md-0',
      // Gutters outside the trimmed set.
      '.g-1',
    ]) {
      expect(hasSelector(expanded.css, selector), selector).toBe(false)
    }
  })

  it('uses the same 4px spacing scale as the design tokens', () => {
    const tokens = [...readRepoFile('src/styles/_tokens.scss').matchAll(/--space-(\d+): (\d+px);/g)]
    expect(tokens.length).toBeGreaterThan(10)
    for (const [, step, value] of tokens) {
      expect(expanded.css, `.p-${step}`).toMatch(
        new RegExp(`\\.p-${step} \\{\\n\\s+padding: ${value} !important;`),
      )
    }
  })

  it('keeps the site’s 2px focus ring on buttons instead of Bootstrap’s glow', () => {
    expect(expanded.css).toMatch(/\.btn \{\n\s+--bs-btn-focus-box-shadow: none;/)
    expect(expanded.css).toMatch(
      /\.btn:focus-visible \{\n\s+outline: 2px solid var\(--focus\);\n\s+outline-offset: 3px;/,
    )
    // Keyboard focus keeps the button's own colours (Bootstrap would show the hover colours).
    expect(expanded.css).toMatch(
      /\.btn:focus-visible:not\(:hover, :active, :disabled\) \{\n\s+color: var\(--bs-btn-color\);\n\s+background-color: var\(--bs-btn-bg\);/,
    )
  })

  it('draws the pills: 36px tall, colours from the band, instant colour swaps', () => {
    expect(expanded.css).toMatch(/\.btn \{[^}]*min-height: 36px;/)
    expect(expanded.css).toMatch(/\.btn \{[^}]*--bs-btn-border-radius: 999px;/)
    expect(expanded.css).toMatch(/\.btn-pill \{\n\s+--bs-btn-color: var\(--fg\);/)
    expect(expanded.css).toMatch(
      /\.btn-sun \{\n\s+--bs-btn-color: #0f0e0c;\n\s+--bs-btn-bg: #ffb320;/,
    )
    // A cross-fade from ink to paper would pass through grey on grey.
    expect(expanded.css).toMatch(/\.btn \{[^}]*transition: none;/)
    expect(expanded.css).toMatch(
      /\.btn:disabled \{\n\s+pointer-events: auto;\n\s+cursor: not-allowed;/,
    )
    expect(expanded.css).not.toContain('prefers-reduced-motion: reduce')
  })

  it('underlines the form fields, with a sun line on focus and the error colour when invalid', () => {
    expect(expanded.css).toMatch(/\.form-control \{\n\s+border-width: 0 0 1px;/)
    expect(expanded.css).toContain('border-color: #ffb320;')
    expect(expanded.css).toContain('box-shadow: 0 1px 0 #ffb320;')
    expect(expanded.css).toContain('box-shadow: 0 1px 0 #ff8f7a;')
  })

  it('restores the site’s base rules after Reboot', () => {
    const reboot = expanded.css.indexOf('padding-left: 2rem;')
    const restored = expanded.css.indexOf('padding-inline-start: 40px;')
    expect(reboot).toBeGreaterThan(-1)
    expect(restored).toBeGreaterThan(reboot)
    expect(expanded.css).toMatch(
      /hr \{\n\s+color: revert;\n\s+border: revert;\n\s+opacity: revert;/,
    )
    expect(expanded.css).toMatch(/label \{\n\s+display: inline;/)
  })

  it('stays within the CSS size budget (about 8 KB gzipped today, at most 12 KB)', () => {
    expect(gzipSync(compressed.css, { level: 9 }).length).toBeLessThanOrEqual(12_000)
  })
})

describe('Site styles', () => {
  it('the site’s own Sass has no deprecation warnings, even with nothing silenced', () => {
    // site.scss loads the tokens, the base rules and every component partial.
    expect(compile(path.join(stylesDir, 'site.scss')).deprecations).toEqual([])
  }, 60_000)

  it('the design tokens take their colours from the shared palette', () => {
    const { css } = compile(path.join(stylesDir, 'site.scss'))
    expect(css).toContain('--ink: #0f0e0c;')
    expect(css).toContain('--paper: #efe9de;')
    expect(css).toContain('--sun: #ffb320;')
    expect(css).toContain('--hero-black: #060403;')
  })

  it('every movement waits for "no reduced motion", and scroll-driven motion for support', () => {
    const { css } = compile(path.join(stylesDir, 'site.scss'))
    // Each animation sits inside a reduced-motion check (and, on a scroll timeline, a support check).
    const blocks = css.split(/\n(?=\S)/)
    for (const block of blocks.filter((text) => /animation(-name)?:/.test(text))) {
      expect(block, block.slice(0, 120)).toMatch(/@media \(prefers-reduced-motion: no-preference\)/)
      if (block.includes('animation-timeline')) {
        expect(block, block.slice(0, 120)).toMatch(/@supports \(animation-timeline: view\(\)\)/)
      }
    }
    // The job slides pin only where a whole slide fits, and un-pin while "more" is open.
    expect(css).toMatch(/\(min-width: 1024px\) and \(min-height: 760px\)/)
    expect(css).toContain('.experience-slide:has(.experience-more[open])')
  })

  it('draws the hero’s giant letters from data-letter, so they stay out of the h1’s text', () => {
    const { css } = compile(path.join(stylesDir, 'site.scss'))
    expect(css).toMatch(/\.hero-word > span::before \{\s*content: attr\(data-letter\);\s*\}/)
  })

  it('the website loads Bootstrap first, then the site styles; the admin loads neither', () => {
    const frontend = readRepoFile('src/app/(frontend)/layout.tsx')
    const bootstrapImport = frontend.indexOf("import '@/styles/bootstrap.scss'")
    const siteImport = frontend.indexOf("import '@/styles/site.scss'")
    expect(bootstrapImport).toBeGreaterThan(-1)
    expect(siteImport).toBeGreaterThan(bootstrapImport)

    const admin = readRepoFile('src/app/(payload)/layout.tsx')
    expect(admin).not.toContain('styles/')
    expect(admin).not.toContain('bootstrap')
  })
})

// ---------- Class names (README > Styling) ----------

// Readable kebab-case: `block`, `block-element`, `block-element--variant`.
const CLASS_NAME = /^[a-z0-9]+(-[a-z0-9]+)*(--[a-z0-9]+(-[a-z0-9]+)*)?$/

/** The class names in the selectors of compiled CSS (not in declarations or keyframe steps). */
function selectorClassNames(css: string): string[] {
  const names = new Set<string>()
  for (const [, prelude] of css.matchAll(/([^{};]+)\{/g)) {
    if (prelude.trim().startsWith('@')) continue
    for (const [, name] of prelude.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) names.add(name)
  }
  return [...names].sort()
}

const componentsDir = path.join(root, 'src/components')

/** Each component's partial (`_hero.scss` next to hero.tsx) and its block: the file's name. */
const partials = readdirSync(componentsDir, { recursive: true, encoding: 'utf8' })
  .filter((file) => /^_[\w-]+\.scss$/.test(path.basename(file)))
  .map((file) => ({
    file: path.join(componentsDir, file),
    block: path.basename(file, '.scss').slice(1),
  }))

describe('Component partials and class names', () => {
  it('every component partial is loaded from site.scss, and there are no CSS Modules', () => {
    expect(partials.length).toBeGreaterThanOrEqual(12)
    const site = readRepoFile('src/styles/site.scss')
    for (const { file, block } of partials) {
      const usePath = path.relative(stylesDir, path.join(path.dirname(file), block))
      expect(site, block).toContain(`@use '${usePath.split(path.sep).join('/')}';`)
    }

    const cssModules = readdirSync(path.join(root, 'src'), {
      recursive: true,
      encoding: 'utf8',
    }).filter((file) => /\.module\.(s[ac]ss|css)$/.test(file))
    expect(cssModules).toEqual([])
  })

  it.each(partials)('$block: every class starts with the block name', ({ file, block }) => {
    const { css } = compile(file)
    const names = selectorClassNames(css)
    expect(names.length).toBeGreaterThan(0)

    const isOwn = (name: string) => name === block || name.startsWith(`${block}-`)
    // `is-*` states only.
    const isShared = (name: string) => /^is-/.test(name)
    expect(names.filter((name) => !isOwn(name) && !isShared(name))).toEqual([])
    expect(names.filter((name) => !CLASS_NAME.test(name))).toEqual([])

    // A state is always combined with a block class (`.site-header-link.is-active`).
    expect(css).not.toMatch(/(^|[^\w-])\.is-/m)
    // Keyframes are named after the block too (`hero-fade-in`).
    for (const [, name] of css.matchAll(/@keyframes\s+([\w-]+)/g)) {
      expect(name.startsWith(`${block}-`), name).toBe(true)
    }
  })

  it('the site’s classes never redefine one of Bootstrap’s', () => {
    const bootstrap = new Set(selectorClassNames(compile(bootstrapFile, buildSassOptions).css))
    const site = selectorClassNames(compile(path.join(stylesDir, 'site.scss')).css)
    expect(site.filter((name) => !CLASS_NAME.test(name))).toEqual([])
    // Bootstrap's `is-invalid` state is used on purpose (`.contact-input.is-invalid`).
    expect(site.filter((name) => bootstrap.has(name) && !/^is-/.test(name))).toEqual([])
  }, 60_000)
})
