// @vitest-environment node
// These tests call Payload directly and need no DOM. Uploads also need Node's own Uint8Array:
// jsdom replaces it, and Payload then rejects every uploaded Buffer ("Could not read uploaded
// file for type detection").
import {
  createLocalReq,
  Forbidden,
  getPayload,
  initTransaction,
  killTransaction,
  Payload,
  type PayloadRequest,
  ValidationError,
} from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, afterAll, expect } from 'vitest'

import type { ContactSection, Home, Testimonial, User } from '@/payload-types'
import { clearPublicMediaCache, getPublicMediaIds } from '@/access/media-read'
import { SVG_NAME_MESSAGE } from '@/collections/Media'
import { EMAIL_MESSAGE, LINKEDIN_MESSAGE, PRIVATE_DETAILS_MESSAGE } from '@/lib/contact-details'
import { TIME_ZONE_MESSAGE } from '@/lib/time-zones'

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
      clockTimeZone: 'Asia/Manila',
      availability: 'US business hours',
      clientTimeZones: {
        first: { label: 'US clients', timeZone: 'America/New_York', zoneName: 'Eastern Time' },
        second: {
          label: 'European clients',
          timeZone: 'Europe/Oslo',
          zoneName: 'Central European Time',
        },
      },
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

    it('accepts an empty clock time zone, which hides the clock', async () => {
      expect(await publishAndRollBack({ clockTimeZone: '' })).toEqual([])
    })

    it.each(['UTC+8', 'Mars/Base', 'Asia/Manila; DROP'])(
      'refuses the clock time zone %j',
      async (value) => {
        expect(await publishAndRollBack({ clockTimeZone: value })).toEqual([
          expect.objectContaining({ path: 'clockTimeZone', message: TIME_ZONE_MESSAGE }),
        ])
      },
    )

    it('checks the client stops: their time zones, and no phone numbers in the words', async () => {
      const stops = (first: Partial<NonNullable<ContactSection['clientTimeZones']>['first']>) => ({
        clientTimeZones: {
          ...validDetails.clientTimeZones,
          first: { ...validDetails.clientTimeZones.first, ...first },
        },
      })
      expect(await publishAndRollBack(stops({ timeZone: 'Mars/Base' }))).toEqual([
        expect.objectContaining({
          path: 'clientTimeZones.first.timeZone',
          message: TIME_ZONE_MESSAGE,
        }),
      ])
      expect(await publishAndRollBack(stops({ label: 'Call 0917 123 4567' }))).toEqual([
        expect.objectContaining({
          path: 'clientTimeZones.first.label',
          message: PRIVATE_DETAILS_MESSAGE,
        }),
      ])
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

  describe('Testimonials', () => {
    // Invented people only: real testimonials are entered by the owner in the admin, never here.
    const FAKE = {
      quote: 'An invented quote, used only by the tests.',
      name: 'Alex Example',
      role: 'Example Role',
      company: 'Example Co',
    }
    const context = () => ({ disableRevalidate: true })
    const ADMIN = {
      id: 0,
      collection: 'users',
      email: 'testimonial-test@localhost',
    } as unknown as User
    const created: number[] = []

    async function create(data: Partial<Testimonial>, draft = false) {
      const doc = await payload.create({
        collection: 'testimonials',
        data: { ...FAKE, ...data },
        draft,
        context: context(),
      })
      created.push(doc.id)
      return doc
    }

    afterAll(async () => {
      // By query, so entries a test has already deleted are simply skipped.
      await payload.delete({
        collection: 'testimonials',
        where: { id: { in: created } },
        context: context(),
      })
    })

    it('shows visitors published testimonials only, never drafts or unpublished edits', async () => {
      const published = await create({ _status: 'published' })
      const draft = await create({ name: 'Sam Example', _status: 'draft' }, true)
      await payload.update({
        collection: 'testimonials',
        id: published.id,
        data: { quote: 'An unpublished edit.' },
        draft: true,
        context: context(),
      })
      const ids = { id: { in: [published.id, draft.id] } }

      const visible = await payload.find({
        collection: 'testimonials',
        where: ids,
        overrideAccess: false,
      })
      expect(visible.docs.map((doc) => [doc.id, doc.quote])).toEqual([[published.id, FAKE.quote]])

      const asDraft = await payload.find({
        collection: 'testimonials',
        where: ids,
        draft: true,
        overrideAccess: false,
      })
      expect(asDraft.docs.map((doc) => doc.id)).not.toContain(draft.id)
      expect(asDraft.docs.map((doc) => doc.quote)).not.toContain('An unpublished edit.')

      await expect(
        payload.findByID({ collection: 'testimonials', id: draft.id, overrideAccess: false }),
      ).rejects.toThrow()
    })

    it('lets only a signed-in admin create, edit and delete', async () => {
      const visitor = { overrideAccess: false, context: context() } as const
      await expect(
        payload.create({ collection: 'testimonials', data: FAKE, ...visitor }),
      ).rejects.toBeInstanceOf(Forbidden)

      const doc = await payload.create({
        collection: 'testimonials',
        data: { ...FAKE, _status: 'published' },
        ...visitor,
        user: ADMIN,
      })
      created.push(doc.id)
      await expect(
        payload.update({
          collection: 'testimonials',
          id: doc.id,
          data: { name: 'Changed' },
          ...visitor,
        }),
      ).rejects.toBeInstanceOf(Forbidden)
      await expect(
        payload.delete({ collection: 'testimonials', id: doc.id, ...visitor }),
      ).rejects.toBeInstanceOf(Forbidden)

      const edited = await payload.update({
        collection: 'testimonials',
        id: doc.id,
        data: { name: 'Changed' },
        ...visitor,
        user: ADMIN,
      })
      expect(edited.name).toBe('Changed')
      await payload.delete({ collection: 'testimonials', id: doc.id, ...visitor, user: ADMIN })
      expect(
        (await payload.count({ collection: 'testimonials', where: { id: { equals: doc.id } } }))
          .totalDocs,
      ).toBe(0)
    })

    it('accepts an https link only, and quotes up to 1500 characters', async () => {
      for (const sourceUrl of [
        'http://www.linkedin.com/in/someone',
        'javascript:alert(1)',
        'not a link',
      ]) {
        await expect(create({ sourceUrl, _status: 'published' })).rejects.toBeInstanceOf(
          ValidationError,
        )
      }
      await expect(
        create({ quote: 'a'.repeat(1501), _status: 'published' }),
      ).rejects.toBeInstanceOf(ValidationError)
      const ok = await create({
        quote: 'a'.repeat(1500),
        sourceUrl: 'https://www.linkedin.com/in/someone/details/recommendations/',
        _status: 'published',
      })
      expect(ok.sourceUrl).toBe('https://www.linkedin.com/in/someone/details/recommendations/')
    })
  })

  describe('Testimonials section', () => {
    it('can be read by visitors, but only an admin can edit it', async () => {
      const section = await payload.findGlobal({
        slug: 'testimonials-section',
        overrideAccess: false,
      })
      expect(section).toBeDefined()
      await expect(
        payload.updateGlobal({
          slug: 'testimonials-section',
          data: { title: 'Changed' },
          overrideAccess: false,
          context: { disableRevalidate: true },
        }),
      ).rejects.toBeInstanceOf(Forbidden)
    })

    it('saves its heading and pill text, with the defaults filled in', async () => {
      const req = await createLocalReq({ context: { disableRevalidate: true } }, payload)
      await initTransaction(req)
      try {
        const saved = await payload.updateGlobal({
          slug: 'testimonials-section',
          data: { _status: 'published' },
          req,
        })
        expect(saved).toMatchObject({ title: 'In their words', linkLabel: 'View on LinkedIn' })
      } finally {
        await killTransaction(req)
      }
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

    describe('job logos', () => {
      const JOB = {
        role: 'Example Engineer',
        company: 'Example Co',
        startDate: '2020-01-01T12:00:00.000Z',
        isCurrent: true,
        highlights: [{ text: 'An invented highlight.' }],
      }
      // The smallest PDF Payload accepts: a header, an xref table and the end marker.
      const PDF = Buffer.from(
        '%PDF-1.4\n1 0 obj <</Type /Catalog>> endobj\nxref\n0 2\ntrailer <</Root 1 0 R>>\n%%EOF\n',
        'utf8',
      )

      /** Saves a published job inside a transaction that is always rolled back; returns the logo errors. */
      const logoErrors = (data: { logo?: number; logoOnDark?: number }) =>
        fieldErrors('logo', (req) =>
          payload.create({
            collection: 'experiences',
            data: { ...JOB, ...data, _status: 'published' },
            req,
          }),
        ).then(async (errors) => [
          ...errors,
          ...(await fieldErrors('logoOnDark', (req) =>
            payload.create({
              collection: 'experiences',
              data: { ...JOB, ...data, _status: 'published' },
              req,
            }),
          )),
        ])

      it('accepts a PNG or a plain SVG as the logo and the dark-background logo, and refuses a PDF', async () => {
        const svg = await upload('ci-job-logo.svg', 'image/svg+xml', CLEAN_LOGO, 'SVG logo test')
        const png = await upload('ci-job-logo.png', 'image/png', TINY_PNG, 'PNG logo test')
        const pdf = await upload('ci-not-a-logo.pdf', 'application/pdf', PDF, 'PDF test')

        expect(await logoErrors({ logo: svg.id, logoOnDark: svg.id })).toEqual([])
        expect(await logoErrors({ logo: png.id, logoOnDark: png.id })).toEqual([])
        expect(await logoErrors({ logo: pdf.id, logoOnDark: pdf.id })).toHaveLength(2)
      })

      it('lets visitors open a published job’s logo at once, and never a draft job’s', async () => {
        const logo = await upload('ci-job-access.png', 'image/png', TINY_PNG, 'PNG logo test')
        // Visitors read media through src/access/media-read.ts. With no public file at all it
        // refuses outright (Forbidden), which also means "can't open".
        const visitorCanOpen = () =>
          payload
            .find({
              collection: 'media',
              where: { id: { equals: logo.id } },
              overrideAccess: false,
            })
            .then(
              (found) => found.totalDocs === 1,
              (error: unknown) => {
                if (error instanceof Forbidden) return false
                throw error
              },
            )

        clearPublicMediaCache()
        const job = await payload.create({
          collection: 'experiences',
          data: { ...JOB, logo: logo.id, _status: 'draft' },
          draft: true,
          context: context(),
        })
        try {
          expect(await getPublicMediaIds(payload)).not.toContain(logo.id)
          expect(await visitorCanOpen()).toBe(false)

          // Publishing clears the cached list, so the logo is public without waiting a minute.
          await payload.update({
            collection: 'experiences',
            id: job.id,
            data: { _status: 'published' },
            context: context(),
          })
          expect(await getPublicMediaIds(payload)).toContain(logo.id)
          expect(await visitorCanOpen()).toBe(true)
        } finally {
          await payload.delete({ collection: 'experiences', id: job.id, context: context() })
        }
        expect(await getPublicMediaIds(payload)).not.toContain(logo.id)
      })
    })
  })
})
