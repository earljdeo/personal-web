import { rowLabelAdmin, sectionHeaderFields } from '../fields/shared'
import { contentGlobal } from './shared'

export const Resume = contentGlobal({
  slug: 'resume',
  label: 'Resume & skills',
  admin: {
    description:
      'The Skills section and your résumé PDF. The PDF is used by the menu pill, the phone menu and the résumé band under the skills.',
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Heading',
          fields: sectionHeaderFields({ titleExample: 'Skills & toolkit', withMobileLede: true }),
        },
        {
          label: 'Skill groups',
          fields: [
            {
              name: 'marqueeSkills',
              type: 'text',
              hasMany: true,
              label: 'Skills in the moving strip',
              maxRows: 12,
              admin: {
                description:
                  'The big moving strip above the skill groups. Type a skill and press Enter to add it; drag tags to reorder. Up to 12. Leave empty to hide the strip.',
              },
            },
            {
              name: 'skillGroups',
              type: 'array',
              label: 'Skill groups',
              labels: { singular: 'Skill group', plural: 'Skill groups' },
              maxRows: 12,
              admin: {
                description:
                  'Groups of skills, shown as ruled columns: three per row on desktop. The skill count ("10 skills") is worked out automatically.',
                ...rowLabelAdmin,
              },
              fields: [
                {
                  name: 'title',
                  type: 'text',
                  label: 'Group name',
                  required: true,
                  admin: { description: 'e.g. Frontend. Shown in capitals.' },
                },
                {
                  name: 'skills',
                  type: 'text',
                  hasMany: true,
                  label: 'Skills',
                  required: true,
                  minRows: 1,
                  admin: {
                    description: 'Type a skill and press Enter to add it. Drag tags to reorder.',
                  },
                },
                {
                  name: 'openOnMobile',
                  type: 'checkbox',
                  label: 'Start open on phones',
                  defaultValue: false,
                  // Groups no longer fold on phones; kept (hidden) so a rollback still has it.
                  admin: {
                    hidden: true,
                    description:
                      'On phones the groups are collapsible. Tick the ones that start open.',
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'Résumé PDF & banner',
          fields: [
            {
              name: 'resumeFile',
              type: 'upload',
              relationTo: 'media',
              label: 'Résumé PDF',
              filterOptions: { mimeType: { equals: 'application/pdf' } },
              admin: {
                description:
                  'Upload your résumé as a PDF (up to 5 MB). While this is empty, the download buttons and banner are hidden.',
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'downloadLabel',
                  type: 'text',
                  label: 'Download button text',
                  required: true,
                  defaultValue: 'Download Resume (PDF)',
                  admin: {
                    width: '50%',
                    description: 'Used in the résumé band and the phone menu.',
                  },
                },
                {
                  name: 'shortDownloadLabel',
                  type: 'text',
                  label: 'Short button text (nav bar)',
                  required: true,
                  defaultValue: 'Resume (PDF)',
                  admin: { width: '50%' },
                },
              ],
            },
            {
              name: 'banner',
              type: 'group',
              label: 'Download banner',
              fields: [
                {
                  type: 'row',
                  fields: [
                    // RETIRED: the small heading above the title is no longer shown. Kept hidden
                    // so an instant rollback still finds its column; a later release drops it.
                    {
                      name: 'eyebrow',
                      type: 'text',
                      label: 'Small heading (retired)',
                      defaultValue: 'Full resume',
                      admin: { hidden: true },
                    },
                    {
                      name: 'title',
                      type: 'text',
                      label: 'Title',
                      admin: { description: 'e.g. your full name.' },
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'description',
                      type: 'text',
                      label: 'Line under the title',
                      admin: {
                        width: '60%',
                        description:
                          'e.g. Senior Frontend Engineer · 9+ years · Central Luzon, Philippines (UTC+8)',
                      },
                    },
                    {
                      name: 'shortDescription',
                      type: 'text',
                      label: 'Shorter line for phones (optional)',
                      admin: { width: '40%' },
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
