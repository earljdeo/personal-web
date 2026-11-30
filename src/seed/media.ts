/**
 * Image and document files used by the seed. Paths are relative to the folder in the
 * SEED_ASSETS_DIR environment variable, so no local paths are stored in the repository.
 */
export type SeedMediaEntry = {
  file: string
  alt: string
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf'
  width?: number
  height?: number
  /** Optional files are skipped (with a note) when they are missing. */
  optional?: boolean
}

export const SEED_MEDIA = {
  portrait: {
    file: 'optimized/profile-dark-studio-880x1056.jpg',
    alt: 'Portrait of Deo Co, wearing glasses and a black blazer',
    mimeType: 'image/jpeg',
    width: 880,
    height: 1056,
  },
  avatar: {
    file: 'optimized/profile-light-event-192x192.jpg',
    alt: 'Deo Co',
    mimeType: 'image/jpeg',
    width: 192,
    height: 192,
  },
  selectquoteLogo: {
    file: 'logos/selectquote-logo.png',
    alt: 'SelectQuote logo',
    mimeType: 'image/png',
    width: 382,
    height: 64,
  },
  selectquoteLogoOnDark: {
    file: 'logos/selectquote-logo-on-dark.png',
    alt: 'SelectQuote logo',
    mimeType: 'image/png',
    width: 382,
    height: 64,
  },
  crusoeLogo: {
    file: 'logos/crusoe-logo.png',
    alt: 'Crusoe logo',
    mimeType: 'image/png',
    width: 239,
    height: 64,
  },
  crusoeLogoOnDark: {
    file: 'logos/crusoe-logo-on-dark.png',
    alt: 'Crusoe logo',
    mimeType: 'image/png',
    width: 239,
    height: 64,
  },
  smartsetterLogo: {
    file: 'logos/smartsetter-logo.png',
    alt: 'SmartSetter logo',
    mimeType: 'image/png',
    width: 234,
    height: 64,
  },
  freedomPowerLogo: {
    file: 'logos/freedom-power-logo.png',
    alt: 'Freedom Power logo',
    mimeType: 'image/png',
    width: 231,
    height: 64,
  },
  resume: {
    file: 'resume.pdf',
    alt: 'Résumé of Earl Johndeo Rafael Co (PDF)',
    mimeType: 'application/pdf',
    optional: true,
  },
} as const satisfies Record<string, SeedMediaEntry>

export type SeedMediaKey = keyof typeof SEED_MEDIA

export function isSeedMediaKey(value: string): value is SeedMediaKey {
  return Object.hasOwn(SEED_MEDIA, value)
}
