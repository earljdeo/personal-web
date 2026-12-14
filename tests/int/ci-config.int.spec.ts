import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DIRECT_CONNECTION_FLAG } from '@/lib/env'

import { evaluateAudit } from '../../.github/scripts/audit-gate.mjs'
import { findHygieneProblems } from '../../.github/scripts/hygiene-check.mjs'
import { checkReleaseOrder, decideApproval } from '../../.github/scripts/release-approval.mjs'

// Vitest runs from the repository root. Line endings are normalized for Windows checkouts.
const readRepoFile = (relativePath: string) =>
  readFileSync(path.resolve(process.cwd(), relativePath), 'utf8').replace(/\r\n/g, '\n')
const readJson = (relativePath: string) => JSON.parse(readRepoFile(relativePath))

// The forbidden text is assembled at runtime so this file passes the hygiene check itself.
const DRIVE = ['C', ':'].join('')
const OTHER_DRIVE = ['D', ':'].join('')
const WORKSPACE = ['AI', 'Workspace'].join('-')
const USER_FOLDER = ['', 'Users', 'someone', 'code'].join('/')

type RepoFile = { path: string; size: number; content: string | null }

const textFile = (path: string, content = 'ok'): RepoFile => ({
  path,
  size: content.length,
  content,
})
// Each blocked file once, even when it breaks several rules.
const blockedPaths = (files: RepoFile[]) => [
  ...new Set(findHygieneProblems(files).errors.map((error) => error.path)),
]

describe('hygiene check', () => {
  it('blocks agent instructions at any depth', () => {
    const paths = ['CLAUDE.md', 'docs/claude.md', 'AGENTS.md', 'src/agents.md', 'CLAUDE.local.md']
    expect(blockedPaths(paths.map((path) => textFile(path)))).toEqual(paths)
  })

  it('blocks env files except .env.example, and the Neon link file', () => {
    const blocked = ['.env', '.env.local', 'apps/site/.env.production', 'test.env', '.neon']
    const files = [...blocked, '.env.example', 'neon.ts'].map((path) => textFile(path))
    expect(blockedPaths(files)).toEqual(blocked)
  })

  it('blocks every PDF, uploads, keys and files over 5 MB', () => {
    const files = [
      { path: 'public/resume.pdf', size: 10, content: null },
      { path: 'docs/Other.PDF', size: 10, content: null },
      { path: 'media/photo.jpg', size: 10, content: null },
      { path: 'certs/site.pem', size: 10, content: 'x' },
      { path: 'video.mp4', size: 6 * 1024 * 1024, content: null },
    ]
    expect(blockedPaths(files)).toEqual(files.map((file) => file.path))
  })

  it('blocks visual comparison screenshots', () => {
    const files = [
      { path: 'tests/visual/__screenshots__/phone-390/home.png', size: 10, content: null },
      {
        path: 'tests/e2e/frontend.e2e.spec.ts-snapshots/home-chromium.png',
        size: 10,
        content: null,
      },
    ]
    expect(blockedPaths(files)).toEqual(files.map((file) => file.path))
    expect(blockedPaths([textFile('tests/visual/visual.spec.ts')])).toEqual([])
  })

  it('blocks local machine paths and workspace references in file contents', () => {
    const files = [
      textFile('a.ts', `const dir = '${DRIVE}/Users/someone/project'`),
      textFile('b.md', `See ${DRIVE}\\Users\\someone\\notes`),
      textFile('c.json', `{ "path": "${DRIVE}\\\\Users\\\\someone" }`),
      textFile('d.md', `Saved in ${OTHER_DRIVE}/${WORKSPACE}/Projects`),
      textFile('e.md', `Notes from the ${WORKSPACE.toLowerCase()} folder`),
      textFile('f.sh', `cd ${USER_FOLDER}`),
    ]
    expect(blockedPaths(files)).toEqual(files.map((file) => file.path))
  })

  it('blocks drive paths after a slash or a colon, such as file URLs', () => {
    const files = [
      textFile('a.md', `Open file:///${DRIVE}/Users/someone/site/index.html`),
      textFile('b.ts', `const url = 'file:///${OTHER_DRIVE.toLowerCase()}/projects/site'`),
      textFile('c.txt', `path:${DRIVE}\\Users\\someone`),
      textFile('d.json', `{ "url": "file:${DRIVE}/temp/x" }`),
      textFile('e.md', `See file://${USER_FOLDER}/notes.md`),
    ]
    expect(blockedPaths(files)).toEqual(files.map((file) => file.path))
  })

  it('allows ordinary code, URLs and relative paths', () => {
    const files = [
      textFile('a.ts', "fetch('https://example.com/api'); import x from './x'"),
      textFile('b.css', 'background: url(data:image/png;base64,AAAA);'),
      textFile('c.json', '{ "time": "12:30", "ratio": "a:b" }'),
      textFile('README.md', 'Run `npm run dev` and open http://localhost:3000'),
      textFile('d.md', 'Links: http://x.io/a, https://example.com/b, s3://bucket/key, ws://h/'),
      textFile('e.ts', "const api = 'https://example.com/api/users/1/'; mailto:hi@example.com"),
    ]
    expect(findHygieneProblems(files).errors).toEqual([])
  })

  it('blocks npm tokens in .npmrc', () => {
    const file = textFile('.npmrc', '//registry.npmjs.org/:_authToken=abc')
    expect(blockedPaths([file])).toEqual(['.npmrc'])
    expect(blockedPaths([textFile('.npmrc', 'legacy-peer-deps=true')])).toEqual([])
  })

  it('reports a private extra pattern by file name only', () => {
    const { errors } = findHygieneProblems([textFile('notes.md', 'Secret Project Falcon')], {
      extraPattern: 'project falcon',
    })
    expect(errors).toEqual([
      { path: 'notes.md', message: 'Contains a name listed in HYGIENE_EXTRA_PATTERN.' },
    ])
  })

  it('only warns about images', () => {
    const result = findHygieneProblems([{ path: 'public/logo.png', size: 10, content: null }])
    expect(result.errors).toEqual([])
    expect(result.warnings).toHaveLength(1)
  })
})

describe('npm audit gate', () => {
  const advisory = (id: string, severity: string) => ({
    via: [
      {
        source: 1,
        name: 'some-package',
        title: 'Something bad',
        url: `https://github.com/advisories/${id}`,
        severity,
      },
    ],
  })
  const report = {
    vulnerabilities: {
      a: advisory('GHSA-aaaa-aaaa-aaaa', 'high'),
      b: advisory('GHSA-bbbb-bbbb-bbbb', 'critical'),
      c: advisory('GHSA-cccc-cccc-cccc', 'moderate'),
      d: { via: ['a'] },
    },
  }
  const entry = (id: string, expires = '2027-01-31') => ({ id, reason: 'Reviewed.', expires })
  const today = '2026-11-30'

  it('passes when every high or critical advisory is accepted and not expired', () => {
    const allowlist = { advisories: [entry('GHSA-aaaa-aaaa-aaaa'), entry('GHSA-bbbb-bbbb-bbbb')] }
    const result = evaluateAudit({ report, allowlist, today })
    expect(result.errors).toEqual([])
    expect(result.warnings).toHaveLength(2)
  })

  it('fails on a new advisory that is not in the allowlist', () => {
    const allowlist = { advisories: [entry('GHSA-aaaa-aaaa-aaaa')] }
    const { errors } = evaluateAudit({ report, allowlist, today })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('GHSA-bbbb-bbbb-bbbb')
  })

  it('fails once an accepted advisory expires, or has no expiry date', () => {
    const expired = evaluateAudit({
      report,
      allowlist: {
        advisories: [entry('GHSA-aaaa-aaaa-aaaa', '2026-11-29'), entry('GHSA-bbbb-bbbb-bbbb')],
      },
      today,
    })
    expect(expired.errors).toEqual([expect.stringContaining('expired on 2026-11-29')])

    const noDate = evaluateAudit({
      report,
      allowlist: {
        advisories: [{ id: 'GHSA-aaaa-aaaa-aaaa', reason: 'x' }, entry('GHSA-bbbb-bbbb-bbbb')],
      },
      today,
    })
    expect(noDate.errors).toHaveLength(1)
  })

  it('still accepts an entry on its expiry day', () => {
    const allowlist = {
      advisories: [entry('GHSA-aaaa-aaaa-aaaa', today), entry('GHSA-bbbb-bbbb-bbbb', today)],
    }
    expect(evaluateAudit({ report, allowlist, today }).errors).toEqual([])
  })

  it('fails when npm audit itself fails', () => {
    const result = evaluateAudit({
      report: { error: { code: 'ENOTFOUND', summary: 'network down' } },
      allowlist: { advisories: [] },
      today,
    })
    expect(result.errors).toEqual(['npm audit could not run: network down'])
  })

  it('suggests removing entries that npm audit no longer reports', () => {
    const allowlist = {
      advisories: [entry('GHSA-aaaa-aaaa-aaaa'), entry('GHSA-bbbb-bbbb-bbbb'), entry('GHSA-old')],
    }
    expect(evaluateAudit({ report, allowlist, today }).notices).toEqual([
      expect.stringContaining('GHSA-old'),
    ])
  })

  it('has an approved allowlist that matches the dependency review in CI', () => {
    const { advisories } = readJson('.github/audit-allowlist.json')
    const ids = advisories.map((item: { id: string }) => item.id).sort()
    expect(ids).toEqual(['GHSA-834v-8h66-3h79', 'GHSA-c8p4-j97h-3vg8'])
    for (const item of advisories) {
      expect(item).toMatchObject({ expires: '2027-01-31', reason: expect.any(String) })
    }

    const ciAllowed = readRepoFile('.github/workflows/ci.yml')
      .match(/allow-ghsas:\s*(.+)/)?.[1]
      .split(',')
      .map((id) => id.trim())
      .sort()
    expect(ciAllowed).toEqual(ids)
  })
})

describe('deployment settings', () => {
  const pkg = readJson('package.json')
  const vercel = readJson('vercel.json')
  const directFlag = `${DIRECT_CONNECTION_FLAG.name}=${DIRECT_CONNECTION_FLAG.value}`

  it('runs migrations over the direct database connection', () => {
    expect(pkg.scripts.migrate).toContain(directFlag)
    expect(pkg.scripts.migrate).toMatch(/payload migrate$/)
  })

  it('keeps the production server and build on the pooled connection', () => {
    for (const name of ['build', 'start', 'dev']) {
      expect(pkg.scripts[name]).not.toContain(DIRECT_CONNECTION_FLAG.name)
    }
  })

  it('migrates before building on Vercel, in Singapore, without automatic production deploys', () => {
    expect(vercel.buildCommand).toMatch(/npm run migrate && npm run build$/)
    expect(vercel.regions).toEqual(['sin1'])
    expect(vercel.git.deploymentEnabled.main).toBe(false)
  })

  it('pins Node.js 24 and fits the build into Vercel’s build machine', () => {
    expect(pkg.engines).toEqual({ node: '24.x' })
    expect(readRepoFile('.nvmrc').trim()).toBe('24')
    expect(pkg.scripts.build).toContain('--max-old-space-size=6144')
  })
})

describe('Dependabot', () => {
  const pkg = readJson('package.json')
  const npmUpdates = readRepoFile('.github/dependabot.yml')
    .split(/^ {2}- package-ecosystem: /m)
    .find((block) => block.startsWith('npm\n'))
  const ignoredMajors = [
    ...(npmUpdates ?? '').matchAll(
      /- dependency-name: '([^']+)'\n\s+update-types: \['version-update:semver-major'\]/g,
    ),
  ].map((match) => match[1])

  it('leaves major updates of TypeScript, Node.js types, Payload’s peers, Bootstrap and Sass to manual upgrades', () => {
    expect(ignoredMajors.sort()).toEqual(
      [
        '@types/node',
        'bootstrap',
        'eslint-config-next',
        'graphql',
        'next',
        'react',
        'react-dom',
        'sass',
        'typescript',
      ].sort(),
    )
  })

  it('only ignores packages the site actually depends on', () => {
    for (const name of ignoredMajors) {
      expect(pkg.dependencies[name] ?? pkg.devDependencies[name], name).toBeDefined()
    }
  })

  it('looks for version updates once every two months (Manila time) in every ecosystem', () => {
    const ecosystems = readRepoFile('.github/dependabot.yml')
      .split(/^ {2}- package-ecosystem: /m)
      .slice(1)
    expect(ecosystems.length).toBeGreaterThan(0)
    for (const block of ecosystems) {
      expect(block, block.slice(0, block.indexOf('\n'))).toContain(
        "    schedule:\n      interval: cron\n      cronjob: '0 9 1 */2 *'\n      timezone: Asia/Manila\n",
      )
    }
  })
})

describe('production deploy workflow', () => {
  type Step = { name: string; raw: string; text: string }

  // Every step of the deploy job, split on its "- name:" line. `text` leaves out comment lines.
  const steps: Step[] = readRepoFile('.github/workflows/deploy-production.yml')
    .split(/^ {6}- name: /m)
    .slice(1)
    .map((raw) => ({
      name: raw.slice(0, raw.indexOf('\n')).trim(),
      raw,
      text: raw
        .split('\n')
        .filter((line) => !/^\s*#/.test(line))
        .join('\n'),
    }))
  const stepIndex = (name: string) => steps.findIndex((step) => step.name === name)
  const stepNamed = (name: string) => steps[stepIndex(name)]
  const runsVercelCli = (step: Step) => /^\s*[^#\n]*\bvercel [a-z]/m.test(step.text)
  // Steps that send the token: the Vercel CLI reads VERCEL_TOKEN, and so do the API helpers.
  const usesToken = (step: Step) => runsVercelCli(step) || step.text.includes('vercel-api.sh')

  /** The step's `run: |` script, without its YAML indentation. */
  const runScript = (step: Step) => {
    const lines = step.raw.split('\n')
    const start = lines.findIndex((line) => /^\s+run: \|$/.test(line))
    const body: string[] = []
    for (const line of lines.slice(start + 1)) {
      if (line.trim() !== '' && !line.startsWith(' '.repeat(10))) break
      body.push(line.slice(10))
    }
    return body.join('\n').trim() + '\n'
  }

  const prepareStep = steps[stepIndex('Prepare the Vercel token')]

  it('reads the VERCEL_TOKEN secret in one step only, after the CLI install, before any deploy', () => {
    expect(prepareStep).toBeDefined()
    const readers = steps.filter((step) => step.text.includes('secrets.VERCEL_TOKEN'))
    expect(readers.map((step) => step.name)).toEqual([prepareStep.name])

    const tokenSteps = steps.filter(usesToken)
    expect(tokenSteps.map((step) => step.name)).toEqual([
      'Build on Vercel (migrations, then next build), not live yet',
      'Make it live',
      'Smoke test the live site',
    ])
    expect(stepIndex(prepareStep.name)).toBeGreaterThan(stepIndex('Install the Vercel CLI'))
    for (const step of tokenSteps) {
      expect(stepIndex(step.name)).toBeGreaterThan(stepIndex(prepareStep.name))
      // A step-level VERCEL_TOKEN would replace the cleaned value with the raw secret.
      expect(step.text, step.name).not.toMatch(/^\s+VERCEL_TOKEN:/m)
    }
  })

  it('uses the Vercel CLI only to build, and promotes through the REST API', () => {
    // `vercel promote` first looks up the user (GET /v2/user). The project-scoped deploy token
    // gets "User not found" (404) there, so the CLI fails before it promotes anything.
    expect(steps.filter(runsVercelCli).map((step) => step.name)).toEqual([
      'Build on Vercel (migrations, then next build), not live yet',
    ])
    const promote = stepNamed('Make it live')
    expect(promote.text).toMatch(
      /vercel_api POST "\/v10\/projects\/\$\{VERCEL_PROJECT_ID\}\/promote\//,
    )
    // A manual run can still build without making the new version live.
    expect(promote.text).toContain("if: github.event_name == 'push' || inputs.promote")
    expect(stepNamed('Smoke test the live site').text).toContain(
      "if: steps.promote.outcome == 'success'",
    )
  })

  it('passes the token to curl on stdin only, never as a command-line argument', () => {
    const helpers = readRepoFile('.github/scripts/vercel-api.sh')
    expect(helpers).toContain(`printf 'Authorization: Bearer %s\\n' "$VERCEL_TOKEN" |`)
    expect(helpers).toContain('--header @-')
    expect(helpers.match(/\$\{?VERCEL_TOKEN\b/g)).toHaveLength(1)
    for (const step of steps) {
      expect(step.text, step.name).not.toMatch(/Authorization|\$\{?VERCEL_TOKEN\b/)
    }
  })

  it('keeps Vercel’s output out of every public Actions log: files only, never an artifact', () => {
    // `vercel deploy` streams Vercel's whole remote build log. Every workflow log is public.
    const workflowDir = '.github/workflows'
    const cliCalls = readdirSync(path.resolve(process.cwd(), workflowDir))
      .filter((file) => /\.ya?ml$/.test(file))
      .flatMap((file) =>
        readRepoFile(`${workflowDir}/${file}`)
          .split('\n')
          .filter((line) => !/^\s*#/.test(line))
          // The CLI in command position, not text that only mentions it, such as an echo.
          .filter((line) => /(^|[;&|(]|\$\()\s*vercel\s+[a-z]/.test(line))
          .map((line) => ({ file, line: line.trim() })),
      )
    expect(cliCalls.map((call) => call.file)).toEqual(['deploy-production.yml'])
    for (const { line } of cliCalls) {
      // Both stdout and stderr go to files.
      expect(line).toMatch(/\s>\s*"[^"]+"\s+2>\s*"[^"]+"/)
    }
    // Anyone can download a public repository's artifacts.
    expect(readRepoFile(`${workflowDir}/deploy-production.yml`)).not.toContain('upload-artifact')
  })

  // GitHub runs the step with bash. CI (Linux) always has it; on Windows it needs Git Bash on PATH.
  const bashProbe = spawnSync('bash', ['-c', 'printf %s "$BASH_PROBE"'], {
    env: { ...process.env, BASH_PROBE: 'ok' },
    encoding: 'utf8',
  })
  const canRunBash = process.platform !== 'win32' || bashProbe.stdout === 'ok'
  // Forward slashes, so Git Bash on Windows accepts the paths as well.
  const toBashPath = (file: string) => file.replace(/\\/g, '/')

  describe.skipIf(!canRunBash)('token clean-up', () => {
    let tempDir = ''
    beforeAll(() => {
      tempDir = mkdtempSync(path.join(os.tmpdir(), 'deploy-token-'))
    })
    afterAll(() => rmSync(tempDir, { recursive: true, force: true }))

    let runCount = 0
    const runPrepareStep = (rawToken: string) => {
      runCount += 1
      const scriptFile = path.join(tempDir, `prepare-${runCount}.sh`)
      const githubEnvFile = path.join(tempDir, `github-env-${runCount}`)
      writeFileSync(scriptFile, runScript(prepareStep))
      writeFileSync(githubEnvFile, '')
      // The same flags GitHub uses for `shell: bash`.
      const result = spawnSync(
        'bash',
        ['--noprofile', '--norc', '-eo', 'pipefail', toBashPath(scriptFile)],
        {
          env: {
            ...process.env,
            RAW_VERCEL_TOKEN: rawToken,
            GITHUB_ENV: toBashPath(githubEnvFile),
          },
          encoding: 'utf8',
        },
      )
      return {
        status: result.status,
        stdout: result.stdout,
        stderr: result.stderr,
        githubEnv: readFileSync(githubEnvFile, 'utf8'),
      }
    }

    it.each([
      ['a trailing newline', 'tok_123ABC\n'],
      ['Windows line endings', 'tok_123ABC\r\n'],
      ['spaces and tabs around it', ' \ttok_123ABC \t'],
      ['whitespace inside it', 'tok_123\nABC \r\n'],
    ])('removes %s, masks the result and passes only the clean token on', (_, rawToken) => {
      const { status, stdout, stderr, githubEnv } = runPrepareStep(rawToken)
      expect(status).toBe(0)
      // The mask is the only output, so the token is never printed in readable form.
      expect(stdout).toBe('::add-mask::tok_123ABC\n')
      expect(stderr).toBe('')
      expect(githubEnv).toBe('VERCEL_TOKEN=tok_123ABC\n')
    })

    it.each([
      ['empty', ''],
      ['only whitespace', ' \r\n\t\n'],
    ])('stops with a clear error when the secret is %s', (_, rawToken) => {
      const { status, stdout, githubEnv } = runPrepareStep(rawToken)
      expect(status).not.toBe(0)
      expect(stdout).toMatch(/^::error::The VERCEL_TOKEN secret is empty/)
      expect(stdout).not.toContain('::add-mask::')
      expect(githubEnv).toBe('')
    })
  })

  describe.skipIf(!canRunBash)('running the deploy steps (fake Vercel CLI and API)', () => {
    const TOKEN = 'tok_123ABC'
    const TEAM = 'team_TEST'
    const PROJECT = 'prj_TEST'
    const NEW_ID = 'dpl_NEW'
    const SITE_HOST = 'site.example.vercel.app'
    const BUILT_HOST = 'site-new.vercel.app'

    // Requests as the fake curl records them: the method, then the URL without "https://".
    const DEPLOYMENT = `GET api.vercel.com/v13/deployments/${BUILT_HOST}?teamId=${TEAM}`
    const PROMOTE = `POST api.vercel.com/v10/projects/${PROJECT}/promote/${NEW_ID}?teamId=${TEAM}`
    const ALIASES = `GET api.vercel.com/v2/deployments/${NEW_ID}/aliases?teamId=${TEAM}`
    const PROMOTION_STATUS = `GET api.vercel.com/v9/projects/${PROJECT}?teamId=${TEAM}&rollbackInfo=true`
    const page = (pathname: string) => `GET ${SITE_HOST}${pathname}`

    type Answer = [status: number, body: unknown]
    const readyDeployment = {
      id: NEW_ID,
      readyState: 'READY',
      target: 'production',
      projectId: PROJECT,
    }
    const aliasList = (...hosts: string[]) => ({ aliases: hosts.map((alias) => ({ alias })) })
    const promotion = (jobStatus: string) => ({
      lastAliasRequest: { toDeploymentId: NEW_ID, jobStatus, type: 'promote' },
    })

    let tempDir = ''
    beforeAll(() => {
      tempDir = mkdtempSync(path.join(os.tmpdir(), 'deploy-promote-'))
    })
    afterAll(() => rmSync(tempDir, { recursive: true, force: true }))

    /** What the fake Vercel CLI in tests/helpers/fake-vercel.sh prints, and its exit status. */
    type FakeCli = { stdout?: string; stderr?: string; exit?: number }

    let runCount = 0
    /**
     * Runs one step's script against the fake API in tests/helpers/fake-curl.sh and the fake
     * Vercel CLI in tests/helpers/fake-vercel.sh.
     */
    const runStep = (
      stepName: string,
      answers: Record<string, Answer[]>,
      extraEnv: Record<string, string> = {},
      cli: FakeCli = {},
    ) => {
      runCount += 1
      const runDir = path.join(tempDir, `run-${runCount}`)
      const apiDir = path.join(runDir, 'api')
      const cliDir = path.join(runDir, 'vercel-cli')
      const runnerTemp = path.join(runDir, 'runner-temp')
      for (const dir of [apiDir, cliDir, runnerTemp]) mkdirSync(dir, { recursive: true })
      if (cli.stdout !== undefined) writeFileSync(path.join(cliDir, 'stdout'), cli.stdout)
      if (cli.stderr !== undefined) writeFileSync(path.join(cliDir, 'stderr'), cli.stderr)
      if (cli.exit !== undefined) writeFileSync(path.join(cliDir, 'exit'), String(cli.exit))
      // One file per answer, named the way the fake looks it up. The last answer repeats.
      for (const [request, list] of Object.entries(answers)) {
        const [method, url] = request.split(' ')
        const name = `${method}_${url.replace(/\?.*$/, '').replace(/\//g, '_')}`
        list.forEach(([status, body], index) => {
          const text = `${status}\n${typeof body === 'string' ? body : JSON.stringify(body)}`
          writeFileSync(path.join(apiDir, `${name}.${index + 1}`), text)
          if (index === list.length - 1) writeFileSync(path.join(apiDir, name), text)
        })
      }
      const scriptFile = path.join(runDir, 'step.sh')
      const outputFile = path.join(runDir, 'github-output')
      const summaryFile = path.join(runDir, 'step-summary')
      writeFileSync(
        scriptFile,
        'source tests/helpers/fake-curl.sh\nsource tests/helpers/fake-vercel.sh\n' +
          runScript(stepNamed(stepName)),
      )
      writeFileSync(outputFile, '')
      writeFileSync(summaryFile, '')
      // The deploy job sets no `shell`, so GitHub runs these steps with `bash -e`.
      const result = spawnSync('bash', ['--noprofile', '--norc', '-e', toBashPath(scriptFile)], {
        env: {
          ...process.env,
          VERCEL_TOKEN: TOKEN,
          VERCEL_ORG_ID: TEAM,
          VERCEL_PROJECT_ID: PROJECT,
          DEPLOYMENT_URL: `https://${BUILT_HOST}`,
          PRODUCTION_URL: `https://${SITE_HOST}`,
          DEPLOYMENT_ID: NEW_ID,
          GITHUB_OUTPUT: toBashPath(outputFile),
          GITHUB_STEP_SUMMARY: toBashPath(summaryFile),
          RUNNER_TEMP: toBashPath(runnerTemp),
          FAKE_API: toBashPath(apiDir),
          FAKE_VERCEL: toBashPath(cliDir),
          // No waiting between checks, and at most 3 of them.
          PROMOTE_POLL_SECONDS: '0',
          PROMOTE_MAX_POLLS: '3',
          ...extraEnv,
        },
        encoding: 'utf8',
      })
      const readOrEmpty = (file: string) => {
        try {
          return readFileSync(file, 'utf8')
        } catch {
          return ''
        }
      }
      const record = (file: string) => readOrEmpty(path.join(apiDir, file))
      return {
        status: result.status,
        stdout: result.stdout,
        stderr: result.stderr,
        outputs: readFileSync(outputFile, 'utf8'),
        summary: readFileSync(summaryFile, 'utf8'),
        calls: record('calls').split('\n').filter(Boolean),
        argv: record('argv'),
        headers: record('headers').split('\n').filter(Boolean),
        cliArgv: readOrEmpty(path.join(cliDir, 'argv')),
        runnerTempFile: (name: string) => readOrEmpty(path.join(runnerTemp, name)),
      }
    }

    /** The token went to `apiCalls` API calls as a header on stdin, and nowhere else. */
    const expectTokenOnlyInHeaders = (run: ReturnType<typeof runStep>, apiCalls: number) => {
      expect(run.headers).toEqual(Array(apiCalls).fill(`Authorization: Bearer ${TOKEN}`))
      expect(run.argv).not.toContain(TOKEN)
      expect(run.stdout + run.stderr).not.toContain(TOKEN)
    }

    describe('building on Vercel', () => {
      const runBuild = (cli: FakeCli) =>
        runStep('Build on Vercel (migrations, then next build), not live yet', {}, {}, cli)

      const BUILD_ID = 'AbC123dEf456GhI789jKl012MnOp'
      const BUILT_URL = `https://${BUILT_HOST}`
      // Lines like the ones `vercel deploy` streams on stderr: its progress, then Vercel's remote
      // build log. None of them may reach the public log.
      const BUILD_LOG = [
        'Vercel CLI 68.0.0',
        'Retrieving project…',
        `Deploying ${TEAM}/personal-web`,
        `  Inspect         https://vercel.com/team-slug/personal-web/${BUILD_ID}`,
        `▲ Production      ${BUILT_URL}`,
        'Building…',
        'Running build in Washington, D.C., USA (East) – iad1',
        '[12:22:28] INFO: Reading migration files from /vercel/path0/src/migrations',
        'FAKE BUILD LOG LINE: nothing from here may be public',
        '::warning::A workflow command printed during the build',
        'Route (app)                 Revalidate  Expire',
      ]
      const lines = (...items: string[]) => items.map((item) => `${item}\n`).join('')

      type BuildRun = ReturnType<typeof runBuild>
      /** No line of Vercel's output is in the step's log, its error output or the summary. */
      const expectNoVercelOutput = (run: BuildRun, output: string[]) => {
        for (const line of output.map((item) => item.trim()).filter(Boolean)) {
          expect(run.stdout, line).not.toContain(line)
          expect(run.stderr, line).not.toContain(line)
          expect(run.summary, line).not.toContain(line)
        }
      }

      it('passes the URL on, and keeps the build log in a private file', () => {
        const run = runBuild({ stdout: lines(BUILT_URL), stderr: lines(...BUILD_LOG) })
        expect(run.stderr).toBe('')
        expect(run.status).toBe(0)
        // The CLI reads the token from VERCEL_TOKEN, so it is not on the command line.
        expect(run.cliArgv).toBe('deploy --prod --skip-domain --yes\n')
        // Exactly what "Make it live" reads.
        expect(run.outputs).toBe(`url=${BUILT_URL}\n`)
        expect(run.stdout).toBe(
          lines(
            `Vercel built the new deployment (not live yet): ${BUILT_URL}`,
            'Its build log is private: open the deployment in the Vercel dashboard.',
          ),
        )
        expect(run.summary).toBe(
          lines(`Staged deployment (opens only with a Vercel login): ${BUILT_URL}`),
        )
        expectNoVercelOutput(run, BUILD_LOG)
        // Captured on the runner (GitHub empties RUNNER_TEMP after the job), never printed.
        expect(run.runnerTempFile('vercel-deploy-log.txt')).toBe(lines(...BUILD_LOG))
      })

      it.each([
        ['plain', BUILD_LOG],
        // The CLI may color its output; the ID is still found.
        [
          'colored',
          BUILD_LOG.map((line) =>
            line.includes('Inspect') ? `\x1b[2K\x1b[G${line}\x1b[0m` : line,
          ),
        ],
      ])(
        'fails a broken build without printing its log, naming the deployment (%s output)',
        (_, buildLog) => {
          const output = [...buildLog, 'Error: Command "npm run build" exited with 1']
          const run = runBuild({ stderr: lines(...output), exit: 1 })
          expect(run.status).toBe(1)
          expect(run.stderr).toBe('')
          expect(run.outputs).toBe('')
          expect(run.stdout).toBe(
            lines(
              '::error::vercel deploy failed (exit code 1). Nothing was made live.',
              "Vercel's output, including its build log, is not shown here because this log is public.",
              `Deployment: dpl_${BUILD_ID}`,
              'To read its build log, sign in to Vercel, then either open this deployment in the',
              'dashboard (personal-web > Deployments) or run on your own computer:',
              `  vercel inspect dpl_${BUILD_ID} --logs`,
            ),
          )
          expect(run.summary).toBe(
            lines(
              `Vercel build failed (exit code 1), deployment dpl_${BUILD_ID}. ` +
                'Its build log is private: see the Vercel dashboard.',
            ),
          )
          expectNoVercelOutput(run, output)
          expect(run.runnerTempFile('vercel-deploy-log.txt')).toBe(lines(...output))
        },
      )

      it('fails with a short message when Vercel stops before creating a deployment', () => {
        const output = [
          'Vercel CLI 68.0.0',
          'Error: You defined "--token", but its contents are invalid. Must not contain: "\\n"',
          'Learn More: https://err.sh/vercel/invalid-token-value',
        ]
        const run = runBuild({ stderr: lines(...output), exit: 2 })
        expect(run.status).toBe(1)
        expect(run.stderr).toBe('')
        expect(run.outputs).toBe('')
        expect(run.stdout).toContain('::error::vercel deploy failed (exit code 2).')
        expect(run.stdout).toContain("Vercel's output names no deployment")
        expect(run.stdout).toContain('Check that the VERCEL_TOKEN secret is valid and not expired')
        expect(run.stdout + run.summary).not.toContain('dpl_')
        expect(run.summary).toBe(
          lines(
            'Vercel build failed (exit code 2). Its build log is private: see the Vercel dashboard.',
          ),
        )
        expectNoVercelOutput(run, output)
      })

      it.each([
        ['nothing', ''],
        ['no URL', lines('Building…')],
        ['more than the URL', lines(BUILT_URL, 'FAKE STDOUT LINE: not public either')],
      ])('fails when vercel deploy succeeds but prints %s on stdout', (_, stdout) => {
        const run = runBuild({ stdout, stderr: lines(...BUILD_LOG) })
        expect(run.status).toBe(1)
        expect(run.outputs).toBe('')
        expect(run.stdout).toContain(
          '::error::vercel deploy did not return a deployment URL. Nothing was made live.',
        )
        expect(run.stdout).toContain(`Deployment: dpl_${BUILD_ID}`)
        // The URL alone is fine to show; any other stdout line is not.
        const otherStdout = stdout.split('\n').filter((line) => line !== BUILT_URL)
        expectNoVercelOutput(run, [...BUILD_LOG, ...otherStdout])
      })
    })

    it('promotes the new deployment, then waits until the production domain points at it', () => {
      const run = runStep('Make it live', {
        [DEPLOYMENT]: [[200, readyDeployment]],
        [PROMOTE]: [[201, '']],
        [ALIASES]: [
          [200, aliasList()],
          [200, aliasList('site-team.vercel.app', SITE_HOST)],
        ],
        [PROMOTION_STATUS]: [[200, promotion('in-progress')]],
      })
      expect(run.stderr).toBe('')
      expect(run.status).toBe(0)
      // Only deployment and project endpoints: never GET /v2/user, which this token can't read.
      expect(run.calls).toEqual([DEPLOYMENT, PROMOTE, ALIASES, PROMOTION_STATUS, ALIASES])
      expect(run.outputs).toBe(`deployment_id=${NEW_ID}\nrequested=true\n`)
      expect(run.stdout).toContain(`Waiting for ${SITE_HOST} (1/3), promotion status: in-progress`)
      expect(run.stdout).toContain(`Live: ${SITE_HOST} now points at ${NEW_ID}.`)
      expectTokenOnlyInHeaders(run, 5)
    })

    it.each([
      ['still building', { ...readyDeployment, readyState: 'BUILDING' }],
      ['a preview', { ...readyDeployment, target: null }],
      ['from another project', { ...readyDeployment, projectId: 'prj_OTHER' }],
    ])('promotes nothing when the new deployment is %s', (_, deployment) => {
      const run = runStep('Make it live', { [DEPLOYMENT]: [[200, deployment]] })
      expect(run.status).not.toBe(0)
      expect(run.stdout).toContain(
        '::error::The new deployment is not a ready production deployment of this project',
      )
      expect(run.calls).toEqual([DEPLOYMENT])
      expect(run.outputs).toBe('')
    })

    it('stops with Vercel’s error message when the promotion is refused', () => {
      const run = runStep('Make it live', {
        [DEPLOYMENT]: [[200, readyDeployment]],
        [PROMOTE]: [[403, { error: { code: 'forbidden', message: 'Not allowed.' } }]],
      })
      expect(run.status).not.toBe(0)
      expect(run.stderr).toContain(
        `::error::Vercel API POST /v10/projects/${PROJECT}/promote/${NEW_ID} failed: ` +
          '{"error":{"code":"forbidden","message":"Not allowed."}}',
      )
      expect(run.calls).toEqual([DEPLOYMENT, PROMOTE])
      // No "requested=true", so the failure summary says the old version is still live.
      expect(run.outputs).toBe(`deployment_id=${NEW_ID}\n`)
      expectTokenOnlyInHeaders(run, 2)
    })

    it('stops early when Vercel reports that the promotion failed', () => {
      const run = runStep('Make it live', {
        [DEPLOYMENT]: [[200, readyDeployment]],
        [PROMOTE]: [[201, '']],
        [ALIASES]: [[200, aliasList()]],
        [PROMOTION_STATUS]: [[200, promotion('failed')]],
      })
      expect(run.status).not.toBe(0)
      expect(run.stdout).toContain(
        `::error::Vercel could not point the production domains at ${NEW_ID}.`,
      )
      expect(run.calls).toEqual([DEPLOYMENT, PROMOTE, ALIASES, PROMOTION_STATUS])
      expect(run.outputs).toBe(`deployment_id=${NEW_ID}\nrequested=true\n`)
    })

    it('gives up when the production domain never points at the new deployment', () => {
      const run = runStep('Make it live', {
        [DEPLOYMENT]: [[200, readyDeployment]],
        [PROMOTE]: [[201, '']],
        [ALIASES]: [[200, aliasList('site-team.vercel.app')]],
        [PROMOTION_STATUS]: [[200, promotion('in-progress')]],
      })
      expect(run.status).not.toBe(0)
      expect(run.stdout).toContain(`::error::${SITE_HOST} still does not point at ${NEW_ID}.`)
      expect(run.calls.filter((call) => call === ALIASES)).toHaveLength(3)
    })

    it('smoke test passes when the domain serves the new deployment and its pages load', () => {
      const run = runStep('Smoke test the live site', {
        [ALIASES]: [[200, aliasList(SITE_HOST)]],
        [page('/')]: [[200, '']],
        [page('/admin/login')]: [[200, '']],
      })
      expect(run.stderr).toBe('')
      expect(run.status).toBe(0)
      expect(run.calls).toEqual([ALIASES, page('/'), page('/admin/login')])
      expect(run.stdout).toContain(`${SITE_HOST} is served by the new deployment ${NEW_ID}.`)
      expectTokenOnlyInHeaders(run, 1)
    })

    it('smoke test fails while the domain still serves an older deployment', () => {
      const run = runStep('Smoke test the live site', {
        [ALIASES]: [[200, aliasList('site-team.vercel.app')]],
        [page('/')]: [[200, '']],
        [page('/admin/login')]: [[200, '']],
      })
      expect(run.status).not.toBe(0)
      expect(run.stdout).toContain(
        `::error::${SITE_HOST} does not point at the new deployment ${NEW_ID}.`,
      )
      expect(run.calls).toEqual([ALIASES])
    })

    it('smoke test fails when a page does not load', () => {
      const run = runStep('Smoke test the live site', {
        [ALIASES]: [[200, aliasList(SITE_HOST)]],
        [page('/')]: [[200, '']],
        [page('/admin/login')]: [[500, '']],
      })
      expect(run.status).not.toBe(0)
      expect(run.stdout).toContain('::error::Smoke test failed for /admin/login (HTTP 500).')
    })

    it.each([
      ['true', 'Vercel accepted the promotion, so the new version may be live.'],
      ['', 'the previous version is still live. Nothing to roll back.'],
    ])('explains what to do after a failure (promotion requested: "%s")', (requested, advice) => {
      const run = runStep('What to do next if this failed', {}, { PROMOTE_REQUESTED: requested })
      expect(run.status).toBe(0)
      expect(run.summary).toContain(advice)
      expect(run.summary).toContain('A rollback does not undo database migrations.')
    })
  })
})

describe('release approval for database migrations', () => {
  // A real git history in a temporary folder; only the GitHub API is fake.
  let repo = ''
  const commits: Record<string, string> = {}
  const runGit = (args: string[]) =>
    execFileSync('git', ['-C', repo, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  const commit = (name: string, files: Record<string, string>) => {
    for (const [file, content] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(repo, file)), { recursive: true })
      writeFileSync(path.join(repo, file), content)
    }
    runGit(['add', '--all'])
    // CI runners have no git identity, and a developer's config may sign commits.
    runGit([
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '--quiet',
      '--message',
      name,
    ])
    commits[name] = runGit(['rev-parse', 'HEAD']).trim()
  }

  beforeAll(() => {
    repo = mkdtempSync(path.join(os.tmpdir(), 'release-approval-'))
    runGit(['init', '--quiet'])
    commit('released', {
      'src/migrations/index.ts': 'initial',
      'src/migrations/20261130_initial.ts': 'up',
      'src/page.ts': 'v1',
    })
    commit('codeOnly', { 'src/page.ts': 'v2' })
    commit('addsMigration', {
      'src/migrations/index.ts': 'initial, new',
      'src/migrations/20261214_new.ts': 'up',
    })
    commit('afterMigration', { 'src/page.ts': 'v3' })
    commit('editsMigration', { 'src/migrations/20261130_initial.ts': 'up, changed' })
  })
  afterAll(() => rmSync(repo, { recursive: true, force: true }))

  // Production deployments as the GitHub API lists them: newest first, each with its statuses
  // newest first. A release turns "inactive" once a newer one succeeds.
  type Deployment = { id: number; sha: string; states: string[] }
  const released = (id: number, sha: string): Deployment => ({
    id,
    sha,
    states: ['success', 'in_progress', 'queued', 'waiting'],
  })
  const replaced = (id: number, sha: string): Deployment => ({
    id,
    sha,
    states: ['inactive', 'success', 'in_progress', 'queued', 'waiting'],
  })
  const notReleased = (id: number, sha: string, state: string): Deployment => ({
    id,
    sha,
    states: [state, 'waiting'],
  })
  const LIST = '/deployments?environment=production&per_page=100'
  const statusesOf = (id: number) => `/deployments/${id}/statuses?per_page=100`

  /** A fake GitHub API that answers from `deployments` and the git history, recording each path. */
  const fakeApi = (deployments: Deployment[] | Error) => {
    const calls: string[] = []
    const isAncestor = (older: string, newer: string) =>
      spawnSync('git', ['-C', repo, 'merge-base', '--is-ancestor', older, newer]).status === 0
    const getJson = async (apiPath: string) => {
      calls.push(apiPath)
      if (deployments instanceof Error) throw deployments
      if (apiPath === LIST) return deployments.map(({ id, sha }) => ({ id, sha }))
      const compare = apiPath.match(/^\/compare\/(\w+)\.\.\.(\w+)\?per_page=1$/)
      if (compare) {
        const [, base, head] = compare
        if (base === head) return { status: 'identical' }
        if (isAncestor(base, head)) return { status: 'ahead' }
        return { status: isAncestor(head, base) ? 'behind' : 'diverged' }
      }
      const found = deployments.find(({ id }) => apiPath === statusesOf(id))
      if (!found) throw new Error(`GET ${apiPath} answered HTTP 404`)
      return found.states.map((state) => ({ state }))
    }
    return { calls, getJson }
  }

  /** Runs the decision for the commit named `head`, recording every API path and git command. */
  const decide = async (head: string, deployments: Deployment[] | Error, eventName = 'push') => {
    const { calls, getJson } = fakeApi(deployments)
    const gitCalls: string[][] = []
    const result = await decideApproval({
      eventName,
      headSha: commits[head],
      getJson,
      git: (args) => {
        gitCalls.push(args)
        return runGit(args)
      },
    })
    return { result, calls, gitCalls }
  }

  it.each([
    ['code changes only', 'codeOnly', 'released'],
    ['a code change after a released migration', 'afterMigration', 'addsMigration'],
    ['a re-run of the released commit', 'afterMigration', 'afterMigration'],
  ])('releases on its own after %s', async (_, head, base) => {
    const { result, calls } = await decide(head, [released(7, commits[base])])
    expect(result).toEqual({
      approval: 'not-required',
      reason: `No database migrations changed since the last release, ${commits[base]}.`,
      base: commits[base],
    })
    expect(calls).toEqual([LIST, statusesOf(7)])
  })

  it('waits when this push adds a migration', async () => {
    const { result } = await decide('addsMigration', [
      released(2, commits.codeOnly),
      replaced(1, commits.released),
    ])
    expect(result).toEqual({
      approval: 'required',
      reason: `The database migrations differ from the last release, ${commits.codeOnly}:`,
      base: commits.codeOnly,
      migrations: ['src/migrations/20261214_new.ts', 'src/migrations/index.ts'],
    })
  })

  it('waits when this push changes a migration that is already released', async () => {
    const { result } = await decide('editsMigration', [released(5, commits.afterMigration)])
    expect(result).toMatchObject({
      approval: 'required',
      migrations: ['src/migrations/20261130_initial.ts'],
    })
  })

  // The push before this one (addsMigration) holds the migration, so comparing with that push
  // alone would find nothing. Only the last successful release shows it is not applied yet.
  it.each([
    ['cancelled', 'error'],
    ['failed or rejected', 'failure'],
    ['still waiting', 'waiting'],
    ['still building', 'in_progress'],
  ])('waits for a migration from an earlier push whose release was %s', async (_, latestState) => {
    const { result, calls } = await decide('afterMigration', [
      notReleased(3, commits.addsMigration, latestState),
      replaced(2, commits.codeOnly),
      replaced(1, commits.released),
    ])
    expect(result).toEqual({
      approval: 'required',
      reason: `The database migrations differ from the last release, ${commits.codeOnly}:`,
      base: commits.codeOnly,
      migrations: ['src/migrations/20261214_new.ts', 'src/migrations/index.ts'],
    })
    // It stops at the newest successful release.
    expect(calls).toEqual([LIST, statusesOf(3), statusesOf(2)])
  })

  it.each<[string, string, () => Deployment[] | Error, RegExp]>([
    ['there is no production release yet', 'codeOnly', () => [], /^No successful production/],
    [
      'no production release succeeded',
      'codeOnly',
      () => [
        notReleased(2, commits.codeOnly, 'failure'),
        notReleased(1, commits.released, 'error'),
      ],
      /^No successful production/,
    ],
    [
      'the GitHub API fails',
      'codeOnly',
      () => new Error('GET /deployments answered HTTP 503'),
      /could not be read \(GET \/deployments answered HTTP 503\)/,
    ],
    [
      'the last release has no valid commit',
      'codeOnly',
      () => [released(1, '--output=/tmp/x')],
      /could not be read \(the last release has no valid commit\)/,
    ],
    [
      'the last release is an unknown commit',
      'codeOnly',
      () => [released(1, 'f'.repeat(40))],
      /could not be compared with the last release/,
    ],
    [
      // Such as a re-run of an older run: the newer migrations show up as deleted.
      'the last release is newer than this commit',
      'codeOnly',
      () => [released(1, commits.afterMigration)],
      /^The database migrations differ from the last release/,
    ],
  ])('waits when %s', async (_, head, deployments, reason) => {
    const { result, gitCalls } = await decide(head, deployments())
    expect(result.approval).toBe('required')
    expect(result.reason).toMatch(reason)
    // Nothing from the API reaches git unless it is a full commit hash.
    for (const args of gitCalls) expect(args.join(' ')).not.toContain('--output')
  })

  it('always waits for a manual run, without reading the API or git', async () => {
    const { result, calls, gitCalls } = await decide(
      'codeOnly',
      [released(1, commits.released)],
      'workflow_dispatch',
    )
    expect(result).toEqual({
      approval: 'required',
      reason: 'A manual run always waits for the owner.',
    })
    expect(calls).toEqual([])
    expect(gitCalls).toEqual([])
  })

  it.each([
    ['a manual run', 'workflow_dispatch', 'A manual run always waits for the owner.'],
    // Nothing listens on port 9 of this computer, so the request fails at once.
    ['a push when GitHub cannot be reached', 'push', 'could not be read'],
  ])('tells the workflow to wait after %s', (_, eventName, reason) => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'release-approval-run-'))
    try {
      const outputFile = path.join(dir, 'github-output')
      const summaryFile = path.join(dir, 'step-summary')
      writeFileSync(outputFile, '')
      writeFileSync(summaryFile, '')
      const result = spawnSync(process.execPath, ['.github/scripts/release-approval.mjs'], {
        env: {
          ...process.env,
          GITHUB_EVENT_NAME: eventName,
          GITHUB_SHA: commits.codeOnly,
          GITHUB_REPOSITORY: 'owner/repo',
          GITHUB_API_URL: 'http://127.0.0.1:9',
          GITHUB_TOKEN: 'ghs_FAKE_TOKEN',
          GITHUB_OUTPUT: outputFile,
          GITHUB_STEP_SUMMARY: summaryFile,
        },
        encoding: 'utf8',
      })
      expect(result.stderr).toBe('')
      expect(result.status).toBe(0)
      expect(readFileSync(outputFile, 'utf8')).toBe('approval=required\n')
      expect(result.stdout).toContain(reason)
      expect(result.stdout).toContain('waits for the owner to approve')
      expect(readFileSync(summaryFile, 'utf8')).toMatch(/^### Database migrations\n\n/)
      expect(result.stdout + readFileSync(summaryFile, 'utf8')).not.toContain('ghs_FAKE_TOKEN')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  // Approved and automatic runs queue separately, so a late approval of an older run must not
  // put it live over a newer release.
  describe('release order check', () => {
    const checkOrder = (head: string, deployments: Deployment[] | Error) =>
      checkReleaseOrder({ headSha: commits[head], getJson: fakeApi(deployments).getJson })

    it.each([
      ['newer than', 'afterMigration', 'codeOnly'],
      ['the same as', 'codeOnly', 'codeOnly'],
    ])('lets a commit %s the last release go live', async (_, head, base) => {
      await expect(checkOrder(head, [released(2, commits[base])])).resolves.toBe(commits[base])
    })

    it('stops an older commit from replacing a newer release', async () => {
      await expect(
        checkOrder('codeOnly', [
          notReleased(3, commits.editsMigration, 'waiting'),
          released(2, commits.afterMigration),
        ]),
      ).rejects.toThrow(
        `${commits.codeOnly} is not newer than the last release, ${commits.afterMigration} (behind)`,
      )
    })

    it.each<[string, () => Deployment[] | Error]>([
      ['no production release succeeded', () => [notReleased(1, commits.released, 'failure')]],
      ['the GitHub API fails', () => new Error('GET /deployments answered HTTP 503')],
    ])('stops when %s', async (_, deployments) => {
      await expect(checkOrder('codeOnly', deployments())).rejects.toThrow()
    })

    it('stops the deploy job with a clear error when GitHub cannot be reached', () => {
      const result = spawnSync(
        process.execPath,
        ['.github/scripts/release-approval.mjs', '--check-order'],
        {
          env: {
            ...process.env,
            GITHUB_SHA: commits.codeOnly,
            GITHUB_REPOSITORY: 'owner/repo',
            GITHUB_API_URL: 'http://127.0.0.1:9',
            GITHUB_TOKEN: 'ghs_FAKE_TOKEN',
          },
          encoding: 'utf8',
        },
      )
      expect(result.status).toBe(1)
      expect(result.stdout).toMatch(/^::error::Refusing to release: .+\. Nothing was deployed\.\n$/)
      expect(result.stdout + result.stderr).not.toContain('ghs_FAKE_TOKEN')
    })
  })

  describe('in the deploy workflow', () => {
    const workflow = readRepoFile('.github/workflows/deploy-production.yml')
    /** A job's lines, from its `  <id>:` line to the next job, without comment lines. */
    const job = (id: string) =>
      (workflow.match(new RegExp(`^  ${id}:\\n((?: {4}.*\\n|\\n)*)`, 'm'))?.[1] ?? '')
        .split('\n')
        .filter((line) => !/^\s*#/.test(line))
        .join('\n')
    /** The entries of a job's `permissions:` block. */
    const permissionsOf = (jobText: string) =>
      (jobText.match(/^ {4}permissions:\n((?: {6}.*\n)*)/m)?.[1] ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)

    it('checks for migrations after CI, reading only the code and earlier releases', () => {
      const check = job('migrations')
      expect(check).toContain('    needs: ci\n')
      expect(check).toContain("    if: github.ref == 'refs/heads/main'\n")
      expect(permissionsOf(check)).toEqual(['contents: read', 'deployments: read'])
      expect(check).toContain('fetch-depth: 0')
      expect(check).toContain('persist-credentials: false')
      expect(check).toContain('GITHUB_TOKEN: ${{ github.token }}')
      expect(check).toContain('run: node .github/scripts/release-approval.mjs')
      expect(check).toContain('approval: ${{ steps.check.outputs.approval }}')
      expect(check).not.toMatch(/secrets\.|vars\./)
    })

    it('waits for the owner unless the check clearly found no migrations', () => {
      const gate = job('database-approval')
      expect(gate).toContain('    needs: migrations\n')
      expect(gate).toContain("    if: needs.migrations.outputs.approval != 'not-required'\n")
      expect(gate).toContain('    environment: production-database\n')
      expect(gate).toContain('    permissions: {}\n')
      expect(gate).not.toMatch(/secrets\.|vars\./)
    })

    it('deploys only after a passing check and an approval, or a skipped one with no migrations', () => {
      const deploy = job('deploy')
      expect(deploy).toContain('    needs: [ci, migrations, database-approval]\n')
      const condition = (deploy.match(/^ {4}if: >-\n((?: {6}.*\n)+)/m)?.[1] ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .join(' ')
      expect(condition).toBe(
        "!cancelled() && github.ref == 'refs/heads/main' && " +
          "needs.ci.result == 'success' && needs.migrations.result == 'success' && " +
          "(needs.database-approval.result == 'success' || " +
          "(needs.database-approval.result == 'skipped' && needs.migrations.outputs.approval == 'not-required'))",
      )
      expect(deploy).toContain('      name: production\n')
      expect(permissionsOf(deploy)).toEqual(['contents: read', 'deployments: read'])
    })

    it('checks the release order before the deploy job touches the Vercel token', () => {
      const deploy = job('deploy')
      const orderCheck = deploy.indexOf('- name: Refuse to replace a newer release\n')
      expect(orderCheck).toBeGreaterThan(deploy.indexOf('- name: Set up Node.js\n'))
      expect(orderCheck).toBeLessThan(deploy.indexOf('- name: Prepare the Vercel token\n'))
      expect(deploy.slice(orderCheck)).toMatch(
        /^- name: Refuse to replace a newer release\n {8}env:\n {10}GITHUB_TOKEN: \$\{\{ github\.token \}\}\n {8}run: node \.github\/scripts\/release-approval\.mjs --check-order\n/,
      )
    })
  })
})
