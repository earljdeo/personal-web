// Blocks files that must never reach this public repository: local-only agent instructions,
// env files with values, local tool folders, private keys, PDFs (such as a résumé), large files
// and local machine paths.
//
// It checks every file Git would commit: tracked files plus untracked files that are not
// ignored. Run it locally from the repository root with `node .github/scripts/hygiene-check.mjs`.
// Optional: HYGIENE_EXTRA_PATTERN holds a private, case-insensitive regex of names that must
// never be committed (kept in a GitHub repository secret, not in this public file).
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const MAX_FILE_BYTES = 5 * 1024 * 1024

const ENV_FILE_REASON = 'Environment file with values. Only .env.example may be committed.'

/** Files that must never be committed. Paths use forward slashes, relative to the repository. */
export const FORBIDDEN_FILES = [
  { pattern: /(^|\/)(claude|agents)(\.local)?\.md$/i, reason: 'Local-only AI agent instructions.' },
  { pattern: /(^|\/)\.claude\//i, reason: 'Local AI agent settings folder.' },
  { pattern: /(^|\/)\.mcp\.json$/i, reason: 'Local AI tool configuration.' },
  { pattern: /(^|\/)\.env($|\.)/i, allow: /(^|\/)\.env\.example$/i, reason: ENV_FILE_REASON },
  { pattern: /(^|\/)[^/]+\.env$/i, reason: ENV_FILE_REASON },
  {
    pattern: /(^|\/)\.neon($|\/)/i,
    reason: 'Neon CLI project link (organization and project IDs).',
  },
  { pattern: /(^|\/)\.vercel\//i, reason: 'Vercel CLI project link.' },
  { pattern: /\.(pem|key|p12|pfx)$/i, reason: 'Private key or certificate.' },
  { pattern: /(^|\/)id_(rsa|ecdsa|ed25519)/i, reason: 'SSH private key.' },
  { pattern: /^media\//i, reason: 'CMS uploads stay out of Git.' },
  {
    // Playwright screenshot baselines: the custom folder of npm run test:visual, and the default.
    pattern: /(^|\/)(__screenshots__|[^/]+\.ts-snapshots)\//i,
    reason: 'Screenshots of the site (they show its photos). Keep them on your machine.',
  },
  {
    pattern: /\.pdf$/i,
    reason: 'PDF files (for example a résumé) must not be committed. Upload them in the CMS.',
  },
]

/** Text that must never appear in a committed file. */
export const FORBIDDEN_CONTENT = [
  {
    pattern: /\bai[-_ ]?workspace\b/i,
    reason: 'Mentions the private agent workspace. Remove the reference.',
  },
  {
    // A Windows drive path: any drive letter, a colon, then a slash or backslash. The letter
    // must not follow another letter or digit, so URL schemes (https://, s3://) don't match,
    // but paths after "/" or ":" do, such as a file URL with a drive letter.
    pattern: /(?<![a-z0-9])[a-z]:(\\\\|\\|\/)+[\w.$~-]/i,
    reason: 'Absolute local file path. Use a relative path instead.',
  },
  {
    // A macOS user folder, also inside a file URL (file:///Users/...).
    pattern: /(^|[\s"'`(=,[{<>]|file:\/\/)\/Users\/[\w.-]+\//m,
    reason: 'Absolute local file path (a user folder). Use a relative path instead.',
  },
  {
    pattern: /_(auth|authToken|password)\s*=/i,
    files: /(^|\/)\.npmrc$/i,
    reason: 'npm registry token in an .npmrc file.',
  },
]

/** Allowed, but flagged: anything in this public repository stays in its history forever. */
const IMAGE_FILE = /\.(jpe?g|png|webp|avif|gif|heic|tiff?)$/i

/**
 * Checks a list of files. Each file has a `path` (forward slashes), a `size` in bytes and its
 * `content` as text, or null for binary files. Returns the problems that block the commit and
 * the warnings that only need a look.
 */
export function findHygieneProblems(files, { extraPattern } = {}) {
  const errors = []
  const warnings = []
  const extra = extraPattern ? new RegExp(extraPattern, 'i') : null

  for (const file of files) {
    for (const rule of FORBIDDEN_FILES) {
      if (rule.pattern.test(file.path) && !rule.allow?.test(file.path)) {
        errors.push({ path: file.path, message: rule.reason })
      }
    }

    if (file.size > MAX_FILE_BYTES) {
      errors.push({ path: file.path, message: 'File is larger than 5 MB.' })
    }

    if (IMAGE_FILE.test(file.path)) {
      warnings.push({
        path: file.path,
        message:
          'This image is public forever in Git history. Keep it only if you are happy to publish it.',
      })
    }

    if (typeof file.content !== 'string') continue

    for (const rule of FORBIDDEN_CONTENT) {
      if (rule.files && !rule.files.test(file.path)) continue
      if (rule.pattern.test(file.content)) {
        errors.push({ path: file.path, message: rule.reason })
      }
    }

    // Only the file name is reported, never the private pattern or the matching text.
    if (extra?.test(file.content) || extra?.test(file.path)) {
      errors.push({ path: file.path, message: 'Contains a name listed in HYGIENE_EXTRA_PATTERN.' })
    }
  }

  return { errors, warnings }
}

/** Every file Git would commit: tracked files and untracked files that are not ignored. */
function listCommittableFiles(root) {
  const output = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  )
  return [...new Set(output.split('\0').filter(Boolean))]
}

function readFile(root, relativePath) {
  const absolutePath = path.join(root, relativePath)
  let size
  try {
    size = statSync(absolutePath).size
  } catch {
    return null // listed by Git but deleted from the working tree
  }
  const buffer = readFileSync(absolutePath)
  const isBinary = buffer.subarray(0, 8000).includes(0)
  return { path: relativePath, size, content: isBinary ? null : buffer.toString('utf8') }
}

// Escapes text for GitHub workflow commands such as ::error::.
const escapeCommand = (text) =>
  String(text).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')

function main() {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
  const files = listCommittableFiles(root)
    .map((relativePath) => readFile(root, relativePath))
    .filter(Boolean)

  const { errors, warnings } = findHygieneProblems(files, {
    extraPattern: process.env.HYGIENE_EXTRA_PATTERN?.trim() || undefined,
  })

  for (const { path: file, message } of warnings) {
    console.log(`::warning file=${escapeCommand(file)}::${escapeCommand(message)}`)
  }
  for (const { path: file, message } of errors) {
    console.log(`::error file=${escapeCommand(file)}::${escapeCommand(message)}`)
  }

  console.log(
    `Hygiene check: ${files.length} files checked, ${errors.length} problems, ${warnings.length} warnings.`,
  )
  process.exit(errors.length > 0 ? 1 : 0)
}

// Runs only when started as a script, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main()
}
