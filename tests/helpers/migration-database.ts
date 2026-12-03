import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres'
import { drizzle } from '@payloadcms/db-postgres/drizzle/node-postgres'

/*
 * Shared setup for the migration carry-over tests (tests/int/migration-*.int.spec.ts). They need
 * their own throwaway PostgreSQL database in MIGRATION_TEST_DATABASE_URL (CI creates one), because
 * they drop every table in it. Without that variable they are skipped, so they never run against
 * a real database.
 */
export const migrationTestDatabaseUrl = process.env.MIGRATION_TEST_DATABASE_URL?.trim()

/** Vitest runs test files in parallel, so opening may wait this long for another file. */
export const OPEN_TIMEOUT_MS = 120_000

export type Migration = {
  up: (args: MigrateUpArgs) => Promise<void>
  down: (args: MigrateDownArgs) => Promise<void>
}

export type Column = { table_name: string; column_name: string }

export const columnKey = (column: Column) => `${column.table_name}.${column.column_name}`

/** Refuses anything but a local database whose name ends in "_test". */
export function assertThrowawayDatabase(url: string) {
  const { hostname, pathname } = new URL(url)
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
  if (!isLocal || !/_test$/.test(pathname.slice(1))) {
    throw new Error(
      'MIGRATION_TEST_DATABASE_URL must point at a local database whose name ends in "_test": ' +
        'this test drops every table in it.',
    )
  }
}

/** Any fixed number works, as long as every migration test file uses this helper. */
const MIGRATION_TEST_LOCK = 20261202

type LockConnection = { query: (text: string) => Promise<unknown>; release: () => void }
type Pool = { connect: () => Promise<LockConnection>; end: () => Promise<void> }

/**
 * Opens the throwaway database and empties it.
 *
 * Every migration test file shares that one database, and Vitest runs files in parallel. So each
 * file holds a PostgreSQL advisory lock, on a connection of its own, from opening until `close`:
 * the files take turns instead of dropping each other's tables.
 */
export async function openMigrationTestDatabase(url: string) {
  assertThrowawayDatabase(url)
  const db = drizzle(url)
  const pool = db.$client as unknown as Pool
  const lock = await pool.connect()
  await lock.query(`SELECT pg_advisory_lock(${MIGRATION_TEST_LOCK})`)

  const emptyDatabase = () => db.execute(sql`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`)

  const rows = async <T>(query: ReturnType<typeof sql>) => (await db.execute(query)).rows as T[]

  /** Runs one migration step in a transaction, the way `payload migrate` does. */
  const run = (migration: Migration, step: 'up' | 'down') =>
    db.transaction(async (tx) => {
      const args = { db: tx, payload: undefined, req: undefined } as unknown as MigrateUpArgs
      await migration[step](args)
    })

  /** Empties the database, then applies `migrations` in order. */
  const reset = async (migrations: Migration[]) => {
    await emptyDatabase()
    for (const migration of migrations) await run(migration, 'up')
  }

  /** The columns of `tables`, sorted by table and column name. */
  const columns = (tables: string[]) =>
    rows<Column>(sql`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN (${sql.join(
          tables.map((table) => sql`${table}`),
          sql`, `,
        )})
      ORDER BY table_name, column_name`)

  /** Empties the database again and hands it to the next test file. */
  const close = async () => {
    try {
      await emptyDatabase()
    } finally {
      lock.release()
      await pool.end()
    }
  }

  await emptyDatabase()
  return { db, rows, run, reset, columns, close }
}

export type MigrationTestDatabase = Awaited<ReturnType<typeof openMigrationTestDatabase>>
