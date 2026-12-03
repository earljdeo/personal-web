// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as initial from '@/migrations/20261130_154713_initial'
import * as contactDetails from '@/migrations/20261202_054022_contact_details'
import * as retireFields from '@/migrations/20261202_163544_retire_site_settings_contact_fields'
import {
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

  /** The old values, still in the Site settings columns. */
  const OLD_VALUES = {
    email: 'old@example.com',
    linkedin_url: 'https://www.linkedin.com/in/old',
    location: 'Old place',
    timezone: 'UTC-5',
    availability: 'old hours',
  }

  /** The values in Contact section → Contact details, which the site shows. */
  const CONTACT_VALUES = {
    email: 'name@example.com',
    linkedin_url: 'https://www.linkedin.com/in/someone',
    location: 'Central Luzon, Philippines',
    timezone: 'UTC+8',
    availability: 'US business hours',
  }

  const execute = (query: ReturnType<typeof sql>) => database.db.execute(query)

  /** Content as production has it: old values in Site settings, a published version, a draft. */
  async function addContent() {
    const o = OLD_VALUES
    const c = CONTACT_VALUES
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
      VALUES (1, 'Let’s work together', ${c.email}, ${c.linkedin_url}, ${c.location},
        ${c.timezone}, ${c.availability}, 'published', true)`)
  }

  /** Every column and every row of the four tables. */
  const snapshot = async () => ({
    columns: await database.columns(TABLES),
    rows: await Promise.all(
      TABLES.map((table) =>
        database.rows(sql`SELECT * FROM ${sql.identifier(table)} ORDER BY "id"`),
      ),
    ),
  })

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
      expect(before.rows[0]).toEqual([expect.objectContaining({ id: 1, ...OLD_VALUES })])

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
})
