import type { EmailField, Field, TextField } from 'payload'

import { contentGlobal } from './shared'

export const SiteSettings = contentGlobal({
  slug: 'site-settings',
  label: 'Site settings',
  group: 'Settings',
  admin: {
    description:
      'Your name, job title, menu labels and SEO, used across the whole site. Your email, LinkedIn, location, time zone and availability are edited in Contact section → Contact details.',
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Identity',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'displayName',
                  type: 'text',
                  label: 'Display name',
                  required: true,
                  maxLength: 30,
                  admin: {
                    width: '50%',
                    description:
                      'Short name for the nav, the big hero heading and the footer, e.g. "Deo Co".',
                  },
                },
                {
                  name: 'fullName',
                  type: 'text',
                  label: 'Full name',
                  required: true,
                  admin: { width: '50%', description: 'e.g. Earl Johndeo Rafael Co' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'jobTitle',
                  type: 'text',
                  label: 'Job title',
                  required: true,
                  admin: { width: '50%', description: 'e.g. Senior Frontend Engineer' },
                },
                {
                  name: 'monogram',
                  type: 'text',
                  label: 'Logo letters',
                  required: true,
                  maxLength: 3,
                  admin: {
                    width: '50%',
                    description: 'Letters in the orange logo square, e.g. "DC".',
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'Navigation',
          description: 'Labels of the menu links. Each link scrolls to its section.',
          fields: [
            {
              name: 'navLabels',
              type: 'group',
              label: false,
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'home',
                      type: 'text',
                      label: 'Home link',
                      required: true,
                      defaultValue: 'Home',
                    },
                    {
                      name: 'about',
                      type: 'text',
                      label: 'About link',
                      required: true,
                      defaultValue: 'About Me',
                    },
                    {
                      name: 'resume',
                      type: 'text',
                      label: 'Resume link',
                      required: true,
                      defaultValue: 'Resume',
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'experiences',
                      type: 'text',
                      label: 'Experiences link',
                      required: true,
                      defaultValue: 'Experiences',
                    },
                    {
                      name: 'contact',
                      type: 'text',
                      label: 'Contact link',
                      required: true,
                      defaultValue: 'Contact',
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'SEO',
          description: 'How the site appears in search results and link previews.',
          fields: [
            {
              name: 'seo',
              type: 'group',
              label: false,
              fields: [
                {
                  name: 'title',
                  type: 'text',
                  label: 'Page title',
                  maxLength: 70,
                  admin: {
                    description:
                      'Shown in the browser tab and search results. Leave empty to use the display name and job title.',
                  },
                },
                {
                  name: 'description',
                  type: 'textarea',
                  label: 'Description',
                  maxLength: 160,
                  admin: { description: 'One sentence for search results, up to 160 characters.' },
                },
              ],
            },
          ],
        },
      ],
    },
    // RETIRED: these moved to Contact section → Contact details. They stay hidden for one
    // release so their database columns are kept, which lets an instant rollback to the previous
    // deployment (which still reads them) keep working. Remove them in a later release with a
    // migration that drops the columns.
    ...retiredFields([
      { name: 'location', type: 'text', label: 'Location (retired)' },
      { name: 'timezone', type: 'text', label: 'Time zone (retired)' },
      { name: 'availability', type: 'text', label: 'Availability (retired)' },
      { name: 'email', type: 'email', label: 'Email (retired)' },
      {
        name: 'linkedinUrl',
        type: 'text',
        label: 'LinkedIn profile URL (retired)',
        validate: (value: string | null | undefined) =>
          !value || /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/.+/i.test(value)
            ? true
            : 'Enter your full LinkedIn URL, starting with https://www.linkedin.com/',
      },
    ]),
  ],
})

/** Kept in the database but hidden in the admin and never required. */
function retiredFields(fields: Array<TextField | EmailField>): Field[] {
  return fields.map((field) => ({ ...field, required: false, admin: { hidden: true } }))
}
