// @vitest-environment node
import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres'
import { drizzle } from '@payloadcms/db-postgres/drizzle/node-postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as initial from '@/migrations/20261130_154713_initial'
import * as contactDetails from '@/migrations/20261202_054022_contact_details'

/*
 * Carry-over test for the contact-details migration. It needs its own throwaway PostgreSQL
 * database in MIGRATION_TEST_DATABASE_URL (CI creates one), because it drops every table in it.
 * Without that variable it is skipped, so it never runs against a real database.
 */
const databaseUrl = process.env.MIGRATION_TEST_DATABASE_URL?.trim()

type Migration = {
  up: (args: MigrateUpArgs) => Promise<void>
  down: (args: MigrateDownArgs) => Promise<void>
}

/** Refuses anything but a local database whose name ends in "_test". */
function assertThrowawayDatabase(url: string) {
  const { hostname, pathname } = new URL(url)
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
  if (!isLocal || !/_test$/.test(pathname.slice(1))) {
    throw new Error(
      'MIGRATION_TEST_DATABASE_URL must point at a local database whose name ends in "_test": ' +
        'this test drops every table in it.',
    )
  }
}

describe.skipIf(!databaseUrl)('migration 20261202_054022_contact_details', () => {
  let db: ReturnType<typeof drizzle>

  /** Runs one migration step in a transaction, the way `payload migrate` does. */
  const run = (migration: Migration, step: 'up' | 'down') =>
    db.transaction(async (tx) => {
      const args = { db: tx, payload: undefined, req: undefined } as unknown as MigrateUpArgs
      await migration[step](args)
    })

  const rows = async <T>(query: ReturnType<typeof sql>) => (await db.execute(query)).rows as T[]

  type Column = { table_name: string; column_name: string }
  const columnKey = (column: Column) => `${column.table_name}.${column.column_name}`
  const columns = () =>
    rows<Column>(sql`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN ('contact_section', '_contact_section_v', 'site_settings', '_site_settings_v')
      ORDER BY table_name, column_name`)

  const NEW_COLUMNS = ['email', 'linkedin_url', 'location', 'timezone', 'availability']

  const OLD_VALUES = {
    email: 'name@example.com',
    linkedin_url: 'https://www.linkedin.com/in/someone',
    location: 'Central Luzon, Philippines',
    timezone: 'UTC+8',
    availability: 'US business hours',
  }

  beforeAll(async () => {
    assertThrowawayDatabase(databaseUrl!)
    db = drizzle(databaseUrl!)
    // Start from an empty database every time, then apply the initial migration.
    await db.execute(sql`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`)
    await run(initial, 'up')
  })

  afterAll(async () => {
    if (!db) return
    await db.execute(sql`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`)
    await (db.$client as { end: () => Promise<void> }).end()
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
    await db.execute(sql`
      INSERT INTO "site_settings"
        ("display_name", "location", "timezone", "availability", "email", "linkedin_url", "_status")
      VALUES ('Deo Co', ${OLD_VALUES.location}, ${OLD_VALUES.timezone}, ${OLD_VALUES.availability},
        ${OLD_VALUES.email}, ${OLD_VALUES.linkedin_url}, 'published')`)
    await db.execute(sql`
      INSERT INTO "contact_section" ("id", "title", "_status") VALUES (1, 'Let’s work together', 'published')`)
    await db.execute(sql`
      INSERT INTO "contact_section_methods" ("_order", "_parent_id", "id", "type", "label") VALUES
        (1, 1, 'row-1', 'email', 'Email'),
        (2, 1, 'row-2', 'availability', 'Availability')`)
    await db.execute(sql`
      INSERT INTO "_contact_section_v" ("id", "version_title", "version__status", "latest") VALUES
        (1, 'Let’s work together', 'published', false),
        (2, 'Let’s work together (draft)', 'draft', true)`)
    await db.execute(sql`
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
