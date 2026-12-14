// Decides whether a production release waits for the owner's approval because it would apply
// database migrations. The production build runs Payload's migrations, and Payload applies every
// committed migration that production doesn't have yet. So this compares the commit being
// released with the commit of the last SUCCESSFUL production release, not with the previous
// push: a newer run can carry a migration from an earlier push whose release was cancelled,
// rejected, failed or is still waiting.
//
// deploy-production.yml runs it and reads one output, `approval`. It is `not-required` only when
// the last release was found and no file under src/migrations/ differs from it. Anything else is
// `required`: a manual run, an API error, no successful release, or a git command that fails.
//
// With --check-order, the deploy job runs it first and stops unless this commit is the last
// successful release or newer (see checkReleaseOrder).
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const MIGRATIONS_DIR = 'src/migrations/'
const COMMIT_SHA = /^[0-9a-f]{40}$/

/**
 * The commit of the newest production deployment that succeeded, or null when none did.
 * `getJson(path)` returns the parsed answer to a GitHub REST API GET under this repository.
 */
export async function findLastRelease(getJson) {
  // Newest first. Every release attempt is one deployment, whatever its outcome.
  const deployments = await getJson('/deployments?environment=production&per_page=100')
  if (!Array.isArray(deployments)) throw new Error('the deployments answer is not a list')
  for (const deployment of deployments) {
    const statuses = await getJson(`/deployments/${deployment.id}/statuses?per_page=100`)
    if (!Array.isArray(statuses)) throw new Error('the deployment statuses answer is not a list')
    // Any "success", not only the latest status: a release turns "inactive" once a newer one succeeds.
    if (!statuses.some((status) => status.state === 'success')) continue
    // It becomes a git argument, so only a full commit hash is accepted.
    if (!COMMIT_SHA.test(deployment.sha)) throw new Error('the last release has no valid commit')
    return deployment.sha
  }
  return null
}

/**
 * Whether this release needs the owner's approval.
 * `git(args)` runs git in the checkout and returns its output, or throws when git fails.
 * @param {{ eventName?: string, headSha?: string, getJson: (path: string) => Promise<any>, git: (args: string[]) => string }} options
 * @returns {Promise<{ approval: 'required' | 'not-required', reason: string, base?: string, migrations?: string[] }>}
 */
export async function decideApproval({ eventName, headSha, getJson, git }) {
  const required = (reason, details = {}) => ({ approval: 'required', reason, ...details })
  if (eventName !== 'push') return required('A manual run always waits for the owner.')

  let base
  try {
    base = await findLastRelease(getJson)
  } catch (error) {
    return required(`The earlier production releases could not be read (${error.message}).`)
  }
  if (!base) return required('No successful production release was found to compare with.')

  let migrations
  try {
    // Every difference counts, deletions too: a release newer than this commit (a re-run of an
    // older run) shows its migrations as deleted. An unknown commit makes git fail.
    migrations = git(['diff', '--name-only', base, headSha, '--', MIGRATIONS_DIR])
      .split('\n')
      .filter(Boolean)
  } catch {
    return required(`${headSha} could not be compared with the last release, ${base}.`, { base })
  }
  if (migrations.length > 0) {
    return required(`The database migrations differ from the last release, ${base}:`, {
      base,
      migrations,
    })
  }
  return {
    approval: 'not-required',
    reason: `No database migrations changed since the last release, ${base}.`,
    base,
  }
}

/**
 * Throws unless this commit is the last successful production release or newer, and returns that
 * release's commit. Approved runs and automatic runs reach the deploy job through different
 * queues, so a late approval could otherwise put an older commit live over a newer release.
 * @param {{ headSha?: string, getJson: (path: string) => Promise<any> }} options
 */
export async function checkReleaseOrder({ headSha, getJson }) {
  const base = await findLastRelease(getJson)
  if (!base) throw new Error('no successful production release was found to compare with')
  // "ahead": this commit is newer. "identical": a re-run of the last release itself.
  const { status } = await getJson(`/compare/${base}...${headSha}?per_page=1`)
  if (status !== 'ahead' && status !== 'identical') {
    throw new Error(`${headSha} is not newer than the last release, ${base} (${status})`)
  }
  return base
}

async function main() {
  const env = process.env
  const apiUrl = env.GITHUB_API_URL || 'https://api.github.com'
  const getJson = async (apiPath) => {
    const response = await fetch(`${apiUrl}/repos/${env.GITHUB_REPOSITORY}${apiPath}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: AbortSignal.timeout(30_000),
    })
    if (!response.ok)
      throw new Error(`GET ${apiPath.split('?')[0]} answered HTTP ${response.status}`)
    return response.json()
  }
  if (process.argv[2] === '--check-order') {
    try {
      const base = await checkReleaseOrder({ headSha: env.GITHUB_SHA, getJson })
      console.log(`${env.GITHUB_SHA} is the last production release or newer (${base}).`)
    } catch (error) {
      console.log(`::error::Refusing to release: ${error.message}. Nothing was deployed.`)
      process.exitCode = 1
    }
    return
  }

  const git = (args) =>
    execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const result = await decideApproval({
    eventName: env.GITHUB_EVENT_NAME,
    headSha: env.GITHUB_SHA,
    getJson,
    git,
  })
  const next =
    result.approval === 'required'
      ? 'This release waits for the owner to approve the "production-database" environment.'
      : 'This release continues without waiting for an approval.'
  const files = (result.migrations ?? []).map((file) => `- ${file}`).join('\n')
  console.log([result.reason, files, next].filter(Boolean).join('\n'))
  const summary = ['### Database migrations', result.reason, files, next].filter(Boolean)
  appendFileSync(env.GITHUB_STEP_SUMMARY, `${summary.join('\n\n')}\n`)
  appendFileSync(env.GITHUB_OUTPUT, `approval=${result.approval}\n`)
}

// Runs only when started as a script, not when the tests import it.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main()
}
