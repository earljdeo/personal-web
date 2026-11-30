/**
 * HTTP security headers for every response (site, admin and API).
 *
 * CSP notes:
 * - 'unsafe-inline' scripts: Next.js injects inline bootstrap scripts, and the hero motion script
 *   is inline. Removing it needs nonce-based CSP, which forces every page to render dynamically.
 * - 'unsafe-inline' styles: React style attributes and the Payload admin use inline styles.
 * - Development only: 'unsafe-eval' (React dev tooling) and ws: (hot reload).
 * - Fonts are self-hosted by next/font, so no Google Fonts hosts are allowed.
 * - The Payload admin's code/JSON editor (Monaco) loads from cdn.jsdelivr.net; this site has no
 *   code or JSON fields, so that host is not allowed. Add it if such a field is introduced.
 * - Only when Vercel Blob storage is on: the admin's browser uploads files to Vercel's Blob API
 *   (src/lib/media-storage.ts), so connect-src allows that one path. Visitors still load every
 *   file from this site (/api/media/file/...), never from Blob directly.
 */
export type SecurityHeaderOptions = {
  /** True when uploads go to Vercel Blob (BLOB_READ_WRITE_TOKEN is set at build time). */
  allowBlobUploads?: boolean
}

/** The only Vercel Blob endpoint the browser needs for uploads (paths below it match too). */
export const BLOB_UPLOAD_API = 'https://vercel.com/api/blob/'

export function buildContentSecurityPolicy(
  isDevelopment: boolean,
  { allowBlobUploads = false }: SecurityHeaderOptions = {},
): string {
  const connectSources = [
    "'self'",
    ...(isDevelopment ? ['ws:', 'wss:'] : []),
    ...(allowBlobUploads ? [BLOB_UPLOAD_API] : []),
  ]

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSources.join(' ')}`,
    "media-src 'self'",
    "worker-src 'self' blob:",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // Only this site may frame its pages (allows a future Payload Live Preview, blocks clickjacking).
    "frame-ancestors 'self'",
    ...(isDevelopment ? [] : ['upgrade-insecure-requests']),
  ].join('; ')
}

export function buildSecurityHeaders(
  isDevelopment: boolean,
  options: SecurityHeaderOptions = {},
): Array<{ key: string; value: string }> {
  return [
    { key: 'Content-Security-Policy', value: buildContentSecurityPolicy(isDevelopment, options) },
    // Browsers ignore HSTS over plain HTTP (e.g. localhost), so it is safe to always send.
    { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    },
  ]
}
