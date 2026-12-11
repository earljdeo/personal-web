import type { CollectionConfig } from 'payload'

import { isAdmin, publishedOrAdmin } from '../access'
import { imageField, rowLabelAdmin } from '../fields/shared'
import {
  revalidateAfterCollectionChange,
  revalidateAfterCollectionDelete,
} from '../hooks/revalidate-site'

export const Experiences: CollectionConfig = {
  slug: 'experiences',
  labels: { singular: 'Experience', plural: 'Experiences' },
  admin: {
    group: 'Website content',
    useAsTitle: 'role',
    defaultColumns: ['role', 'company', 'startDate', 'isCurrent', '_status'],
    description:
      'Jobs, one full-screen slide each in the Experience section. They are sorted by start date automatically, newest first.',
    listSearchableFields: ['role', 'company'],
  },
  defaultSort: '-startDate',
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
      type: 'row',
      fields: [
        {
          name: 'role',
          type: 'text',
          label: 'Job title',
          required: true,
          admin: { description: 'e.g. Senior Frontend Engineer', width: '50%' },
        },
        {
          name: 'company',
          type: 'text',
          label: 'Company',
          required: true,
          admin: { description: 'e.g. Gravstein Norge', width: '50%' },
        },
      ],
    },
    {
      name: 'companyContext',
      type: 'text',
      label: 'About the company (optional)',
      admin: {
        description:
          'Shown after the company name, e.g. "Sweden – Norway" or "US digital agency serving enterprise clients".',
      },
    },
    {
      type: 'row',
      fields: [
        imageField({
          name: 'logo',
          label: 'Logo (optional)',
          description:
            'The company logo for this job, as a PNG with a transparent background or a plain SVG up to 256 KB, trimmed to the artwork. Leave empty to show no logo.',
          width: '35%',
          allowSvg: true,
        }),
        imageField({
          name: 'logoOnDark',
          label: 'Logo for dark backgrounds (optional)',
          description:
            'A light version for the black job slides, as PNG or plain SVG. When set, it is used instead of the logo.',
          width: '35%',
          allowSvg: true,
        }),
        {
          name: 'logoIncludesName',
          type: 'checkbox',
          label: 'Logo includes the company name (show it larger)',
          defaultValue: false,
          admin: {
            width: '30%',
            description:
              'Tick when the company name is written in the logo, so it is shown larger and stays readable.',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'location',
          type: 'text',
          label: 'Location (optional)',
          admin: { description: 'e.g. Remote', width: '50%' },
        },
        {
          name: 'workType',
          type: 'select',
          label: 'Work type (optional)',
          options: [
            { label: 'Full-time', value: 'full-time' },
            { label: 'Part-time', value: 'part-time' },
            { label: 'Contract', value: 'contract' },
            { label: 'Freelance', value: 'freelance' },
          ],
          admin: {
            description: 'Shown next to the location, e.g. "Remote · Part-time".',
            width: '50%',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'startDate',
          type: 'date',
          label: 'Start month',
          required: true,
          admin: {
            date: { pickerAppearance: 'monthOnly', displayFormat: 'MMM yyyy' },
            description: 'Month you started.',
            width: '33%',
          },
        },
        {
          name: 'isCurrent',
          type: 'checkbox',
          label: 'Current role',
          defaultValue: false,
          admin: {
            description:
              'Tick if you still work here. The end date is hidden and "Present" is shown.',
            width: '33%',
          },
        },
        {
          name: 'endDate',
          type: 'date',
          label: 'End month',
          admin: {
            condition: (_, siblingData) => !siblingData?.isCurrent,
            date: { pickerAppearance: 'monthOnly', displayFormat: 'MMM yyyy' },
            description: 'Month you left.',
            width: '33%',
          },
          validate: (
            value: Date | string | null | undefined,
            { siblingData }: { siblingData: Record<string, unknown> },
          ) => {
            if (siblingData?.isCurrent) return true
            if (!value) return 'Add an end month, or tick "Current role".'
            const start = siblingData?.startDate ? new Date(siblingData.startDate as string) : null
            if (start && new Date(value) < start)
              return 'The end month must be after the start month.'
            return true
          },
        },
      ],
    },
    {
      name: 'highlights',
      type: 'array',
      label: 'Highlights',
      labels: { singular: 'Highlight', plural: 'Highlights' },
      minRows: 1,
      maxRows: 12,
      admin: {
        description: 'Bullet points under the role. Drag to reorder. One achievement per bullet.',
        ...rowLabelAdmin,
      },
      fields: [
        {
          name: 'text',
          type: 'textarea',
          label: 'Highlight',
          required: true,
          maxLength: 400,
          admin: { rows: 2 },
        },
      ],
    },
  ],
}
