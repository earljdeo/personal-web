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

import type { ContactSection, Home } from '@/payload-types'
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

  describe('Home → Chapter index', () => {
    type ChapterIndex = NonNullable<Home['chapterIndex']>
    type SaveResult = {
      saved: Home | null
      errors: Array<{ path: string; message: string }>
    }

    const VALID: ChapterIndex = {
      aboutProof: '9+ years for clients',
      aboutLinkLabel: 'Read more',
      resumeProof: '6 skill groups',
      resumeShortButtonLabel: 'Download PDF',
      experiencesProof: '20+ apps',
      experiencesButtonLabel: 'See the work',
      contactButtonLabel: 'Send a message',
    }

    /** Saves inside a transaction that is always rolled back, so the database never changes. */
    async function saveAndRollBack(
      chapterIndex: Partial<ChapterIndex>,
      status: 'draft' | 'published',
    ): Promise<SaveResult> {
      const req = await createLocalReq({ context: { disableRevalidate: true } }, payload)
      await initTransaction(req)
      try {
        await payload.updateGlobal({
          slug: 'home',
          data: { chapterIndex: { ...VALID, ...chapterIndex }, _status: status },
          draft: status === 'draft',
          req,
        })
        const saved = await payload.findGlobal({ slug: 'home', draft: true, depth: 0, req })
        return { saved, errors: [] }
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error
        const { errors } = error.data as { errors: SaveResult['errors'] }
        return { saved: null, errors }
      } finally {
        await killTransaction(req)
      }
    }

    const chapterErrors = (result: SaveResult) =>
      result.errors.filter((error) => error.path.startsWith('chapterIndex.'))

    it('saves every chapter index field', async () => {
      const edited = { aboutLinkLabel: 'More about me', contactButtonLabel: 'Write to me' }
      const { saved, errors } = await saveAndRollBack(edited, 'draft')
      expect(errors).toEqual([])
      expect(saved?.chapterIndex).toMatchObject({ ...VALID, ...edited })
    })

    it('refuses to publish a proof line over 160 characters or an empty label', async () => {
      // The empty CI database has no portrait or bio, so publishing reports those too; only the
      // chapter index errors matter here.
      const tooLong = await saveAndRollBack({ aboutProof: 'a'.repeat(161) }, 'published')
      expect(chapterErrors(tooLong)).toEqual([
        expect.objectContaining({ path: 'chapterIndex.aboutProof' }),
      ])

      const emptyLabel = await saveAndRollBack({ contactButtonLabel: '' }, 'published')
      expect(chapterErrors(emptyLabel)).toEqual([
        expect.objectContaining({ path: 'chapterIndex.contactButtonLabel' }),
      ])

      const fits = await saveAndRollBack(
        { aboutProof: 'a'.repeat(160), resumeProof: '' },
        'published',
      )
      expect(chapterErrors(fits)).toEqual([])
    })
  })
})
