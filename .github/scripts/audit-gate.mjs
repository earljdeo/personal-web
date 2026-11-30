// Fails CI when `npm audit` reports a high or critical advisory that has not been reviewed.
// Reviewed advisories live in .github/audit-allowlist.json, each with a reason and an expiry
// date. An expired entry fails the build again, so every accepted risk is re-reviewed.
// Run it locally from the repository root with `node .github/scripts/audit-gate.mjs`.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const BLOCKING_SEVERITIES = new Set(['high', 'critical'])
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** The high and critical advisories in an `npm audit --json` report, keyed by advisory ID. */
export function collectBlockingAdvisories(report) {
  const advisories = new Map()
  for (const vulnerability of Object.values(report.vulnerabilities ?? {})) {
    for (const via of vulnerability.via ?? []) {
      // String entries only point at another vulnerable package, which reports the advisory itself.
      if (typeof via !== 'object' || !BLOCKING_SEVERITIES.has(via.severity)) continue
      const id = via.url?.split('/').pop() || `npm-${via.source}`
      advisories.set(id, {
        id,
        packageName: via.name,
        severity: via.severity,
        title: via.title,
        url: via.url,
      })
    }
  }
  return advisories
}

/**
 * Compares the report with the allowlist. `today` is an ISO date (YYYY-MM-DD).
 * Errors fail the gate; warnings are accepted risks; notices are allowlist entries to remove.
 */
export function evaluateAudit({ report, allowlist, today }) {
  const errors = []
  const warnings = []
  const notices = []

  if (report.error) {
    errors.push(
      `npm audit could not run: ${report.error.summary ?? report.error.code ?? 'unknown error'}`,
    )
    return { errors, warnings, notices }
  }

  const advisories = collectBlockingAdvisories(report)
  const allowed = new Map((allowlist.advisories ?? []).map((entry) => [entry.id, entry]))

  for (const advisory of advisories.values()) {
    const label = `${advisory.severity} ${advisory.id} in ${advisory.packageName}: ${advisory.title} (${advisory.url})`
    const entry = allowed.get(advisory.id)
    if (!entry) {
      errors.push(`Not reviewed: ${label}`)
    } else if (!ISO_DATE.test(entry.expires ?? '') || !entry.reason) {
      errors.push(`Allowlist entry needs a reason and an expiry date (YYYY-MM-DD): ${label}`)
    } else if (entry.expires < today) {
      errors.push(`Review expired on ${entry.expires}: ${label}`)
    } else {
      warnings.push(`Accepted until ${entry.expires}: ${label}. Reason: ${entry.reason}`)
    }
  }

  for (const entry of allowed.values()) {
    if (!advisories.has(entry.id)) {
      notices.push(
        `${entry.id} is no longer reported. Remove it from .github/audit-allowlist.json.`,
      )
    }
  }

  return { errors, warnings, notices }
}

function runAudit() {
  try {
    return execFileSync('npm', ['audit', '--json'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      // npm is a .cmd file on Windows, which Node only starts through a shell.
      shell: process.platform === 'win32',
    })
  } catch (error) {
    // npm audit exits with code 1 when it finds vulnerabilities; the JSON report is still on stdout.
    if (error.stdout) return error.stdout
    throw error
  }
}

// Escapes text for GitHub workflow commands such as ::error::.
const escapeCommand = (text) =>
  String(text).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')

function main() {
  const report = JSON.parse(runAudit())
  const allowlist = JSON.parse(readFileSync(path.resolve('.github/audit-allowlist.json'), 'utf8'))
  const today = new Date().toISOString().slice(0, 10)
  const { errors, warnings, notices } = evaluateAudit({ report, allowlist, today })

  const print = (level, messages) => {
    for (const message of messages) {
      console.log(`::${level} title=npm audit::${escapeCommand(message)}`)
    }
  }
  print('notice', notices)
  print('warning', warnings)
  print('error', errors)

  console.log(
    `npm audit gate: ${errors.length === 0 ? 'passed' : 'failed'} (${warnings.length} accepted, ${errors.length} blocking).`,
  )
  process.exit(errors.length > 0 ? 1 : 0)
}

// Runs only when started as a script, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main()
}
