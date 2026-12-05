// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as initial from '@/migrations/20261130_154713_initial'
import * as contactDetails from '@/migrations/20261202_054022_contact_details'
import * as retireFields from '@/migrations/20261202_163544_retire_site_settings_contact_fields'
import * as dropColumns from '@/migrations/20261202_164247_drop_retired_site_settings_columns'
import * as chapterIndex from '@/migrations/20261205_060303_home_chapter_index'
import {
  columnKey,
  migrationTestDatabaseUrl as databaseUrl,
  OPEN_TIMEOUT_MS,
  openMigrationTestDatabase,
  type Column,
  type MigrationTestDatabase,
} from '../helpers/migration-database'

/*
 * Home → Chapter index (expand only). Runs only on the throwaway database in
 * MIGRATION_TEST_DATABASE_URL (see tests/helpers/migration-database.ts).
 */
describe.skipIf(!databaseUrl)('migration 20261205_060303_home_chapter_index', () => {
  let database: MigrationTestDatabase

  const run = (step: 'up' | 'down') => database.run(chapterIndex, step)
  const rows = <T>(query: ReturnType<typeof sql>) => database.rows<T>(query)
  const execute = (query: ReturnType<typeof sql>) => database.db.execute(query)

  const FIELDS = [
    'about_proof',
    'about_link_label',
    'resume_proof',
    'resume_short_button_label',
    'experiences_proof',
    'experiences_button_label',
    'contact_button_label',
  ]
  const ADDED = [
    ...FIELDS.map((field) => `_home_v.version_chapter_index_${field}`),
    ...FIELDS.map((field) => `home.chapter_index_${field}`),
  ].sort()

  /** Every column of every table, so the test sees anything else the migration might touch. */
  const allColumns = () =>
    rows<Column>(sql`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public' ORDER BY table_name, column_name`)
  const tables = async () =>
    (
      await rows<{ table_name: string }>(sql`
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' ORDER BY table_name`)
    ).map((row) => row.table_name)

  const APPROVED = {
    about_proof:
      '9+ years for US & European clients · insurance, healthcare, renewable energy, real estate',
    about_link_label: 'Read more',
    resume_proof: '6 skill groups · React, Next.js, TypeScript · AI engineering · CMS & delivery',
    resume_short_button_label: 'Download PDF',
    experiences_proof:
      '20+ production apps · 10+ enterprise platforms · 90% faster new-site builds',
    experiences_button_label: 'See the work',
    contact_button_label: 'Send a message',
  }

  const homeValues = () =>
    rows(sql`
      SELECT "id",
        "chapter_index_about_proof" AS "about_proof",
        "chapter_index_about_link_label" AS "about_link_label",
        "chapter_index_resume_proof" AS "resume_proof",
        "chapter_index_resume_short_button_label" AS "resume_short_button_label",
        "chapter_index_experiences_proof" AS "experiences_proof",
        "chapter_index_experiences_button_label" AS "experiences_button_label",
        "chapter_index_contact_button_label" AS "contact_button_label"
      FROM "home" ORDER BY "id"`)
  const versionValues = () =>
    rows(sql`
      SELECT "id",
        "version_chapter_index_about_proof" AS "about_proof",
        "version_chapter_index_about_link_label" AS "about_link_label",
        "version_chapter_index_resume_proof" AS "resume_proof",
        "version_chapter_index_resume_short_button_label" AS "resume_short_button_label",
        "version_chapter_index_experiences_proof" AS "experiences_proof",
        "version_chapter_index_experiences_button_label" AS "experiences_button_label",
        "version_chapter_index_contact_button_label" AS "contact_button_label"
      FROM "_home_v" ORDER BY "id"`)

  /** The retired hero content (stats and buttons), which this migration must leave alone. */
  const retiredContent = async () => ({
    home: await rows(sql`
      SELECT "greeting", "primary_button_label", "primary_button_target",
        "secondary_button_label", "secondary_button_target" FROM "home"`),
    stats: await rows(sql`SELECT "_order", "value", "label" FROM "home_stats" ORDER BY "_order"`),
    versionStats: await rows(sql`
      SELECT "_parent_id", "value" FROM "_home_v_version_stats" ORDER BY "_parent_id"`),
  })

  beforeAll(async () => {
    database = await openMigrationTestDatabase(databaseUrl!)
  }, OPEN_TIMEOUT_MS)

  afterAll(async () => {
    await database?.close()
  })

  it('adds the 14 columns and changes nothing else on an empty database', async () => {
    await database.reset([initial, contactDetails, retireFields, dropColumns])
    const before = await allColumns()
    const tablesBefore = await tables()

    await run('up')

    const existing = new Set(before.map(columnKey))
    const after = await allColumns()
    const added = after.map(columnKey).filter((key) => !existing.has(key))
    expect(added.sort()).toEqual(ADDED)
    expect(after.filter((column) => existing.has(columnKey(column)))).toEqual(before)
    expect(await tables()).toEqual(tablesBefore)
    expect(await homeValues()).toEqual([])
    expect(await versionValues()).toEqual([])

    await run('down')
    expect(await allColumns()).toEqual(before)
  })

  it('fills the approved copy into the Home row and every version, and keeps the rest', async () => {
    await database.reset([initial, contactDetails, retireFields, dropColumns])
    const before = await allColumns()

    // Home as it is in production today: published, with stats and buttons, plus versions.
    await execute(sql`
      INSERT INTO "home" ("id", "greeting", "primary_button_label", "primary_button_target",
        "secondary_button_label", "secondary_button_target", "_status")
      VALUES (1, 'Hello, I’m', 'View Experience', 'experiences', 'Contact Me', 'contact', 'published')`)
    await execute(sql`
      INSERT INTO "home_stats" ("_order", "_parent_id", "id", "value", "label") VALUES
        (1, 1, 'stat-1', '9+', 'Years building web platforms'),
        (2, 1, 'stat-2', '20+', 'Production applications delivered')`)
    await execute(sql`
      INSERT INTO "_home_v" ("id", "version_greeting", "version__status", "latest") VALUES
        (1, 'Hello, I’m', 'published', false),
        (2, 'Hello there', 'draft', true)`)
    await execute(sql`
      INSERT INTO "_home_v_version_stats" ("_order", "_parent_id", "value", "label", "_uuid") VALUES
        (1, 1, '9+', 'Years building web platforms', 'stat-1'),
        (1, 2, '9+', 'Years building web platforms', 'stat-1')`)
    const retiredBefore = await retiredContent()

    await run('up')

    expect(await homeValues()).toEqual([{ id: 1, ...APPROVED }])
    expect(await versionValues()).toEqual([
      { id: 1, ...APPROVED },
      { id: 2, ...APPROVED },
    ])
    // Expand only: the retired stats and buttons, and their versions, are untouched.
    expect(await retiredContent()).toEqual(retiredBefore)

    // Down removes only the new columns; the content stays.
    await run('down')
    expect(await allColumns()).toEqual(before)
    expect(await retiredContent()).toEqual(retiredBefore)
    expect(await rows(sql`SELECT "id", "version_greeting" FROM "_home_v" ORDER BY "id"`)).toEqual([
      { id: 1, version_greeting: 'Hello, I’m' },
      { id: 2, version_greeting: 'Hello there' },
    ])
  })

  it('never overwrites a value that is already there, so running up again changes nothing', async () => {
    await database.reset([initial, contactDetails, retireFields, dropColumns])
    await execute(sql`
      INSERT INTO "home" ("id", "greeting", "primary_button_label", "primary_button_target",
        "secondary_button_label", "secondary_button_target", "_status")
      VALUES (1, 'Hello, I’m', 'View Experience', 'experiences', 'Contact Me', 'contact', 'published')`)
    await execute(sql`
      INSERT INTO "_home_v" ("id", "version_greeting", "version__status", "latest")
      VALUES (1, 'Hello, I’m', 'published', true)`)

    await run('up')
    // The owner edits one line and empties another (an empty line hides it on the page).
    await execute(sql`
      UPDATE "home" SET "chapter_index_about_proof" = '10+ years for clients',
        "chapter_index_resume_proof" = '', "chapter_index_contact_button_label" = 'Write to me'`)
    await execute(sql`
      UPDATE "_home_v" SET "version_chapter_index_about_proof" = '10+ years for clients',
        "version_chapter_index_resume_proof" = ''`)
    const edited = { home: await homeValues(), versions: await versionValues() }
    expect(edited.home).toEqual([
      {
        id: 1,
        ...APPROVED,
        about_proof: '10+ years for clients',
        resume_proof: '',
        contact_button_label: 'Write to me',
      },
    ])

    await run('up')

    expect({ home: await homeValues(), versions: await versionValues() }).toEqual(edited)
  })
})
