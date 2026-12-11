import {
  BlocksFeature,
  FixedToolbarFeature,
  InlineToolbarFeature,
  ParagraphFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import type { GroupField, TextField } from 'payload'

import { ChipBlock } from '../blocks/Chip'
import { imageField } from '../fields/shared'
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

/** Longest proof line. Longer text would wrap the one-line rows on wide screens. */
export const CHAPTER_PROOF_MAX_LENGTH = 160
/** Longest button or link label in the chapter index. */
export const CHAPTER_LABEL_MAX_LENGTH = 40

function proofField(name: string, label: string, example: string): TextField {
  return {
    name,
    type: 'text',
    label,
    maxLength: CHAPTER_PROOF_MAX_LENGTH,
    admin: {
      width: '65%',
      description: `e.g. ${example}. Numbers are bolded automatically. Leave empty to hide this line.`,
    },
  }
}

function labelField(name: string, label: string, defaultValue: string): TextField {
  return {
    name,
    type: 'text',
    label,
    required: true,
    maxLength: CHAPTER_LABEL_MAX_LENGTH,
    defaultValue,
    admin: { width: '35%' },
  }
}

/**
 * The four rows under the bio (About Me, Resume, Experiences, Contact): a proof line and an
 * action each. The chapter names come from Site settings → menu labels. Contact's line is built
 * from Contact section → Contact details, so it has no field here.
 */
const chapterIndexGroup: GroupField = {
  name: 'chapterIndex',
  type: 'group',
  label: 'Chapter index',
  admin: {
    hidden: true,
    description:
      'The four rows under the bio. Each has a short proof line and one button. The names come from Site settings → menu labels; the Contact line is built from Contact section → Contact details.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        proofField(
          'aboutProof',
          'About Me: proof line',
          '9+ years for US & European clients · insurance, healthcare',
        ),
        labelField('aboutLinkLabel', 'About Me: link text', 'Read more'),
      ],
    },
    {
      type: 'row',
      fields: [
        proofField(
          'resumeProof',
          'Resume: proof line',
          '6 skill groups · React, Next.js, TypeScript',
        ),
        {
          ...labelField('resumeShortButtonLabel', 'Resume: button text on phones', 'Download PDF'),
          admin: {
            width: '35%',
            description:
              'Wider screens use Resume & skills → "Download button text". Hidden while no résumé PDF is uploaded.',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        proofField(
          'experiencesProof',
          'Experiences: proof line',
          '20+ production apps · 10+ enterprise platforms',
        ),
        {
          ...labelField('experiencesButtonLabel', 'Experiences: button text', 'See the work'),
          admin: { width: '35%', description: 'Also used in the phone menu.' },
        },
      ],
    },
    {
      ...labelField('contactButtonLabel', 'Contact: button text', 'Send a message'),
      admin: {
        description:
          'Also used in the phone menu. The Contact line reads "Available for … · your email", from Contact section → Contact details.',
      },
    },
  ],
}

// RETIRED with the chapter index: the hero's two buttons and its stats are no longer shown. They
// stay hidden for a while so their database columns are kept, which lets an instant rollback to
// the previous deployment (which still reads them) keep working. Names, types and defaults are
// unchanged, so hiding them changes nothing in the database. A later release removes them with
// a migration that drops the columns.
function retiredButtonGroup(
  name: string,
  label: string,
  defaults: { label: string; target: string },
): GroupField {
  return {
    name,
    type: 'group',
    label,
    admin: { hidden: true },
    fields: [
      { name: 'label', type: 'text', label: 'Button text', defaultValue: defaults.label },
      {
        name: 'target',
        type: 'select',
        label: 'Scrolls to',
        defaultValue: defaults.target,
        options: SECTION_TARGET_OPTIONS,
      },
    ],
  }
}

export const Home = contentGlobal({
  slug: 'home',
  label: 'Home (hero)',
  admin: {
    description:
      'The first screen: greeting, portrait and "Now" line. The bio is the large statement at the top of About me. Your name and job title come from Site settings.',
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
                description: 'Small line above your giant name, e.g. "Hello, I’m".',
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
                  'Shown as the large statement at the top of About me. Two short paragraphs. To add a highlighted chip, type "/" and choose Chip (or use + in the toolbar). Click a chip to change its words or style.',
              },
            },
            // Retired with v3 (the pill menu replaced it). Hidden, so its values stay for a rollback.
            chapterIndexGroup,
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
              admin: {
                description:
                  'The line under your job title in the hero, after a yellow dot: "Now: title · details".',
              },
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
      ],
    },
    // RETIRED (see retiredButtonGroup above). They used to sit in the "Buttons" and "Stats" tabs;
    // tabs without a name don't change database names, so moving them out keeps their columns.
    retiredButtonGroup('primaryButton', 'Main button (retired)', {
      label: 'View Experience',
      target: 'experiences',
    }),
    retiredButtonGroup('secondaryButton', 'Second button (retired)', {
      label: 'Contact Me',
      target: 'contact',
    }),
    {
      name: 'stats',
      type: 'array',
      label: 'Stats (retired)',
      labels: { singular: 'Stat', plural: 'Stats' },
      maxRows: 4,
      admin: { hidden: true },
      fields: [
        { name: 'value', type: 'text', label: 'Number', maxLength: 8 },
        { name: 'label', type: 'text', label: 'Label' },
        { name: 'shortLabel', type: 'text', label: 'Shorter label for phones' },
      ],
    },
  ],
})
