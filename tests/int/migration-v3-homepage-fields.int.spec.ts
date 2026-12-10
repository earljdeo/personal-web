// @vitest-environment node
import { postgresAdapter, sql } from '@payloadcms/db-postgres'
import { BasePayload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as initial from '@/migrations/20261130_154713_initial'
import * as contactDetails from '@/migrations/20261202_054022_contact_details'
import * as retireFields from '@/migrations/20261202_163544_retire_site_settings_contact_fields'
import * as dropColumns from '@/migrations/20261202_164247_drop_retired_site_settings_columns'
import * as chapterIndex from '@/migrations/20261205_060303_home_chapter_index'
import * as v3Fields from '@/migrations/pending/20261210_193335_v3_homepage_fields'
import configPromise from '@/payload.config'
import { MARQUEE_SKILLS } from '@/seed/content'
import {
  columnKey,
  migrationTestDatabaseUrl as databaseUrl,
  OPEN_TIMEOUT_MS,
  openMigrationTestDatabase,
  type Column,
  type MigrationTestDatabase,
} from '../helpers/migration-database'

/*
 * Fields for the v3 homepage (expand only). Runs only on the throwaway database in
 * MIGRATION_TEST_DATABASE_URL (see tests/helpers/migration-database.ts).
 */
describe.skipIf(!databaseUrl)('migration 20261210_193335_v3_homepage_fields', () => {
  let database: MigrationTestDatabase

  const EARLIER = [initial, contactDetails, retireFields, dropColumns, chapterIndex]
  const run = (step: 'up' | 'down') => database.run(v3Fields, step)
  const rows = <T>(query: ReturnType<typeof sql>) => database.rows<T>(query)
  const execute = (query: ReturnType<typeof sql>) => database.db.execute(query)

  const NEW_TABLES = [
    '_testimonials_section_v',
    '_testimonials_v',
    'testimonials',
    'testimonials_section',
  ]
  const STOP_COLUMNS = ['first', 'second'].flatMap((stop) =>
    ['label', 'time_zone', 'zone_name'].map((part) => `client_time_zones_${stop}_${part}`),
  )
  /** Columns added to tables that already exist. */
  const ADDED = [
    ...['logo_id', 'logo_on_dark_id', 'logo_includes_name'].flatMap((column) => [
      `experiences.${column}`,
      `_experiences_v.version_${column}`,
    ]),
    ...['clock_time_zone', ...STOP_COLUMNS].flatMap((column) => [
      `contact_section.${column}`,
      `_contact_section_v.version_${column}`,
    ]),
    ...['nav_labels_projects', 'nav_labels_testimonials'].flatMap((column) => [
      `site_settings.${column}`,
      `_site_settings_v.version_${column}`,
    ]),
    'payload_locked_documents_rels.testimonials_id',
  ].sort()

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
  const enums = async () =>
    (
      await rows<{ typname: string }>(sql`
        SELECT t.typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'public' AND t.typtype = 'e' ORDER BY t.typname`)
    ).map((row) => row.typname)
  const schema = async () => ({
    columns: await allColumns(),
    tables: await tables(),
    enums: await enums(),
  })

  /** The strip skills Payload would read: text by parent row, in `order`. */
  const stripSkills = async (table: 'resume_texts' | '_resume_v_texts', path: string) => {
    const found = await rows<{ parent_id: number; text: string }>(sql`
      SELECT "parent_id", "text" FROM ${sql.identifier(table)}
      WHERE "path" = ${path} ORDER BY "parent_id", "order"`)
    const byParent: Record<number, string[]> = {}
    for (const row of found) (byParent[row.parent_id] ??= []).push(row.text)
    return byParent
  }
  const resumeStrip = () => stripSkills('resume_texts', 'marqueeSkills')
  const versionStrip = () => stripSkills('_resume_v_texts', 'version.marqueeSkills')
  /** The skill groups' own skills, which this migration must leave alone. */
  const groupSkills = () =>
    rows(sql`
      SELECT "parent_id", "path", "order", "text" FROM "resume_texts"
      WHERE "path" <> 'marqueeSkills'
      UNION ALL
      SELECT "parent_id", "path", "order", "text" FROM "_resume_v_texts"
      WHERE "path" <> 'version.marqueeSkills'
      ORDER BY 1, 2, 3`)

  /**
   * A published Resume like production's: one skill group, a published version and a newer draft
   * that is the latest. Serial ids are left to PostgreSQL, so Payload can add versions later.
   */
  async function insertResume() {
    const [resume] = await rows<{ id: number }>(sql`
      INSERT INTO "resume" ("title", "_status") VALUES ('Skills & toolkit', 'published')
      RETURNING "id"`)
    await execute(sql`
      INSERT INTO "resume_skill_groups" ("_order", "_parent_id", "id", "title")
      VALUES (1, ${resume.id}, 'group-1', 'Frontend')`)
    await execute(sql`
      INSERT INTO "resume_texts" ("order", "parent_id", "path", "text") VALUES
        (1, ${resume.id}, 'skillGroups.0.skills', 'React'),
        (2, ${resume.id}, 'skillGroups.0.skills', 'Next.js')`)
    const versions = await rows<{ id: number }>(sql`
      INSERT INTO "_resume_v" ("version_title", "version__status", "latest", "created_at", "updated_at")
      VALUES
        ('Skills & toolkit', 'published', false, now() - interval '2 days', now() - interval '2 days'),
        ('Skills & toolkit (draft)', 'draft', true, now() - interval '1 day', now() - interval '1 day')
      RETURNING "id"`)
    for (const version of versions) {
      await execute(sql`
        INSERT INTO "_resume_v_version_skill_groups" ("_order", "_parent_id", "title", "_uuid")
        VALUES (1, ${version.id}, 'Frontend', 'group-1')`)
      await execute(sql`
        INSERT INTO "_resume_v_texts" ("order", "parent_id", "path", "text")
        VALUES (1, ${version.id}, 'version.skillGroups.0.skills', 'React')`)
    }
    return { resumeId: resume.id, versionIds: versions.map((version) => version.id) }
  }

  beforeAll(async () => {
    database = await openMigrationTestDatabase(databaseUrl!)
  }, OPEN_TIMEOUT_MS)

  afterAll(async () => {
    await database?.close()
  })

  it('adds exactly the new tables, enums and columns on an empty database, and down removes them', async () => {
    await database.reset(EARLIER)
    const before = await schema()

    await run('up')

    const after = await schema()
    const existing = new Set(before.columns.map(columnKey))
    const added = after.columns
      .filter((column) => before.tables.includes(column.table_name))
      .map(columnKey)
      .filter((key) => !existing.has(key))
    expect(added.sort()).toEqual(ADDED)
    // Nothing that was there before changed, and nothing else was added.
    expect(after.columns.filter((column) => existing.has(columnKey(column)))).toEqual(
      before.columns,
    )
    expect(after.tables.filter((table) => !before.tables.includes(table))).toEqual(NEW_TABLES)
    expect(after.enums.filter((name) => !before.enums.includes(name))).toEqual([
      'enum__testimonials_section_v_version_status',
      'enum__testimonials_v_version_status',
      'enum_testimonials_section_status',
      'enum_testimonials_status',
    ])
    expect(await resumeStrip()).toEqual({})
    expect(await versionStrip()).toEqual({})

    // Running up again changes nothing.
    await run('up')
    expect(await schema()).toEqual(after)

    await run('down')
    expect(await schema()).toEqual(before)
  })

  it('fills the defaults into existing rows and their versions', async () => {
    await database.reset(EARLIER)
    await execute(
      sql`INSERT INTO "site_settings" ("display_name", "_status") VALUES ('Deo Co', 'published')`,
    )
    await execute(sql`
      INSERT INTO "_site_settings_v" ("version_display_name", "version__status", "latest")
      VALUES ('Deo Co', 'published', true)`)
    await execute(sql`
      INSERT INTO "contact_section" ("email", "location", "availability", "_status")
      VALUES ('name@example.com', 'Central Luzon, Philippines', 'US business hours', 'published')`)
    await execute(sql`
      INSERT INTO "_contact_section_v" ("version_email", "version__status", "latest")
      VALUES ('name@example.com', 'published', true)`)
    await execute(sql`
      INSERT INTO "experiences" ("role", "company", "start_date", "_status")
      VALUES ('Engineer', 'Example Co', now(), 'published')`)
    await execute(sql`
      INSERT INTO "_experiences_v" ("version_role", "version__status", "latest")
      VALUES ('Engineer', 'published', true)`)

    await run('up')

    const STOPS = {
      first_label: 'US clients',
      first_time_zone: 'America/New_York',
      first_zone_name: 'Eastern Time',
      second_label: 'European clients',
      second_time_zone: 'Europe/Oslo',
      second_zone_name: 'Central European Time',
    }
    expect(
      await rows(sql`
        SELECT "nav_labels_projects", "nav_labels_testimonials" FROM "site_settings"
        UNION ALL
        SELECT "version_nav_labels_projects", "version_nav_labels_testimonials" FROM "_site_settings_v"`),
    ).toEqual([
      { nav_labels_projects: 'Projects', nav_labels_testimonials: 'Testimonials' },
      { nav_labels_projects: 'Projects', nav_labels_testimonials: 'Testimonials' },
    ])
    const contactColumns = ['clock_time_zone', ...STOP_COLUMNS]
    const contact = await rows<Record<string, string>>(sql`
      SELECT ${sql.join(
        contactColumns.map((column) => sql.identifier(column)),
        sql`, `,
      )} FROM "contact_section"`)
    const contactVersion = await rows<Record<string, string>>(sql`
      SELECT ${sql.join(
        contactColumns.map(
          (column) => sql`${sql.identifier(`version_${column}`)} AS ${sql.identifier(column)}`,
        ),
        sql`, `,
      )} FROM "_contact_section_v"`)
    const expectedContact = {
      clock_time_zone: 'Asia/Manila',
      ...Object.fromEntries(
        Object.entries(STOPS).map(([key, value]) => [`client_time_zones_${key}`, value]),
      ),
    }
    expect(contact).toEqual([expectedContact])
    expect(contactVersion).toEqual([expectedContact])
    expect(
      await rows(sql`
        SELECT "logo_id", "logo_on_dark_id", "logo_includes_name" FROM "experiences"
        UNION ALL
        SELECT "version_logo_id", "version_logo_on_dark_id", "version_logo_includes_name"
        FROM "_experiences_v"`),
    ).toEqual([
      { logo_id: null, logo_on_dark_id: null, logo_includes_name: false },
      { logo_id: null, logo_on_dark_id: null, logo_includes_name: false },
    ])
  })

  it('fills the strip skills only where a row has none, never twice, and down removes only them', async () => {
    await database.reset(EARLIER)
    const { resumeId, versionIds } = await insertResume()
    // A version that already has its own strip (as if the owner had saved one): left alone.
    const [ownStrip] = await rows<{ id: number }>(sql`
      INSERT INTO "_resume_v" ("version_title", "version__status", "latest")
      VALUES ('Own strip', 'draft', false) RETURNING "id"`)
    await execute(sql`
      INSERT INTO "_resume_v_texts" ("order", "parent_id", "path", "text")
      VALUES (1, ${ownStrip.id}, 'version.marqueeSkills', 'Only this')`)
    const groupsBefore = await groupSkills()
    const before = await schema()

    await run('up')

    expect(await resumeStrip()).toEqual({ [resumeId]: MARQUEE_SKILLS })
    expect(await versionStrip()).toEqual({
      [versionIds[0]]: MARQUEE_SKILLS,
      [versionIds[1]]: MARQUEE_SKILLS,
      [ownStrip.id]: ['Only this'],
    })
    expect(await groupSkills()).toEqual(groupsBefore)

    await run('up')
    expect(await resumeStrip()).toEqual({ [resumeId]: MARQUEE_SKILLS })
    expect((await versionStrip())[versionIds[0]]).toEqual(MARQUEE_SKILLS)

    await run('down')
    expect(await resumeStrip()).toEqual({})
    expect(await versionStrip()).toEqual({})
    expect(await groupSkills()).toEqual(groupsBefore)
    expect(await schema()).toEqual(before)
  })

  it('writes the strip the way Payload reads it, and a save through Payload keeps it', async () => {
    await database.reset(EARLIER)
    const { versionIds } = await insertResume()
    await run('up')

    // A second Payload on the migrated database. push: false, so Payload reads the schema the
    // migrations made instead of pushing its own.
    const config = await configPromise
    const adapter = postgresAdapter({ pool: { connectionString: databaseUrl! }, push: false })
    const payload = new BasePayload()
    await payload.init({ config: { ...config, db: { ...config.db, init: adapter.init } } })
    try {
      const published = await payload.findGlobal({ slug: 'resume', depth: 0 })
      expect(published.marqueeSkills).toEqual(MARQUEE_SKILLS)
      expect(published.skillGroups?.[0]?.skills).toEqual(['React', 'Next.js'])

      const latest = await payload.findGlobal({ slug: 'resume', depth: 0, draft: true })
      expect(latest.title).toBe('Skills & toolkit (draft)')
      expect(latest.marqueeSkills).toEqual(MARQUEE_SKILLS)

      const versions = await payload.findGlobalVersions({ slug: 'resume', depth: 0, limit: 10 })
      expect(
        Object.fromEntries(versions.docs.map((doc) => [doc.id, doc.version.marqueeSkills])),
      ).toEqual({ [versionIds[0]]: MARQUEE_SKILLS, [versionIds[1]]: MARQUEE_SKILLS })

      await payload.updateGlobal({
        slug: 'resume',
        data: { title: 'Skills & toolkit, edited', _status: 'published' },
        context: { disableRevalidate: true },
      })
      const saved = await payload.findGlobal({ slug: 'resume', depth: 0 })
      expect(saved.title).toBe('Skills & toolkit, edited')
      expect(saved.marqueeSkills).toEqual(MARQUEE_SKILLS)
      expect((await resumeStrip())[saved.id as number]).toEqual(MARQUEE_SKILLS)
    } finally {
      await payload.destroy()
    }
  })
})
