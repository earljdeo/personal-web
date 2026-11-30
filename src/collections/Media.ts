import { APIError, type CollectionBeforeChangeHook, type CollectionConfig } from 'payload'

import { isAdmin } from '../access'
import { mediaRead } from '../access/media-read'
import {
  revalidateAfterCollectionChange,
  revalidateAfterCollectionDelete,
} from '../hooks/revalidate-site'

/** Allowed upload types. SVG is excluded on purpose: SVG files can carry scripts (XSS). */
export const MEDIA_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf']

/** Largest accepted upload, in bytes. Also enforced for every upload in payload.config.ts. */
export const MEDIA_MAX_FILE_SIZE = 5 * 1024 * 1024

/**
 * Uploads that go straight from the browser to Vercel Blob (see src/lib/media-storage.ts) never
 * pass through the server's upload size limit, so the 5 MB rule is checked again here.
 */
export const rejectOversizedFile: CollectionBeforeChangeHook = ({ data }) => {
  if (typeof data?.filesize === 'number' && data.filesize > MEDIA_MAX_FILE_SIZE) {
    throw new APIError('The file is larger than 5 MB. Upload a smaller file.', 400, null, true)
  }
  return data
}

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Media file', plural: 'Media' },
  admin: {
    group: 'Website content',
    defaultColumns: ['filename', 'alt', 'mimeType', 'filesize', 'updatedAt'],
    description:
      'Photos, logos and your résumé PDF. Allowed: PNG, JPEG, WebP and PDF, up to 5 MB. Visitors can only open files that published content uses.',
  },
  access: {
    read: mediaRead,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  hooks: {
    beforeChange: [rejectOversizedFile],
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
    // `sharp` is not installed (blocked by Windows Smart App Control), so Payload cannot crop
    // or resize. Hide those tools instead of showing options that do nothing.
    crop: false,
    focalPoint: false,
  },
}
