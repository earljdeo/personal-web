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
                    description: 'Letters in the round pill at the start of the menu, e.g. "DC".',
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
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'projects',
                      type: 'text',
                      label: 'Projects link',
                      required: true,
                      defaultValue: 'Projects',
                    },
                    {
                      name: 'testimonials',
                      type: 'text',
                      label: 'Testimonials link',
                      required: true,
                      defaultValue: 'Testimonials',
                      admin: { description: 'Hidden while no testimonial is published.' },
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
