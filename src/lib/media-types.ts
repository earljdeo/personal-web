/** Photo formats every image field accepts. */
export const RASTER_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp']

/** SVG drawings: accepted only for project and job logos, and only after src/lib/svg-logo-check.ts. */
export const SVG_MIME_TYPE = 'image/svg+xml'

/** Largest accepted SVG, in bytes. Logos are usually 2 to 60 KB. */
export const SVG_MAX_FILE_SIZE = 256 * 1024

/** The part of a Content-Type before any parameters, lower-cased: "Image/SVG+XML; x=1" → "image/svg+xml". */
export function getMimeTypeEssence(mimeType: string | null | undefined): string {
  return (mimeType ?? '').split(';', 1)[0].trim().toLowerCase()
}

/**
 * True for SVG and every XML-based type. Browsers can run scripts in all of them, so they are
 * all treated as SVG: checked on upload and served with the locked-down SVG headers.
 */
export function isSvgOrXmlMimeType(mimeType: string | null | undefined): boolean {
  const essence = getMimeTypeEssence(mimeType)
  return (
    essence === SVG_MIME_TYPE ||
    essence === 'application/xml' ||
    essence === 'text/xml' ||
    essence.endsWith('+xml')
  )
}
