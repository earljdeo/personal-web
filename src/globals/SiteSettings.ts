import { contentGlobal } from './shared'

export const SiteSettings = contentGlobal({
  slug: 'site-settings',
  label: 'Site settings',
  group: 'Settings',
  admin: {
    description:
      'Your name, title, location and contact details. They are used across the whole site (nav, hero, About, Contact, footer), so you only change them here.',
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
          label: 'Location & availability',
          description: 'Shown in the availability badge, the About facts, Contact and the footer.',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'location',
                  type: 'text',
                  label: 'Location',
                  required: true,
                  admin: { width: '50%', description: 'e.g. Central Luzon, Philippines' },
                },
                {
                  name: 'timezone',
                  type: 'text',
                  label: 'Time zone',
                  admin: {
                    width: '50%',
                    description: 'e.g. UTC+8. Shown in brackets after the location.',
                  },
                },
              ],
            },
            {
              name: 'availability',
              type: 'text',
              label: 'Availability',
              required: true,
              admin: {
                description:
                  'e.g. "US business hours". The badge reads "Available for US business hours".',
              },
            },
          ],
        },
        {
          label: 'Contact details',
          fields: [
            {
              name: 'email',
              type: 'email',
              label: 'Email',
              required: true,
              admin: { description: 'Public email shown in Contact and the mobile menu.' },
            },
            {
              name: 'linkedinUrl',
              type: 'text',
              label: 'LinkedIn profile URL',
              admin: {
                description:
                  'Full address, e.g. https://www.linkedin.com/in/deoco. Leave empty to hide it.',
              },
              validate: (value: string | null | undefined) =>
                !value || /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/.+/i.test(value)
                  ? true
                  : 'Enter your full LinkedIn URL, starting with https://www.linkedin.com/',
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
  ],
})
