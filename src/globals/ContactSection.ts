import { contactDetailFields } from '../fields/contact-details'
import { rowLabelAdmin, sectionHeaderFields } from '../fields/shared'
import { CONTACT_DETAIL_LIMITS } from '../lib/contact-details'
import { contentGlobal } from './shared'

type TextRowField = {
  name: string
  label: string
  /** Pre-filled wording. Leave it out for optional text that starts empty. */
  defaultValue?: string
  /** Most of the form text must be filled in, so this defaults to true. */
  required?: boolean
  description?: string
}

function textRow(fields: TextRowField[]) {
  return {
    type: 'row' as const,
    fields: fields.map(({ required = true, description, ...field }) => ({
      ...field,
      type: 'text' as const,
      required,
      admin: {
        width: `${Math.floor(100 / fields.length)}%`,
        ...(description ? { description } : {}),
      },
    })),
  }
}

export const ContactSection = contentGlobal({
  slug: 'contact-section',
  label: 'Contact section',
  admin: {
    description:
      'The Contact section: heading, your contact details, the contact rows and the form text. Your contact details also appear in the hero, the time-zone line and facts in About me, the LinkedIn pill by the testimonials and the footer.',
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Heading',
          fields: sectionHeaderFields({ titleExample: 'Let’s work together' }),
        },
        {
          label: 'Contact details',
          description:
            'Your public contact details, used across the whole site: the hero, the time-zone line and facts in About me, the LinkedIn pill by the testimonials, the contact rows below and the footer. Never add a phone number or street address.',
          fields: [
            ...contactDetailFields,
            {
              name: 'methods',
              type: 'array',
              label: 'Contact rows',
              labels: { singular: 'Contact row', plural: 'Contact rows' },
              maxRows: 4,
              admin: {
                description:
                  'Pick which details to show in the Contact section, and in which order. The values come from the fields above.',
                ...rowLabelAdmin,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'type',
                      type: 'select',
                      label: 'Show',
                      required: true,
                      options: [
                        { label: 'Email (link)', value: 'email' },
                        { label: 'LinkedIn (link)', value: 'linkedin' },
                        { label: 'Location', value: 'location' },
                        { label: 'Availability', value: 'availability' },
                      ],
                      admin: { width: '50%' },
                    },
                    {
                      name: 'label',
                      type: 'text',
                      label: 'Label',
                      required: true,
                      maxLength: CONTACT_DETAIL_LIMITS.label,
                      admin: { width: '50%', description: 'Small heading on the row, e.g. Email.' },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Form text',
          description:
            'Wording of the contact form. The error messages are fixed in code so they always match the checks.',
          fields: [
            {
              name: 'form',
              type: 'group',
              label: false,
              fields: [
                textRow([
                  { name: 'title', label: 'Form title', defaultValue: 'Send a message' },
                  {
                    name: 'hint',
                    label: 'Hint under the title',
                    defaultValue: 'All fields are required.',
                  },
                ]),
                textRow([
                  { name: 'nameLabel', label: 'Name label', defaultValue: 'Name' },
                  { name: 'namePlaceholder', label: 'Name placeholder', defaultValue: 'Your name' },
                ]),
                textRow([
                  { name: 'emailLabel', label: 'Email label', defaultValue: 'Email' },
                  {
                    name: 'emailPlaceholder',
                    label: 'Email placeholder',
                    defaultValue: 'name@company.com',
                  },
                ]),
                textRow([
                  { name: 'messageLabel', label: 'Message label', defaultValue: 'Message' },
                  {
                    name: 'messagePlaceholder',
                    label: 'Message placeholder',
                    defaultValue: 'Tell me about the role or project…',
                  },
                ]),
                textRow([
                  { name: 'submitLabel', label: 'Send button', defaultValue: 'Send Message' },
                  {
                    name: 'privacyNote',
                    label: 'Privacy note',
                    required: false,
                    description:
                      'Optional. Small note next to the Send button. Leave empty to hide it.',
                  },
                ]),
                textRow([
                  { name: 'successTitle', label: 'Success title', defaultValue: 'Message sent' },
                  {
                    name: 'successBody',
                    label: 'Success text',
                    defaultValue:
                      'Thanks for reaching out. I’ll reply to the email address you provided.',
                  },
                ]),
                textRow([
                  {
                    name: 'sendAnotherLabel',
                    label: '"Send another" button',
                    defaultValue: 'Send another message',
                  },
                ]),
              ],
            },
          ],
        },
      ],
    },
  ],
})
