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
import { TIME_ZONE_MAX_LENGTH, TIME_ZONE_MESSAGE, toSafeTimeZone } from '../lib/time-zones'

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

/** A time-zone name the live clocks can use, such as Asia/Manila. Empty hides that clock. */
export const validateTimeZone: TextFieldSingleValidation = (value, options) => {
  const result = text(value, options)
  if (result !== true) return result
  return !value?.trim() || toSafeTimeZone(value) ? true : TIME_ZONE_MESSAGE
}

/** One client stop on the About me time-zone line: label, clock zone and zone name. */
function clientStop(name: string, label: string, defaults: [string, string, string]): Field {
  const [stopLabel, timeZone, zoneName] = defaults
  return {
    name,
    type: 'group',
    label,
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'label',
            type: 'text',
            label: 'Label',
            defaultValue: stopLabel,
            maxLength: CONTACT_DETAIL_LIMITS.label,
            validate: validateDetailText,
            admin: { width: '33%', description: 'e.g. US clients' },
          },
          {
            name: 'timeZone',
            type: 'text',
            label: 'Time zone for the clock',
            defaultValue: timeZone,
            maxLength: TIME_ZONE_MAX_LENGTH,
            validate: validateTimeZone,
            admin: { width: '33%', description: 'e.g. America/New_York' },
          },
          {
            name: 'zoneName',
            type: 'text',
            label: 'Zone name',
            defaultValue: zoneName,
            maxLength: CONTACT_DETAIL_LIMITS.zoneName,
            validate: validateDetailText,
            admin: { width: '33%', description: 'Shown under the clock, e.g. Eastern Time' },
          },
        ],
      },
    ],
  }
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
    name: 'clockTimeZone',
    type: 'text',
    label: 'Time zone for the live clock',
    defaultValue: 'Asia/Manila',
    maxLength: TIME_ZONE_MAX_LENGTH,
    validate: validateTimeZone,
    admin: {
      description:
        'A time-zone name such as Asia/Manila. The hero and the time-zone line in About me show your local time with it. Leave empty to hide the clock.',
    },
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
        'Shown as written, e.g. "Working with teams worldwide, across time zones": in the hero, beside your home time on the time-zone line, in About me and in the contact rows.',
    },
  },
  {
    name: 'clientTimeZones',
    type: 'group',
    label: 'Client time zones (the drawn line in About me)',
    admin: {
      description:
        'The two stops before yours on the time-zone line, each with a live clock. Your own stop uses the location, time zone, availability and clock time zone above.',
    },
    fields: [
      clientStop('first', 'First stop', ['US clients', 'America/New_York', 'Eastern Time']),
      clientStop('second', 'Second stop', [
        'European clients',
        'Europe/Oslo',
        'Central European Time',
      ]),
    ],
  },
]
