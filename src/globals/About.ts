import { iconField, imageField, rowLabelAdmin, sectionHeaderFields } from '../fields/shared'
import { contentGlobal } from './shared'

export const About = contentGlobal({
  slug: 'about',
  label: 'About me',
  admin: {
    description:
      'The About Me section: your full name, profile facts, summary, industries, highlight cards and fun facts. The large statement at the top is the bio in Home; the time-zone line comes from Contact section → Contact details.',
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Heading',
          fields: sectionHeaderFields({ titleExample: 'Earl Johndeo Rafael Co' }),
        },
        {
          label: 'Profile card',
          fields: [
            imageField({
              name: 'avatar',
              label: 'Avatar photo',
              description: 'Square photo shown as a 96px circle, at least 192 × 192 px.',
            }),
            {
              type: 'row',
              fields: [
                {
                  name: 'subtitle',
                  type: 'text',
                  label: 'Line under your name',
                  // Not shown in the v3 design; kept (hidden) so a rollback still has it.
                  admin: {
                    hidden: true,
                    width: '50%',
                    description: 'e.g. Goes by Deo · Senior Frontend Engineer',
                  },
                },
                {
                  name: 'shortSubtitle',
                  type: 'text',
                  label: 'Shorter line for phones (optional)',
                  admin: {
                    hidden: true,
                    width: '50%',
                    description: 'e.g. Goes by Deo. Leave empty to use the line above.',
                  },
                },
              ],
            },
            {
              name: 'facts',
              type: 'array',
              label: 'Facts',
              labels: { singular: 'Fact', plural: 'Facts' },
              maxRows: 8,
              admin: {
                description:
                  'Rows in the profile card. Location and availability can come straight from Contact section → Contact details, so you only update them once.',
                ...rowLabelAdmin,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'label',
                      type: 'text',
                      label: 'Label',
                      required: true,
                      admin: { width: '30%', description: 'e.g. Location' },
                    },
                    {
                      name: 'source',
                      type: 'select',
                      label: 'Value',
                      required: true,
                      defaultValue: 'custom',
                      options: [
                        { label: 'Type my own text', value: 'custom' },
                        { label: 'Location (from Contact section)', value: 'location' },
                        { label: 'Availability (from Contact section)', value: 'availability' },
                      ],
                      admin: { width: '30%' },
                    },
                    {
                      name: 'value',
                      type: 'text',
                      label: 'Text',
                      admin: {
                        width: '40%',
                        condition: (_, siblingData) => siblingData?.source === 'custom',
                        description: 'e.g. 9+ years',
                      },
                      validate: (
                        value: string | null | undefined,
                        { siblingData }: { siblingData: Record<string, unknown> },
                      ) =>
                        siblingData?.source !== 'custom' ||
                        Boolean(value?.trim()) ||
                        'Enter the text for this fact.',
                    },
                  ],
                },
                {
                  name: 'hideOnMobile',
                  type: 'checkbox',
                  label: 'Hide on phones',
                  defaultValue: false,
                },
              ],
            },
          ],
        },
        {
          label: 'Summary',
          fields: [
            {
              name: 'summaryLead',
              type: 'textarea',
              label: 'Summary (large text)',
              required: true,
              admin: { rows: 3, description: 'One or two sentences in larger type.' },
            },
            {
              name: 'summaryBody',
              type: 'textarea',
              label: 'Summary (body text)',
              admin: { rows: 5, description: 'A short paragraph under the large text.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'industriesLabel',
                  type: 'text',
                  label: 'Industries heading',
                  defaultValue: 'Industries',
                  admin: { width: '30%' },
                },
                {
                  name: 'industries',
                  type: 'text',
                  hasMany: true,
                  label: 'Industries',
                  admin: {
                    width: '70%',
                    description: 'Type an industry and press Enter to add it as a tag.',
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'Highlight cards',
          fields: [
            {
              name: 'infoCards',
              type: 'array',
              label: 'Highlight cards',
              labels: { singular: 'Card', plural: 'Cards' },
              maxRows: 4,
              admin: {
                description:
                  'Cards such as Leadership and Education, shown as columns beside Industries. The card icon is not shown in the current design.',
                ...rowLabelAdmin,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    iconField({ width: '30%' }),
                    {
                      name: 'title',
                      type: 'text',
                      label: 'Title',
                      required: true,
                      admin: { width: '70%', description: 'e.g. Education' },
                    },
                  ],
                },
                {
                  name: 'body',
                  type: 'textarea',
                  label: 'Text',
                  required: true,
                  admin: {
                    rows: 3,
                    description: 'Line breaks are kept. With several lines, the first is bold.',
                  },
                },
                {
                  name: 'tags',
                  type: 'text',
                  hasMany: true,
                  label: 'Orange tags (optional)',
                  admin: {
                    description:
                      'e.g. awards, listed under the text. Type and press Enter to add each one.',
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'Fun facts',
          fields: [
            {
              type: 'row',
              fields: [
                // RETIRED: the small heading above the title is no longer shown (no heading has
                // an eyebrow any more). Kept hidden so an instant rollback still finds its
                // column; a later release drops it.
                {
                  name: 'funFactsEyebrow',
                  type: 'text',
                  label: 'Small heading (retired)',
                  defaultValue: 'Passions & fun facts',
                  admin: { hidden: true },
                },
                {
                  name: 'funFactsTitle',
                  type: 'text',
                  label: 'Title',
                  defaultValue: 'When I’m not shipping code',
                },
              ],
            },
            {
              name: 'funFacts',
              type: 'array',
              label: 'Fun facts',
              labels: { singular: 'Fun fact', plural: 'Fun facts' },
              maxRows: 12,
              admin: {
                description:
                  'Small tiles with an icon and a word or two. Up to seven fit in one row on desktop, four on tablets.',
                ...rowLabelAdmin,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    iconField({ width: '50%' }),
                    {
                      name: 'label',
                      type: 'text',
                      label: 'Label',
                      required: true,
                      maxLength: 24,
                      admin: { width: '50%', description: 'e.g. Coffee lover' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
})
