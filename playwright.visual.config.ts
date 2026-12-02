import { defineConfig, devices } from '@playwright/test'

/**
 * Visual before/after comparison (`npm run test:visual`), separate from `npm run test:e2e`.
 *
 * It compares screenshots of two running production builds, usually `main` and a branch:
 *   1. Build and start `main`, then record its screenshots as the baseline:
 *      VISUAL_BASE_URL=http://localhost:3101 npm run test:visual -- --update-snapshots=all
 *   2. Build and start the branch, then compare against that baseline:
 *      VISUAL_BASE_URL=http://localhost:3102 npm run test:visual
 *
 * The screenshots show the site's photos, and this repository is public. They stay on the
 * machine that took them: tests/visual/__screenshots__/ and test-results/ are git-ignored, and
 * the reporter writes no HTML report. Never commit them or upload them as CI artifacts.
 *
 * Both runs must use the same browser. VISUAL_CHANNEL picks it: Playwright's Chromium by default
 * (npx playwright install chromium), or an installed browser such as msedge.
 */
const BASE_URL = process.env.VISUAL_BASE_URL ?? 'http://localhost:3000'

const desktopChrome = {
  ...devices['Desktop Chrome'],
  channel: process.env.VISUAL_CHANNEL ?? 'chromium',
}

export default defineConfig({
  testDir: './tests/visual',
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  outputDir: './test-results/visual',
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 2,
  reporter: [['list']],
  expect: {
    toHaveScreenshot: {
      // Playwright's default pixel tolerance; zero differing pixels allowed.
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
    },
  },
  use: {
    baseURL: BASE_URL,
    contextOptions: { reducedMotion: 'reduce' },
    deviceScaleFactor: 1,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: [
    { name: 'desktop-1440', use: { ...desktopChrome, viewport: { width: 1440, height: 900 } } },
    { name: 'laptop-1024', use: { ...desktopChrome, viewport: { width: 1024, height: 768 } } },
    { name: 'tablet-768', use: { ...desktopChrome, viewport: { width: 768, height: 1024 } } },
    { name: 'phone-390', use: { ...desktopChrome, viewport: { width: 390, height: 844 } } },
  ],
})
