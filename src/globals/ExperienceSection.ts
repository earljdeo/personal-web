import { sectionHeaderFields } from '../fields/shared'
import { contentGlobal } from './shared'

export const ExperienceSection = contentGlobal({
  slug: 'experience-section',
  label: 'Experience section',
  admin: {
    description:
      'Headings for the Experience section and the Selected projects section. The jobs and projects themselves are edited in "Experiences" and "Projects".',
  },
  fields: [
    ...sectionHeaderFields({ titleExample: 'Experience' }),
    {
      type: 'row',
      fields: [
        {
          name: 'projectsTitle',
          type: 'text',
          label: 'Projects heading',
          defaultValue: 'Selected projects',
          admin: { width: '50%' },
        },
        {
          name: 'projectsNote',
          type: 'text',
          label: 'Note next to the projects heading',
          admin: {
            width: '50%',
            description: 'e.g. "Client work at Ignite Visibility". Shown in small capitals.',
          },
        },
      ],
    },
  ],
})
