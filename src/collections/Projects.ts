import type { CollectionConfig } from 'payload'

import { isAdmin, publishedOrAdmin } from '../access'
import { imageField } from '../fields/shared'
import {
  revalidateAfterCollectionChange,
  revalidateAfterCollectionDelete,
} from '../hooks/revalidate-site'
import { toSafeExternalUrl } from '../lib/format'

export const Projects: CollectionConfig = {
  slug: 'projects',
  labels: { singular: 'Project', plural: 'Projects' },
  // Drag-and-drop ordering in the list view; the site shows projects in this order.
  orderable: true,
  admin: {
    group: 'Website content',
    useAsTitle: 'title',
    defaultColumns: ['title', 'kicker', '_status'],
    description:
      'Cards under "Selected projects". Drag the rows in this list to change the order on the site.',
  },
  access: {
    read: publishedOrAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  versions: { drafts: true, maxPerDoc: 20 },
  hooks: {
    afterChange: [revalidateAfterCollectionChange],
    afterDelete: [revalidateAfterCollectionDelete],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Project name',
      required: true,
      admin: { description: 'e.g. SelectQuote Digital Platform' },
    },
    {
      name: 'kicker',
      type: 'text',
      label: 'Category line',
      admin: { description: 'Small text next to the logo, e.g. "Insurance · 10 properties".' },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
      required: true,
      maxLength: 400,
      admin: { description: 'Two or three sentences about what you built.' },
    },
    {
      name: 'stack',
      type: 'text',
      hasMany: true,
      label: 'Tech stack',
      admin: { description: 'Type a technology and press Enter to add it as a tag, e.g. React.' },
    },
    {
      type: 'row',
      fields: [
        imageField({
          name: 'logo',
          label: 'Logo',
          description:
            'PNG with a transparent background (about 64px tall), or a plain SVG up to 256 KB. Shown 32px tall on the card.',
          width: '50%',
          allowSvg: true,
        }),
        imageField({
          name: 'logoOnDark',
          label: 'Logo for dark backgrounds (optional)',
          description:
            'A light or white version for the dark site, as PNG or plain SVG. When set, it is used instead of the logo.',
          width: '50%',
          allowSvg: true,
        }),
      ],
    },
    {
      name: 'url',
      type: 'text',
      label: 'Link (optional)',
      admin: {
        description:
          'A public page about the project (https://…). When set, the whole card becomes a link.',
      },
      validate: (value: string | null | undefined) => {
        if (!value) return true
        return toSafeExternalUrl(value)?.startsWith('https://')
          ? true
          : 'Enter a full https:// address, e.g. https://example.com.'
      },
    },
  ],
}
