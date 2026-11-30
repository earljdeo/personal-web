import {
  BlocksFeature,
  FixedToolbarFeature,
  InlineToolbarFeature,
  ParagraphFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

import { ChipBlock } from '../blocks/Chip'
import { imageField, rowLabelAdmin } from '../fields/shared'
import { SECTION_TARGET_OPTIONS, contentGlobal } from './shared'

/** Paragraphs and chips only: no headings, links or formatting, so the bio always matches the design. */
const bioEditor = lexicalEditor({
  features: () => [
    ParagraphFeature(),
    FixedToolbarFeature(),
    InlineToolbarFeature(),
    BlocksFeature({ inlineBlocks: [ChipBlock] }),
  ],
})

function buttonGroup(name: string, label: string, defaults: { label: string; target: string }) {
  return {
    name,
    type: 'group' as const,
    label,
    fields: [
      {
        type: 'row' as const,
        fields: [
          {
            name: 'label',
            type: 'text' as const,
            label: 'Button text',
            required: true,
            defaultValue: defaults.label,
            admin: { width: '50%' },
          },
          {
            name: 'target',
            type: 'select' as const,
            label: 'Scrolls to',
            required: true,
            defaultValue: defaults.target,
            options: SECTION_TARGET_OPTIONS,
            admin: { width: '50%' },
          },
        ],
      },
    ],
  }
}

export const Home = contentGlobal({
  slug: 'home',
  label: 'Home (hero)',
  admin: {
    description:
      'The first screen: greeting, bio, buttons, portrait, "Now" card and stats. Your name and job title come from Site settings.',
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Intro & bio',
          fields: [
            {
              name: 'greeting',
              type: 'text',
              label: 'Greeting',
              required: true,
              maxLength: 24,
              defaultValue: 'Hello, I’m',
              admin: {
                description:
                  'Small line above your name, typed out letter by letter, e.g. "Hello, I’m".',
              },
            },
            {
              name: 'bio',
              type: 'richText',
              label: 'Bio',
              required: true,
              editor: bioEditor,
              admin: {
                description:
                  'Two short paragraphs. To add a highlighted chip, type "/" and choose Chip (or use + in the toolbar). Click a chip to change its words, icon or style.',
              },
            },
          ],
        },
        {
          label: 'Buttons',
          fields: [
            buttonGroup('primaryButton', 'Main button (orange)', {
              label: 'View Experience',
              target: 'experiences',
            }),
            buttonGroup('secondaryButton', 'Second button (outlined)', {
              label: 'Contact Me',
              target: 'contact',
            }),
          ],
        },
        {
          label: 'Portrait & Now card',
          fields: [
            imageField({
              name: 'portrait',
              label: 'Portrait photo',
              description:
                'Portrait-shaped photo (about 5:6, at least 880 × 1056 px). JPEG or WebP. Your face should be fully visible.',
              required: true,
            }),
            {
              name: 'nowCard',
              type: 'group',
              label: '"Now" card',
              admin: { description: 'The small card over the portrait (desktop only).' },
              fields: [
                {
                  name: 'show',
                  type: 'checkbox',
                  label: 'Show the "Now" card',
                  defaultValue: true,
                },
                {
                  type: 'row',
                  admin: { condition: (_, siblingData) => Boolean(siblingData?.show) },
                  fields: [
                    {
                      name: 'label',
                      type: 'text',
                      label: 'Label',
                      defaultValue: 'Now',
                      admin: { width: '20%' },
                    },
                    {
                      name: 'title',
                      type: 'text',
                      label: 'What you are doing now',
                      admin: {
                        width: '40%',
                        description: 'e.g. Senior Frontend Engineer · Gravstein Norge',
                      },
                    },
                    {
                      name: 'details',
                      type: 'text',
                      label: 'Details',
                      admin: {
                        width: '40%',
                        description:
                          'Optional. e.g. Remote · Full-time. Leave empty to hide this line.',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Stats',
          fields: [
            {
              name: 'stats',
              type: 'array',
              label: 'Stats',
              labels: { singular: 'Stat', plural: 'Stats' },
              maxRows: 4,
              admin: {
                description: 'Up to 4 numbers shown under the hero. Drag to reorder.',
                ...rowLabelAdmin,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'value',
                      type: 'text',
                      label: 'Number',
                      required: true,
                      maxLength: 8,
                      admin: { width: '20%', description: 'e.g. 9+' },
                    },
                    {
                      name: 'label',
                      type: 'text',
                      label: 'Label',
                      required: true,
                      admin: { width: '40%', description: 'e.g. Years building web platforms' },
                    },
                    {
                      name: 'shortLabel',
                      type: 'text',
                      label: 'Shorter label for phones (optional)',
                      admin: { width: '40%', description: 'Leave empty to use the label.' },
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
