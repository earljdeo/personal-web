import type { EmailFieldValidation, Field, TextFieldSingleValidation } from 'payload'
import { email, text } from 'payload/shared'

import {
  CONTACT_DETAIL_LIMITS,
  EMAIL_MESSAGE,
  hasTooManyDigits,
  isSafeEmail,
  LINKEDIN_MESSAGE,
  PRIVATE_DETAILS_MESSAGE,
  toSafeLinkedinUrl,
} from '../lib/contact-details'

/*
 * Server-side checks for the contact details. Each one runs Payload's own check first (required,
 * length, email format), then the stricter rule from src/lib/contact-details.ts, which the page
 * applies again when it is built.
 */

export const validateContactEmail: EmailFieldValidation = (value, options) => {
  const result = email(value, options)
  if (result !== true) return result
  return !value || isSafeEmail(value) ? true : EMAIL_MESSAGE
}

export const validateLinkedinUrl: TextFieldSingleValidation = (value, options) => {
  const result = text(value, options)
  if (result !== true) return result
  return !value?.trim() || toSafeLinkedinUrl(value) ? true : LINKEDIN_MESSAGE
}

/** Location, time zone and availability: no phone numbers or street addresses. */
export const validateDetailText: TextFieldSingleValidation = (value, options) => {
  const result = text(value, options)
  if (result !== true) return result
  return value && hasTooManyDigits(value) ? PRIVATE_DETAILS_MESSAGE : true
}

/**
 * The fields of Contact section → Contact details. They sit in an unnamed tab, so they are
 * stored as top-level columns (email, linkedin_url, location, timezone, availability).
 */
export const contactDetailFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'email',
        type: 'email',
        label: 'Email',
        required: true,
        validate: validateContactEmail,
        admin: {
          width: '50%',
          description: 'Public email for the Contact rows and the mobile menu.',
        },
      },
      {
        name: 'linkedinUrl',
        type: 'text',
        label: 'LinkedIn profile URL',
        validate: validateLinkedinUrl,
        admin: {
          width: '50%',
          description:
            'Full address, e.g. https://www.linkedin.com/in/deoco. Leave empty to hide it.',
        },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'location',
        type: 'text',
        label: 'Location',
        required: true,
        maxLength: CONTACT_DETAIL_LIMITS.location,
        validate: validateDetailText,
        admin: {
          width: '50%',
          description: 'City or region only, e.g. Central Luzon, Philippines',
        },
      },
      {
        name: 'timezone',
        type: 'text',
        label: 'Time zone',
        maxLength: CONTACT_DETAIL_LIMITS.timezone,
        validate: validateDetailText,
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
    maxLength: CONTACT_DETAIL_LIMITS.availability,
    validate: validateDetailText,
    admin: {
      description:
        'e.g. "US business hours". The Contact row of the hero chapter index reads "Available for US business hours".',
    },
  },
]
