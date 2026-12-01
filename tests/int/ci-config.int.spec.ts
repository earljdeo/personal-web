import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DIRECT_CONNECTION_FLAG } from '@/lib/env'

import { evaluateAudit } from '../../.github/scripts/audit-gate.mjs'
import { findHygieneProblems } from '../../.github/scripts/hygiene-check.mjs'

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

  it('leaves major updates of TypeScript, Node.js types and Payload’s peers to manual upgrades', () => {
    expect(ignoredMajors.sort()).toEqual(
      [
        '@types/node',
        'eslint-config-next',
        'graphql',
        'next',
        'react',
        'react-dom',
        'typescript',
      ].sort(),
    )
  })

  it('only ignores packages the site actually depends on', () => {
    for (const name of ignoredMajors) {
      expect(pkg.dependencies[name] ?? pkg.devDependencies[name], name).toBeDefined()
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
  const runsVercel = (step: Step) => /^\s*[^#\n]*\bvercel (deploy|promote)\b/m.test(step.text)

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

    const vercelSteps = steps.filter(runsVercel)
    expect(vercelSteps.map((step) => step.name)).toEqual([
      'Build on Vercel (migrations, then next build), not live yet',
      'Make it live',
    ])
    expect(stepIndex(prepareStep.name)).toBeGreaterThan(stepIndex('Install the Vercel CLI'))
    for (const step of vercelSteps) {
      expect(stepIndex(step.name)).toBeGreaterThan(stepIndex(prepareStep.name))
      // A step-level VERCEL_TOKEN would replace the cleaned value with the raw secret.
      expect(step.text, step.name).not.toMatch(/^\s+VERCEL_TOKEN:/m)
    }
  })

  // GitHub runs the step with bash. CI (Linux) always has it; on Windows it needs Git Bash on PATH.
  const bashProbe = spawnSync('bash', ['-c', 'printf %s "$BASH_PROBE"'], {
    env: { ...process.env, BASH_PROBE: 'ok' },
    encoding: 'utf8',
  })
  const canRunBash = process.platform !== 'win32' || bashProbe.stdout === 'ok'

  describe.skipIf(!canRunBash)('token clean-up', () => {
    let tempDir = ''
    beforeAll(() => {
      tempDir = mkdtempSync(path.join(os.tmpdir(), 'deploy-token-'))
    })
    afterAll(() => rmSync(tempDir, { recursive: true, force: true }))
    // Forward slashes, so Git Bash on Windows accepts the paths as well.
    const toBashPath = (file: string) => file.replace(/\\/g, '/')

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
})
