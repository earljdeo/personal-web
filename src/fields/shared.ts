import type { Field, SelectField, TextField, UploadField } from 'payload'

import { CONTENT_ICON_OPTIONS } from '../lib/icons'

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
}

/** Upload field limited to images from the Media library. */
export function imageField({
  name,
  label,
  description,
  required = false,
  width,
}: ImageFieldOptions): UploadField {
  return {
    name,
    type: 'upload',
    relationTo: 'media',
    label,
    required,
    filterOptions: { mimeType: { in: ['image/png', 'image/jpeg', 'image/webp'] } },
    admin: { description, width },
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
