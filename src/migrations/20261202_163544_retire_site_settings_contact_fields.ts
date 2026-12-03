import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

/*
 * The five retired contact fields (location, time zone, availability, email, LinkedIn) leave the
 * Site settings config. They moved to Contact section → Contact details in
 * 20261202_054022_contact_details.
 *
 * Step 1 of 2 (expand/contract), so this changes nothing in the database on purpose.
 * `migrate:create` generated DROP COLUMN statements for site_settings and _site_settings_v;
 * they were removed by hand. The snapshot next to this file already matches the new config, so
 * the "every schema change has a migration" check stays honest, but the columns and their values
 * stay where they are:
 * - while this release builds, the version still live reads those columns;
 * - after it goes live, an instant rollback to the previous deployment still finds them.
 * This release no longer reads or writes them. A later migration drops them, once this release
 * is the live version and the rollback target no longer reads them.
 */

export async function up(_args: MigrateUpArgs): Promise<void> {
  // Nothing to change: the columns are dropped by a later migration.
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Nothing to undo: `up` changes nothing.
}
