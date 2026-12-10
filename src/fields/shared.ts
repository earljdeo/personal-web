import type { Field, SelectField, TextField, UploadField } from 'payload'

import { toSafeExternalUrl } from '../lib/format'
import { CONTENT_ICON_OPTIONS } from '../lib/icons'
import { RASTER_IMAGE_MIME_TYPES, SVG_MIME_TYPE } from '../lib/media-types'

const ROW_LABEL = '/components/admin/row-label#RowLabel'

/** Shows each array row by its content (e.g. "9+ · Years building…") instead of "Row 01". */
export const rowLabelAdmin = { components: { RowLabel: ROW_LABEL } } as const

export function iconField({
  defaultValue,
  width,
}: { defaultValue?: string; width?: string } = {}): SelectField {
  return {
    name: 'icon',
    type: 'select',
    label: 'Icon',
    required: true,
    defaultValue,
    options: CONTENT_ICON_OPTIONS,
    admin: {
      description: 'Pick from the built-in icons. They match the site style automatically.',
      width,
    },
  }
}

type ImageFieldOptions = {
  name: string
  label: string
  description: string
  required?: boolean
  width?: string
  /**
   * Also accept SVG drawings. Only for project and job logos, which are always shown in an <img>,
   * where an SVG can't run anything. Every other image field stays PNG, JPEG or WebP.
   */
  allowSvg?: boolean
}

/** Optional https:// link check, shared by project and testimonial links. */
export function validateHttpsUrl(value: string | null | undefined): true | string {
  if (!value) return true
  return toSafeExternalUrl(value)?.startsWith('https://')
    ? true
    : 'Enter a full https:// address, e.g. https://example.com.'
}

/** Upload field limited to images from the Media library. */
export function imageField({
  name,
  label,
  description,
  required = false,
  width,
  allowSvg = false,
}: ImageFieldOptions): UploadField {
  // Payload applies this filter in the file picker and checks it again on the server when saving.
  const mimeTypes = allowSvg ? [...RASTER_IMAGE_MIME_TYPES, SVG_MIME_TYPE] : RASTER_IMAGE_MIME_TYPES
  return {
    name,
    type: 'upload',
    relationTo: 'media',
    label,
    required,
    filterOptions: { mimeType: { in: mimeTypes } },
    admin: {
      description: allowSvg ? description : `${description} SVG isn’t allowed here.`,
      width,
    },
  }
}

/** Title + intro text at the top of a page section. */
export function sectionHeaderFields(options: {
  titleExample: string
  withMobileLede?: boolean
}): Field[] {
  const fields: Field[] = [
    {
      name: 'title',
      type: 'text',
      label: 'Section title',
      required: true,
      admin: { description: `The large heading of this section, e.g. "${options.titleExample}".` },
    },
    {
      name: 'lede',
      type: 'textarea',
      label: 'Intro text',
      admin: { description: 'One or two sentences under the title. Leave empty to hide it.' },
    },
  ]

  if (options.withMobileLede) {
    fields.push({
      name: 'mobileLede',
      type: 'textarea',
      label: 'Intro text on phones (optional)',
      admin: { description: 'Shorter intro for phones. Leave empty to use the intro text above.' },
    })
  }

  return fields
}

export function shortTextField(
  name: string,
  label: string,
  description: string,
  extra: Partial<TextField> = {},
): TextField {
  return { name, type: 'text', label, admin: { description }, ...extra } as TextField
}
