// CI check: publishing a content change through Payload's REST API updates the statically
// rendered homepage of the production build, without a redeploy.
//
// CI runs it after `npm run build`, against `next start` and the throwaway CI database:
//   1. waits for the server;
//   2. creates the first admin user (the CI database has none) and signs in;
//   3. checks that `/` is served from Next.js's static cache, then publishes a new
//      Availability in Contact section → Contact details;
//   4. loads `/` until the homepage shows it (the publish hook calls revalidatePath('/')).
//
// Usage: node .github/scripts/revalidation-check.mjs [base URL, default http://localhost:3000]
// It only talks to localhost, and creating the first user fails on any database that has users.
import { randomBytes, randomInt } from 'node:crypto'

const baseUrl = new URL(process.argv[2] ?? 'http://localhost:3000')
const SERVER_TIMEOUT_MS = 120_000
const PAGE_TIMEOUT_MS = 30_000

function fail(message) {
  console.error(`::error::Revalidation check: ${message}`)
  process.exit(1)
}

if (!['localhost', '127.0.0.1'].includes(baseUrl.hostname)) {
  fail(`only runs against localhost, not ${baseUrl.hostname}.`)
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const url = (path) => new URL(path, baseUrl).toString()

/** Letters only: digits would trip the "no phone numbers" check on Availability. */
const randomWord = () =>
  Array.from({ length: 10 }, () => String.fromCharCode(97 + randomInt(26))).join('')

async function waitForServer() {
  const deadline = Date.now() + SERVER_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url('/'))
      if (response.ok) return
    } catch {
      // Not listening yet.
    }
    await pause(1000)
  }
  fail(`the server did not answer on ${baseUrl} within ${SERVER_TIMEOUT_MS / 1000} s.`)
}

/** The homepage HTML, and how Next.js served it (x-nextjs-cache: HIT, STALE, MISS…). */
async function homepage() {
  const response = await fetch(url('/'), { cache: 'no-store' })
  if (!response.ok) fail(`GET / returned ${response.status}.`)
  return { html: await response.text(), cache: response.headers.get('x-nextjs-cache') }
}

async function postJson(path, body, token) {
  const response = await fetch(url(path), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `JWT ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })
  const json = await response.json().catch(() => ({}))
  if (!response.ok) {
    // Payload's error messages name fields, never values, so they are safe to print.
    const errors = (json.errors ?? []).map((error) => error.message).join('; ')
    fail(`POST ${path} returned ${response.status}${errors ? `: ${errors}` : ''}.`)
  }
  return json
}

await waitForServer()

// A throwaway account on the throwaway CI database; the password is random and never printed.
const user = {
  email: 'ci-revalidation@example.com',
  password: randomBytes(24).toString('base64url'),
}
await postJson('/api/users/first-register', user)
const { token } = await postJson('/api/users/login', user)
if (!token) fail('signing in returned no token.')

// The page shows the availability as written (the hero, About me and the Contact rows).
const availability = `Revalidation check ${randomWord()}`
const expected = availability
const before = await homepage()
if (before.html.includes(expected)) fail('the homepage already showed the new text.')
// Without a cached static page this check would pass for the wrong reason.
if (!['HIT', 'STALE'].includes(before.cache)) {
  fail(`the homepage was not served from the static cache (x-nextjs-cache: ${before.cache}).`)
}

await postJson(
  '/api/globals/contact-section',
  {
    title: 'Let’s work together',
    email: 'ci@example.com',
    location: 'Central Luzon, Philippines',
    timezone: 'UTC+8',
    availability,
    methods: [{ type: 'availability', label: 'Availability' }],
    _status: 'published',
  },
  token,
)

const deadline = Date.now() + PAGE_TIMEOUT_MS
for (let attempt = 1; Date.now() < deadline; attempt += 1) {
  const after = await homepage()
  if (after.html.includes(expected)) {
    console.log(
      `Before publishing, the homepage came from the static cache (${before.cache}). ` +
        `It showed the published change on request ${attempt} (${after.cache}).`,
    )
    process.exit(0)
  }
  await pause(1000)
}
fail(`the homepage did not show the published change within ${PAGE_TIMEOUT_MS / 1000} s.`)
