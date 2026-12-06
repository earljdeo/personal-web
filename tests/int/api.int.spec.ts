// @vitest-environment node
// These tests call Payload directly and need no DOM. Uploads also need Node's own Uint8Array:
// jsdom replaces it, and Payload then rejects every uploaded Buffer ("Could not read uploaded
// file for type detection").
import {
  createLocalReq,
  getPayload,
  initTransaction,
  killTransaction,
  Payload,
  type PayloadRequest,
  ValidationError,
} from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, afterAll, expect } from 'vitest'

import type { ContactSection, Home, User } from '@/payload-types'
import { SVG_NAME_MESSAGE } from '@/collections/Media'
import { EMAIL_MESSAGE, LINKEDIN_MESSAGE, PRIVATE_DETAILS_MESSAGE } from '@/lib/contact-details'

import { CLEAN_LOGO, MALICIOUS_SVGS, TINY_PNG } from '../helpers/svg-fixtures'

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

  describe('Media → SVG project logos', () => {
    // CI has no Blob token, so files go to the local media/ folder. Every file created here is
    // deleted at the end; refused files never reach the database or the folder.
    // A new context object for every call: Payload keeps per-request state in it (see
    // src/seed/seed-context.ts).
    const context = () => ({ disableRevalidate: true })
    const createdMedia: number[] = []
    // Same workaround as the seed (src/seed/save-content.ts): global validation needs a user to
    // see media that published content doesn't use yet. Never saved anywhere.
    const ADMIN = { id: 0, collection: 'users', email: 'svg-test@localhost' } as unknown as User

    async function upload(name: string, mimetype: string, content: string | Buffer, alt: string) {
      const data = typeof content === 'string' ? Buffer.from(content, 'utf8') : content
      const doc = await payload.create({
        collection: 'media',
        data: { alt },
        file: { data, mimetype, name, size: data.length },
        context: context(),
      })
      createdMedia.push(doc.id)
      return doc
    }

    const countWithAlt = async (alt: string) =>
      (await payload.count({ collection: 'media', where: { alt: { equals: alt } } })).totalDocs

    /** Publishes a global inside a transaction that is always rolled back; returns `field`'s errors. */
    async function fieldErrors(field: string, save: (req: PayloadRequest) => Promise<unknown>) {
      const req = await createLocalReq({ context: context(), user: ADMIN }, payload)
      await initTransaction(req)
      try {
        await save(req)
        return []
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error
        const { errors } = error.data as { errors: Array<{ path: string; message: string }> }
        return errors.filter((found) => found.path === field)
      } finally {
        await killTransaction(req)
      }
    }

    afterAll(async () => {
      for (const id of createdMedia) {
        await payload.delete({ collection: 'media', id, context: context() })
      }
    })

    it('accepts a plain SVG logo, stored as an SVG with its size measured', async () => {
      const doc = await upload('ci-logo.svg', 'image/svg+xml', CLEAN_LOGO, 'SVG logo test')
      expect(doc).toMatchObject({ mimeType: 'image/svg+xml', width: 120, height: 24 })
      expect(doc.filename).toMatch(/\.svg$/)
    })

    it.each(MALICIOUS_SVGS)(
      'refuses an SVG with %s and saves nothing',
      async (_what, svg, message) => {
        const alt = 'Refused SVG test'
        await expect(upload('bad-logo.svg', 'image/svg+xml', svg, alt)).rejects.toThrow(message)
        expect(await countWithAlt(alt)).toBe(0)
      },
    )

    it('refuses an SVG disguised as a PNG', async () => {
      const alt = 'Refused disguised SVG test'
      await expect(upload('logo.png', 'image/png', CLEAN_LOGO, alt)).rejects.toThrow(
        SVG_NAME_MESSAGE,
      )
      expect(await countWithAlt(alt)).toBe(0)
    })

    it('lets a published project use the SVG as its logo and its dark-background logo', async () => {
      const svg = await upload('ci-project-logo.svg', 'image/svg+xml', CLEAN_LOGO, 'SVG logo test')
      const project = await payload.create({
        collection: 'projects',
        data: {
          title: 'SVG logo test',
          description: 'A project that uses an SVG logo.',
          logo: svg.id,
          logoOnDark: svg.id,
          _status: 'published',
        },
        context: context(),
      })
      try {
        expect(project.logo).toMatchObject({ id: svg.id, mimeType: 'image/svg+xml' })
        expect(project.logoOnDark).toMatchObject({ id: svg.id })
      } finally {
        await payload.delete({ collection: 'projects', id: project.id, context: context() })
      }
    })

    it('refuses the SVG in the portrait and avatar fields, which still accept a PNG', async () => {
      const svg = await upload('ci-not-a-photo.svg', 'image/svg+xml', CLEAN_LOGO, 'SVG logo test')
      const png = await upload('ci-photo.png', 'image/png', TINY_PNG, 'PNG photo test')

      const portraitErrors = (id: number) =>
        fieldErrors('portrait', (req) =>
          payload.updateGlobal({
            slug: 'home',
            data: { portrait: id, _status: 'published' },
            overrideAccess: true,
            req,
          }),
        )
      const avatarErrors = (id: number) =>
        fieldErrors('avatar', (req) =>
          payload.updateGlobal({
            slug: 'about',
            data: { avatar: id, _status: 'published' },
            overrideAccess: true,
            req,
          }),
        )

      expect(await portraitErrors(svg.id)).toHaveLength(1)
      expect(await avatarErrors(svg.id)).toHaveLength(1)
      expect(await portraitErrors(png.id)).toEqual([])
      expect(await avatarErrors(png.id)).toEqual([])
    })
  })
})
