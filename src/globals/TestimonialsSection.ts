import { contentGlobal } from './shared'

export const TestimonialsSection = contentGlobal({
  slug: 'testimonials-section',
  label: 'Testimonials section',
  admin: {
    description:
      'The heading of the testimonials section. The quotes are edited in "Testimonials". The LinkedIn pill links to Contact section → Contact details → LinkedIn profile URL.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'text',
          label: 'Section title',
          required: true,
          defaultValue: 'In their words',
          admin: { width: '50%', description: 'The large heading, e.g. "In their words".' },
        },
        {
          name: 'linkLabel',
          type: 'text',
          label: 'LinkedIn pill text',
          required: true,
          defaultValue: 'View on LinkedIn',
          admin: {
            width: '50%',
            description: 'Hidden while Contact details has no LinkedIn profile URL.',
          },
        },
      ],
    },
  ],
})
