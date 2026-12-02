import {
  createLocalReq,
  getPayload,
  initTransaction,
  killTransaction,
  Payload,
  ValidationError,
} from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, expect } from 'vitest'

import type { ContactSection } from '@/payload-types'
import { EMAIL_MESSAGE, LINKEDIN_MESSAGE, PRIVATE_DETAILS_MESSAGE } from '@/lib/contact-details'

let payload: Payload

describe('API', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  it('fetches users', async () => {
    const users = await payload.find({
      collection: 'users',
    })
    expect(users).toBeDefined()
  })

  describe('Contact section → Contact details', () => {
    const validDetails = {
      title: 'Let’s work together',
      email: 'name@example.com',
      linkedinUrl: 'https://www.linkedin.com/in/someone',
      location: 'Central Luzon, Philippines',
      timezone: 'UTC+8',
      availability: 'US business hours',
    } satisfies Partial<ContactSection>

    /**
     * Publishes inside a transaction that is always rolled back, so the test never changes the
     * database, even if a save were wrongly accepted. Returns the validation errors.
     */
    async function publishAndRollBack(data: Partial<ContactSection>) {
      const req = await createLocalReq({ context: { disableRevalidate: true } }, payload)
      await initTransaction(req)
      try {
        await payload.updateGlobal({
          slug: 'contact-section',
          data: { ...validDetails, ...data, _status: 'published' },
          req,
        })
        return []
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error
        return (error.data as { errors: Array<{ path: string; message: string }> }).errors
      } finally {
        await killTransaction(req)
      }
    }

    it('accepts valid details', async () => {
      expect(await publishAndRollBack({})).toEqual([])
    })

    it.each([
      ['linkedinUrl', 'javascript:alert(1)', LINKEDIN_MESSAGE],
      ['linkedinUrl', 'http://www.linkedin.com/in/someone', LINKEDIN_MESSAGE],
      ['linkedinUrl', 'https://user:pw@www.linkedin.com/in/someone', LINKEDIN_MESSAGE],
      ['linkedinUrl', 'https://linkedin.com.example.com/in/someone', LINKEDIN_MESSAGE],
      ['location', 'Call +63 912 345 6789', PRIVATE_DETAILS_MESSAGE],
      ['timezone', '0917 123 4567', PRIVATE_DETAILS_MESSAGE],
      ['availability', '1600 Pennsylvania Ave NW, 20500', PRIVATE_DETAILS_MESSAGE],
      ['email', 'name?bcc=other@example.com', EMAIL_MESSAGE],
    ] as const)('refuses to publish %s = %j', async (path, value, message) => {
      expect(await publishAndRollBack({ [path]: value })).toEqual([
        expect.objectContaining({ path, message }),
      ])
    })
  })
})
