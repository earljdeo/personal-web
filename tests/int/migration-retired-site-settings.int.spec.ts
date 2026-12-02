// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as initial from '@/migrations/20261130_154713_initial'
import * as contactDetails from '@/migrations/20261202_054022_contact_details'
import * as retireFields from '@/migrations/20261202_163544_retire_site_settings_contact_fields'
import * as dropColumns from '@/migrations/20261202_164247_drop_retired_site_settings_columns'
import {
  columnKey,
  migrationTestDatabaseUrl as databaseUrl,
  OPEN_TIMEOUT_MS,
  openMigrationTestDatabase,
  type MigrationTestDatabase,
} from '../helpers/migration-database'

/*
 * The five retired Site settings contact fields (they moved to Contact section → Contact details).
 * Runs only on the throwaway database in MIGRATION_TEST_DATABASE_URL (see
 * tests/helpers/migration-database.ts).
 */
describe.skipIf(!databaseUrl)('retired Site settings contact fields', () => {
  let database: MigrationTestDatabase

  const TABLES = ['site_settings', '_site_settings_v', 'contact_section', '_contact_section_v']
  const FIELDS = ['email', 'linkedin_url', 'location', 'timezone', 'availability'] as const
  const DROPPED = [
    ...FIELDS.map((field) => `_site_settings_v.version_${field}`),
    ...FIELDS.map((field) => `site_settings.${field}`),
  ].sort()

  type Values = Record<(typeof FIELDS)[number], string>

  /** The old values, still in the Site settings columns. */
  const OLD_VALUES: Values = {
    email: 'old@example.com',
    linkedin_url: 'https://www.linkedin.com/in/old',
    location: 'Old place',
    timezone: 'UTC-5',
    availability: 'old hours',
  }

  /** The published values in Contact section → Contact details, which the site shows. */
  const CONTACT_VALUES: Values = {
    email: 'name@example.com',
    linkedin_url: 'https://www.linkedin.com/in/someone',
    location: 'Central Luzon, Philippines',
    timezone: 'UTC+8',
    availability: 'US business hours',
  }

  /** A newer, unpublished draft of the Contact section. */
  const DRAFT_VALUES: Values = {
    email: 'draft@example.com',
    linkedin_url: 'https://www.linkedin.com/in/draft',
    location: 'Manila, Philippines',
    timezone: 'UTC+8',
    availability: 'EU mornings',
  }

  const execute = (query: ReturnType<typeof sql>) => database.db.execute(query)

  /**
   * Content as production has it: old values in Site settings (a published version and a draft),
   * the values in the Contact section (a published version and a newer draft).
   */
  async function addContent() {
    const [o, c, d] = [OLD_VALUES, CONTACT_VALUES, DRAFT_VALUES]
    await execute(sql`
      INSERT INTO "site_settings"
        ("id", "display_name", "email", "linkedin_url", "location", "timezone", "availability", "_status")
      VALUES (1, 'Deo Co', ${o.email}, ${o.linkedin_url}, ${o.location}, ${o.timezone},
        ${o.availability}, 'published')`)
    await execute(sql`
      INSERT INTO "_site_settings_v"
        ("id", "version_display_name", "version_email", "version_linkedin_url", "version_location",
         "version_timezone", "version_availability", "version__status", "latest")
      VALUES
        (1, 'Deo Co', ${o.email}, ${o.linkedin_url}, ${o.location}, ${o.timezone}, ${o.availability},
          'published', false),
        (2, 'Deo Co (draft)', ${o.email}, ${o.linkedin_url}, ${o.location}, ${o.timezone},
          ${o.availability}, 'draft', true)`)
    await execute(sql`
      INSERT INTO "contact_section"
        ("id", "title", "email", "linkedin_url", "location", "timezone", "availability", "_status")
      VALUES (1, 'Let’s work together', ${c.email}, ${c.linkedin_url}, ${c.location}, ${c.timezone},
        ${c.availability}, 'published')`)
    await execute(sql`
      INSERT INTO "_contact_section_v"
        ("id", "version_title", "version_email", "version_linkedin_url", "version_location",
         "version_timezone", "version_availability", "version__status", "latest")
      VALUES
        (1, 'Let’s work together', ${c.email}, ${c.linkedin_url}, ${c.location}, ${c.timezone},
          ${c.availability}, 'published', false),
        (2, 'Let’s work together (draft)', ${d.email}, ${d.linkedin_url}, ${d.location},
          ${d.timezone}, ${d.availability}, 'draft', true)`)
  }

  /** Every column and every row of the four tables. */
  const snapshot = async () => {
    const [siteSettings, siteSettingsVersions, contactSection, contactSectionVersions] =
      await Promise.all(
        TABLES.map((table) =>
          database.rows<Record<string, unknown>>(
            sql`SELECT * FROM ${sql.identifier(table)} ORDER BY "id"`,
          ),
        ),
      )
    return {
      columns: (await database.columns(TABLES)).map(columnKey),
      siteSettings,
      siteSettingsVersions,
      contactSection,
      contactSectionVersions,
    }
  }

  type Snapshot = Awaited<ReturnType<typeof snapshot>>

  /** `rows` without the five contact fields, in either their main or their version_ form. */
  const withoutContactFields = (rows: Record<string, unknown>[]) =>
    rows.map((row) =>
      Object.fromEntries(
        Object.entries(row).filter(
          ([key]) => !FIELDS.some((field) => key === field || key === `version_${field}`),
        ),
      ),
    )

  /** The five fields of `row`, in their main or their version_ form. */
  const contactFields = (row: Record<string, unknown>, prefix = '') =>
    Object.fromEntries(FIELDS.map((field) => [field, row[`${prefix}${field}`]]))

  /** Asserts that step 2's `up` dropped exactly the ten columns and left everything else alone. */
  function expectDropped(after: Snapshot, before: Snapshot) {
    expect(after.columns).toEqual(before.columns.filter((key) => !DROPPED.includes(key)))
    expect(after.siteSettings).toEqual(withoutContactFields(before.siteSettings))
    expect(after.siteSettingsVersions).toEqual(withoutContactFields(before.siteSettingsVersions))
    expect(after.contactSection).toEqual(before.contactSection)
    expect(after.contactSectionVersions).toEqual(before.contactSectionVersions)
  }

  beforeAll(async () => {
    database = await openMigrationTestDatabase(databaseUrl!)
  }, OPEN_TIMEOUT_MS)

  afterAll(async () => {
    await database?.close()
  })

  describe('step 1: 20261202_163544_retire_site_settings_contact_fields', () => {
    it('keeps the retired columns and their values, both up and down', async () => {
      await database.reset([initial, contactDetails])
      await addContent()
      const before = await snapshot()
      expect(contactFields(before.siteSettings[0])).toEqual(OLD_VALUES)

      await database.run(retireFields, 'up')
      expect(await snapshot()).toEqual(before)

      await database.run(retireFields, 'down')
      expect(await snapshot()).toEqual(before)
    })

    it('runs on an empty database', async () => {
      await database.reset([initial, contactDetails])
      const before = await snapshot()

      await database.run(retireFields, 'up')
      expect(await snapshot()).toEqual(before)
    })
  })

  describe('step 2: 20261202_164247_drop_retired_site_settings_columns', () => {
    const STEPS_BEFORE = [initial, contactDetails, retireFields]

    it('drops only the ten columns, and down refills them from the Contact section', async () => {
      await database.reset(STEPS_BEFORE)
      await addContent()
      const before = await snapshot()
      expect(before.columns).toEqual(expect.arrayContaining(DROPPED))

      // up: the ten columns are gone; every other column and value is unchanged.
      await database.run(dropColumns, 'up')
      const dropped = await snapshot()
      expectDropped(dropped, before)

      // down: the columns are back. Site settings gets the published Contact section values,
      // and every Site settings version gets the newest Contact section version (the draft).
      await database.run(dropColumns, 'down')
      const restored = await snapshot()
      expect(restored.columns).toEqual(before.columns)
      expect(restored.siteSettings.map((row) => contactFields(row))).toEqual([CONTACT_VALUES])
      expect(restored.siteSettingsVersions.map((row) => contactFields(row, 'version_'))).toEqual([
        DRAFT_VALUES,
        DRAFT_VALUES,
      ])
      expect(withoutContactFields(restored.siteSettings)).toEqual(
        withoutContactFields(before.siteSettings),
      )
      expect(withoutContactFields(restored.siteSettingsVersions)).toEqual(
        withoutContactFields(before.siteSettingsVersions),
      )
      expect(restored.contactSection).toEqual(before.contactSection)
      expect(restored.contactSectionVersions).toEqual(before.contactSectionVersions)

      // up again: the same result as the first time.
      await database.run(dropColumns, 'up')
      expect(await snapshot()).toEqual(dropped)
    })

    it('changes nothing when the columns are already gone (IF EXISTS)', async () => {
      await database.reset(STEPS_BEFORE)
      await addContent()
      await database.run(dropColumns, 'up')
      const dropped = await snapshot()

      await database.run(dropColumns, 'up')
      expect(await snapshot()).toEqual(dropped)
    })

    it('runs up and down on an empty database', async () => {
      await database.reset(STEPS_BEFORE)
      const before = await snapshot()

      await database.run(dropColumns, 'up')
      expectDropped(await snapshot(), before)

      await database.run(dropColumns, 'down')
      expect(await snapshot()).toEqual(before)
    })

    it('refuses to drop when only Site settings holds the contact details', async () => {
      await database.reset(STEPS_BEFORE)
      await addContent()
      await execute(sql`
        UPDATE "contact_section"
        SET "email" = NULL, "linkedin_url" = NULL, "location" = NULL, "timezone" = NULL,
          "availability" = NULL`)
      const before = await snapshot()

      const error = await database.run(dropColumns, 'up').then(
        () => null,
        (failure: unknown) => failure,
      )
      // Drizzle wraps the PostgreSQL error (its message repeats the whole SQL), so read the cause.
      expect(error).toBeInstanceOf(Error)
      const cause = (error as Error).cause instanceof Error ? (error as Error).cause : error
      expect((cause as Error).message).toMatch(/^Not dropping the retired Site settings/)
      expect(await snapshot()).toEqual(before)
    })
  })
})
