// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as initial from '@/migrations/20261130_154713_initial'
import * as contactDetails from '@/migrations/20261202_054022_contact_details'
import {
  columnKey,
  migrationTestDatabaseUrl as databaseUrl,
  OPEN_TIMEOUT_MS,
  openMigrationTestDatabase,
  type Migration,
  type MigrationTestDatabase,
} from '../helpers/migration-database'

/*
 * Carry-over test for the contact-details migration. It runs only on the throwaway database in
 * MIGRATION_TEST_DATABASE_URL (see tests/helpers/migration-database.ts).
 */
describe.skipIf(!databaseUrl)('migration 20261202_054022_contact_details', () => {
  let database: MigrationTestDatabase

  const run = (migration: Migration, step: 'up' | 'down') => database.run(migration, step)
  const rows = <T>(query: ReturnType<typeof sql>) => database.rows<T>(query)
  const execute = (query: ReturnType<typeof sql>) => database.db.execute(query)
  const columns = () =>
    database.columns(['contact_section', '_contact_section_v', 'site_settings', '_site_settings_v'])

  const NEW_COLUMNS = ['email', 'linkedin_url', 'location', 'timezone', 'availability']

  const OLD_VALUES = {
    email: 'name@example.com',
    linkedin_url: 'https://www.linkedin.com/in/someone',
    location: 'Central Luzon, Philippines',
    timezone: 'UTC+8',
    availability: 'US business hours',
  }

  beforeAll(async () => {
    // Start from an empty database every time, then apply the initial migration.
    database = await openMigrationTestDatabase(databaseUrl!)
    await database.reset([initial])
  }, OPEN_TIMEOUT_MS)

  afterAll(async () => {
    await database?.close()
  })

  it('adds the columns and changes nothing on an empty database', async () => {
    const before = await columns()

    await run(contactDetails, 'up')

    const existing = new Set(before.map(columnKey))
    const added = (await columns()).map(columnKey).filter((key) => !existing.has(key))
    expect(added.sort()).toEqual(
      [
        ...NEW_COLUMNS.map((name) => `_contact_section_v.version_${name}`),
        ...NEW_COLUMNS.map((name) => `contact_section.${name}`),
      ].sort(),
    )
    expect(await rows(sql`SELECT * FROM "contact_section"`)).toEqual([])
    expect(await rows(sql`SELECT * FROM "_contact_section_v"`)).toEqual([])

    await run(contactDetails, 'down')
    expect(await columns()).toEqual(before)
  })

  it('copies the published Site settings values into the Contact section and every version', async () => {
    const before = await columns()

    // Content as it is today: contact details in Site settings, rows and versions in Contact section.
    await execute(sql`
      INSERT INTO "site_settings"
        ("display_name", "location", "timezone", "availability", "email", "linkedin_url", "_status")
      VALUES ('Deo Co', ${OLD_VALUES.location}, ${OLD_VALUES.timezone}, ${OLD_VALUES.availability},
        ${OLD_VALUES.email}, ${OLD_VALUES.linkedin_url}, 'published')`)
    await execute(sql`
      INSERT INTO "contact_section" ("id", "title", "_status") VALUES (1, 'Let’s work together', 'published')`)
    await execute(sql`
      INSERT INTO "contact_section_methods" ("_order", "_parent_id", "id", "type", "label") VALUES
        (1, 1, 'row-1', 'email', 'Email'),
        (2, 1, 'row-2', 'availability', 'Availability')`)
    await execute(sql`
      INSERT INTO "_contact_section_v" ("id", "version_title", "version__status", "latest") VALUES
        (1, 'Let’s work together', 'published', false),
        (2, 'Let’s work together (draft)', 'draft', true)`)
    await execute(sql`
      INSERT INTO "_contact_section_v_version_methods" ("_order", "_parent_id", "type", "label", "_uuid") VALUES
        (1, 1, 'email', 'Email', 'row-1'),
        (1, 2, 'email', 'Email', 'row-1')`)

    await run(contactDetails, 'up')

    expect(
      await rows(sql`
        SELECT "id", "title", "email", "linkedin_url", "location", "timezone", "availability"
        FROM "contact_section"`),
    ).toEqual([{ id: 1, title: 'Let’s work together', ...OLD_VALUES }])
    expect(
      await rows(sql`
        SELECT "id", "version__status", "version_email" AS "email",
          "version_linkedin_url" AS "linkedin_url", "version_location" AS "location",
          "version_timezone" AS "timezone", "version_availability" AS "availability"
        FROM "_contact_section_v" ORDER BY "id"`),
    ).toEqual([
      { id: 1, version__status: 'published', ...OLD_VALUES },
      { id: 2, version__status: 'draft', ...OLD_VALUES },
    ])

    // Expand only: the old values and the contact rows are untouched.
    const keptSettings = await rows(sql`
      SELECT "email", "linkedin_url", "location", "timezone", "availability" FROM "site_settings"`)
    expect(keptSettings).toEqual([OLD_VALUES])
    const methodRows = sql`SELECT "type", "label" FROM "contact_section_methods" ORDER BY "_order"`
    expect(await rows(methodRows)).toEqual([
      { type: 'email', label: 'Email' },
      { type: 'availability', label: 'Availability' },
    ])

    // Down removes only the new columns.
    await run(contactDetails, 'down')
    expect(await columns()).toEqual(before)
    expect(await rows(sql`SELECT "id", "title" FROM "contact_section"`)).toEqual([
      { id: 1, title: 'Let’s work together' },
    ])
    expect(
      await rows(sql`
        SELECT "email", "linkedin_url", "location", "timezone", "availability" FROM "site_settings"`),
    ).toEqual([OLD_VALUES])
    expect(await rows(methodRows)).toHaveLength(2)
    expect(await rows(sql`SELECT "id" FROM "_contact_section_v_version_methods"`)).toHaveLength(2)
  })
})
