import { open } from 'node:fs/promises'

import {
  APIError,
  type CollectionBeforeChangeHook,
  type CollectionBeforeOperationHook,
  type CollectionConfig,
  type PayloadRequest,
} from 'payload'

import { isAdmin } from '../access'
import { mediaRead } from '../access/media-read'
import {
  revalidateAfterCollectionChange,
  revalidateAfterCollectionDelete,
} from '../hooks/revalidate-site'
import {
  RASTER_IMAGE_MIME_TYPES,
  SVG_MAX_FILE_SIZE,
  SVG_MIME_TYPE,
  getMimeTypeEssence,
  isSvgOrXmlMimeType,
} from '../lib/media-types'
import { buildSvgFileHeaders } from '../lib/security-headers'
import { SVG_MESSAGES, checkSvgLogo, looksLikeXml } from '../lib/svg-logo-check'

/**
 * Allowed upload types. SVG files can carry scripts (XSS), so they are accepted only for project
 * and job logos (see imageField's allowSvg), only after the checks below, and are served with locked-down
 * headers (buildSvgFileHeaders).
 */
export const MEDIA_MIME_TYPES = [...RASTER_IMAGE_MIME_TYPES, SVG_MIME_TYPE, 'application/pdf']

/** Largest accepted upload, in bytes. Also enforced for every upload in payload.config.ts. */
export const MEDIA_MAX_FILE_SIZE = 5 * 1024 * 1024

/** Shown when an SVG arrives without a file this server can check (e.g. from a web address). */
export const SVG_UPLOAD_FROM_COMPUTER_MESSAGE =
  'Upload SVG logos as a file from your computer. They can’t be added from a web address or copied from another file.'

/** Shown when a file's name and content disagree about being an SVG. */
export const SVG_NAME_MESSAGE =
  'This file is an SVG drawing, but its name doesn’t end in .svg. Rename it to .svg and upload it again.'

/**
 * Types a browser may send for a .svg file (or for a file it can't name). The content check
 * decides what the file is; Payload then stores it as image/svg+xml.
 */
const SVG_UPLOAD_TYPES = new Set([
  SVG_MIME_TYPE,
  'application/xml',
  'text/xml',
  'application/octet-stream',
  '',
])

type UploadedFile = NonNullable<PayloadRequest['file']> & { clientUploadContext?: unknown }

/**
 * Reads at most `length` bytes of an upload. Files sent through the server are in memory; files
 * the browser put in Blob first are fetched back into a temp file by Payload.
 */
async function readStart(file: UploadedFile, length: number): Promise<Buffer> {
  if (file.data?.length) return file.data.subarray(0, length)
  if (!file.tempFilePath) return Buffer.alloc(0)

  const handle = await open(file.tempFilePath, 'r')
  try {
    const buffer = Buffer.alloc(length)
    const { bytesRead } = await handle.read(buffer, 0, length, 0)
    return buffer.subarray(0, bytesRead)
  } finally {
    await handle.close()
  }
}

/**
 * Returns why an uploaded file must be refused as an SVG, or null. Files that are not SVG (by
 * name, claimed type or content) return null and keep the normal upload rules.
 */
export async function findSvgUploadProblem(file: UploadedFile): Promise<string | null> {
  const nameIsSvg = /\.svg$/i.test(file.name ?? '')
  const typeIsSvg = isSvgOrXmlMimeType(file.mimetype)
  const contentIsXml = looksLikeXml(await readStart(file, 512))
  if (!nameIsSvg && !typeIsSvg && !contentIsXml) return null

  // SVG content and the .svg name always go together: the SVG response headers in
  // next.config.ts are matched by file name.
  if (!nameIsSvg) return SVG_NAME_MESSAGE
  if (!SVG_UPLOAD_TYPES.has(getMimeTypeEssence(file.mimetype)) || !contentIsXml) {
    return SVG_MESSAGES.invalid
  }
  // Payload refuses SVGs on the browser-to-Blob upload path; never accept one from there.
  if (file.clientUploadContext) return SVG_UPLOAD_FROM_COMPUTER_MESSAGE

  const result = checkSvgLogo(await readStart(file, SVG_MAX_FILE_SIZE + 1))
  return result.ok ? null : result.reason
}

/** Which check refused the file. Logged only, so a refusal can be traced to its cause. */
type RefusalStage = 'upload check' | 'final check' | 'final check: SVG without a file'

function refuse(
  req: PayloadRequest,
  file: UploadedFile | undefined,
  reason: string,
  stage: RefusalStage,
): never {
  req.payload.logger.warn({
    msg: 'Refused an SVG upload.',
    reason,
    stage,
    file: file?.name?.slice(0, 100),
    user: req.user?.id,
  })
  throw new APIError(reason, 400, null, true)
}

/** Vercel Blob's random suffix: with addRandomSuffix, "logo.svg" is stored as "logo-AbC123.svg". */
const BLOB_RANDOM_SUFFIX = /^[A-Za-z0-9]{1,64}$/

/** File details a storage rename must leave as they were. */
const FILE_IDENTITY_FIELDS = ['mimeType', 'filesize', 'width', 'height'] as const

type DocData = Record<string, unknown> | undefined

/**
 * True for the storage plugin's own save right after it put a new file in Vercel Blob.
 *
 * Blob adds a random suffix to the file name, and the plugin then saves that name in a second,
 * internal update. That update has no file attached and runs with `req.context.skipCloudStorage`
 * set, which only server code can do. It may only add the suffix: the same name, type, size and
 * dimensions. requireCheckedSvg also checks the uploaded bytes again before allowing it.
 */
export function isBlobSuffixRename({
  data,
  originalDoc,
  req,
}: {
  data: DocData
  originalDoc: DocData
  req: Pick<PayloadRequest, 'context'>
}): boolean {
  if (req.context?.skipCloudStorage !== true) return false

  const before = originalDoc?.filename
  const after = data?.filename
  if (typeof before !== 'string' || typeof after !== 'string') return false
  const dot = before.lastIndexOf('.')
  if (dot <= 0) return false
  const base = before.slice(0, dot)
  const extension = before.slice(dot)
  if (!after.startsWith(`${base}-`) || !after.endsWith(extension)) return false
  const suffix = after.slice(base.length + 1, after.length - extension.length)
  if (!BLOB_RANDOM_SUFFIX.test(suffix)) return false

  return FILE_IDENTITY_FIELDS.every(
    (field) => data?.[field] === undefined || data[field] === originalDoc?.[field],
  )
}

/**
 * The file of this request's upload, which the storage plugin keeps in req.context
 * (`_payloadCloudStorage`) before it clears req.file for its own follow-up save.
 */
function getPreservedUpload(req: PayloadRequest): UploadedFile | undefined {
  const context = req.context as { _payloadCloudStorage?: { file?: UploadedFile } } | undefined
  return context?._payloadCloudStorage?.file
}

/**
 * First SVG check. It runs before Payload's own file checks, so the admin shows a specific
 * message, and before anything is saved to the database or to Blob storage.
 */
export const rejectUnsafeSvg: CollectionBeforeOperationHook = async ({ args, operation, req }) => {
  if ((operation !== 'create' && operation !== 'update') || !req.file) return args
  const problem = await findSvgUploadProblem(req.file)
  if (problem) refuse(req, req.file, problem, 'upload check')
  return args
}

/**
 * Final SVG gate, just before the save. It checks the file bytes again instead of trusting an
 * earlier result (no "already checked" flags in req.context), and refuses a new SVG that has no
 * file to check, such as one fetched from a web address after the first check ran.
 *
 * The one save of a new SVG name without a file that it allows is the Blob storage rename (see
 * isBlobSuffixRename), and only after checking the uploaded bytes again. With Vercel Blob on,
 * every upload ends with that save; refusing it broke SVG uploads in production on 2026-12-07.
 */
export const requireCheckedSvg: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (req.file) {
    const problem = await findSvgUploadProblem(req.file)
    if (problem) refuse(req, req.file, problem, 'final check')
    return data
  }

  const isNewFile =
    operation === 'create' ||
    (typeof data?.filename === 'string' && data.filename !== originalDoc?.filename)
  const isSvg =
    isSvgOrXmlMimeType(data?.mimeType) ||
    (typeof data?.filename === 'string' && /\.svg$/i.test(data.filename))
  if (!isNewFile || !isSvg) return data

  const uploaded = getPreservedUpload(req)
  if (operation === 'update' && uploaded && isBlobSuffixRename({ data, originalDoc, req })) {
    const problem = await findSvgUploadProblem(uploaded)
    if (problem) refuse(req, uploaded, problem, 'final check')
    return data
  }

  refuse(req, undefined, SVG_UPLOAD_FROM_COMPUTER_MESSAGE, 'final check: SVG without a file')
}

/** Shown when a browser upload reuses the name of a file that is already in Media. */
export const REPEATED_FILENAME_MESSAGE =
  'A file with this name is already in Media. Rename your file, then upload it again.'

/**
 * Refuses a browser upload that reuses a file name, for new files and for replacements.
 *
 * The storage plugin (3.94.2, same code in 3.97.0) takes such an upload for an overwrite and puts
 * it at the top of the Blob store, but Payload then saves the record as "name-1.pdf". The link
 * answers 404, and a replacement also deletes the old file. It broke the résumé on 2026-12-21.
 *
 * `allowOverwrite` comes from the plugin's signed receipt, so it marks exactly those uploads.
 *
 * shortcut: the browser has already stored the file by now, so a stray copy stays in Blob. It
 * can't be deleted here: for a file saved without its own folder, that address is the live file.
 * Remove this hook once the plugin compares `_objectKey` in authorizeFileOverwrite.
 */
export const rejectRepeatedFilename: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (operation !== 'create' && operation !== 'update') return args
  const context = (req.file as UploadedFile | undefined)?.clientUploadContext
  if ((context as { allowOverwrite?: unknown } | undefined)?.allowOverwrite === true) {
    throw new APIError(REPEATED_FILENAME_MESSAGE, 400, null, true)
  }
  return args
}

/**
 * Uploads that go straight from the browser to Vercel Blob (see src/lib/media-storage.ts) never
 * pass through the server's upload size limit, so the 5 MB rule is checked again here, along
 * with the smaller SVG limit.
 */
export const rejectOversizedFile: CollectionBeforeChangeHook = ({ data }) => {
  if (typeof data?.filesize === 'number' && data.filesize > MEDIA_MAX_FILE_SIZE) {
    throw new APIError('The file is larger than 5 MB. Upload a smaller file.', 400, null, true)
  }
  if (
    typeof data?.filesize === 'number' &&
    data.filesize > SVG_MAX_FILE_SIZE &&
    isSvgOrXmlMimeType(data.mimeType)
  ) {
    throw new APIError(SVG_MESSAGES.tooLarge, 400, null, true)
  }
  return data
}

/**
 * SVG responses get the locked-down SVG headers, whichever storage serves them. next.config.ts
 * sets the same headers by file name; both are kept because a route's own header is dropped when
 * the site config sets the same one.
 */
export function addSvgFileHeaders({ headers }: { headers: Headers }): Headers {
  if (!isSvgOrXmlMimeType(headers.get('Content-Type'))) return headers
  for (const { key, value } of buildSvgFileHeaders()) headers.set(key, value)
  return headers
}

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Media file', plural: 'Media' },
  admin: {
    group: 'Website content',
    defaultColumns: ['filename', 'alt', 'mimeType', 'filesize', 'updatedAt'],
    description:
      'Photos, logos and your résumé PDF. Allowed: PNG, JPEG, WebP and PDF up to 5 MB, and SVG up to 256 KB for project and job logos only. Each SVG is checked on upload: files with code, links to other websites, embedded pictures or a DOCTYPE line are refused. Visitors can only open files that published content uses.',
  },
  access: {
    read: mediaRead,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  hooks: {
    beforeOperation: [rejectUnsafeSvg, rejectRepeatedFilename],
    beforeChange: [rejectOversizedFile, requireCheckedSvg],
    afterChange: [revalidateAfterCollectionChange],
    afterDelete: [revalidateAfterCollectionDelete],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Description (alt text)',
      required: true,
      maxLength: 200,
      admin: {
        description:
          'Describe the image for people using screen readers, e.g. "Portrait of Deo Co". For a PDF, describe the document.',
      },
    },
  ],
  upload: {
    mimeTypes: MEDIA_MIME_TYPES,
    modifyResponseHeaders: addSvgFileHeaders,
    // `sharp` is not installed (blocked by Windows Smart App Control), so Payload cannot crop
    // or resize. Hide those tools instead of showing options that do nothing.
    crop: false,
    focalPoint: false,
  },
}
