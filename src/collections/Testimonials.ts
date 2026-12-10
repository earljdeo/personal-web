import type { CollectionConfig } from 'payload'

import { isAdmin, publishedOrAdmin } from '../access'
import { validateHttpsUrl } from '../fields/shared'
import {
  revalidateAfterCollectionChange,
  revalidateAfterCollectionDelete,
} from '../hooks/revalidate-site'

export const Testimonials: CollectionConfig = {
  slug: 'testimonials',
  labels: { singular: 'Testimonial', plural: 'Testimonials' },
  // Drag-and-drop ordering in the list view; the site shows testimonials in this order.
  orderable: true,
  admin: {
    group: 'Website content',
    useAsTitle: 'name',
    defaultColumns: ['name', 'company', '_status'],
    description:
      'Quotes in the testimonials section. Drag the rows in this list to change the order on the site. Only published testimonials are shown; the section hides while none is published.',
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
      name: 'quote',
      type: 'textarea',
      label: 'Quote',
      required: true,
      maxLength: 1500,
      admin: {
        rows: 8,
        description: 'Word for word, without quotation marks: the site adds them.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'name',
          type: 'text',
          label: 'Name',
          required: true,
          maxLength: 80,
          admin: { width: '33%' },
        },
        {
          name: 'role',
          type: 'text',
          label: 'Role',
          required: true,
          maxLength: 120,
          admin: { width: '33%', description: 'e.g. Engineering Manager' },
        },
        {
          name: 'company',
          type: 'text',
          label: 'Company',
          required: true,
          maxLength: 120,
          admin: { width: '33%' },
        },
      ],
    },
    {
      name: 'sourceUrl',
      type: 'text',
      label: 'Link to the recommendation (optional)',
      admin: {
        description:
          'The recommendation on LinkedIn, as a full https:// address. When set, the name links to it.',
      },
      validate: validateHttpsUrl,
    },
  ],
}
