import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/*
 * DESTRUCTIVE. Step 2 of 2: drops the five retired Site settings contact columns (location, time
 * zone, availability, email, LinkedIn URL) from site_settings and their version_* columns from
 * _site_settings_v. The values live in Contact section → Contact details since
 * 20261202_054022_contact_details, and the code stopped using these columns in
 * 20261202_163544_retire_site_settings_contact_fields.
 *
 * Deploy this only once step 1 is the live production version: then neither the version live
 * during this build nor the instant-rollback target reads these columns. Deployments older than
 * step 1 do read them, so after this runs they cannot be rolled back to (run `down` first).
 * Take a Neon restore point first.
 *
 * `up`:
 * - refuses to run (the build fails and nothing changes) if Site settings still holds contact
 *   details while the Contact section has none, which would mean the copy in
 *   20261202_054022_contact_details never happened;
 * - uses IF EXISTS, so running it on a database without the columns changes nothing.
 * `down` re-adds the columns (nullable, as before) and fills them from the Contact section: the
 * Site settings row from the Contact section row, and every Site settings version from the newest
 * Contact section version. The old version history of these fields is not restored.
 *
 * Payload runs each migration in a single transaction. Created with `migrate:create`; the SQL
 * was written by hand.
 */

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$
  BEGIN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'site_settings' AND column_name = 'email'
    ) THEN
      IF EXISTS (
        SELECT 1 FROM "site_settings"
        WHERE CONCAT("email", "linkedin_url", "location", "timezone", "availability") <> ''
      ) AND NOT EXISTS (
        SELECT 1 FROM "contact_section"
        WHERE "email" <> '' AND "location" <> '' AND "availability" <> ''
      ) THEN
        RAISE EXCEPTION 'Not dropping the retired Site settings contact columns: Site settings still holds contact details, but Contact section > Contact details is empty.';
      END IF;
    END IF;
  END $$;
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "location";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "timezone";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "availability";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "email";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "linkedin_url";
  ALTER TABLE "_site_settings_v" DROP COLUMN IF EXISTS "version_location";
  ALTER TABLE "_site_settings_v" DROP COLUMN IF EXISTS "version_timezone";
  ALTER TABLE "_site_settings_v" DROP COLUMN IF EXISTS "version_availability";
  ALTER TABLE "_site_settings_v" DROP COLUMN IF EXISTS "version_email";
  ALTER TABLE "_site_settings_v" DROP COLUMN IF EXISTS "version_linkedin_url";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "location" varchar;
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "timezone" varchar;
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "availability" varchar;
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "email" varchar;
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "linkedin_url" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN IF NOT EXISTS "version_location" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN IF NOT EXISTS "version_timezone" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN IF NOT EXISTS "version_availability" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN IF NOT EXISTS "version_email" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN IF NOT EXISTS "version_linkedin_url" varchar;
  UPDATE "site_settings" SET
    "email" = c."email",
    "linkedin_url" = c."linkedin_url",
    "location" = c."location",
    "timezone" = c."timezone",
    "availability" = c."availability"
  FROM (SELECT "email", "linkedin_url", "location", "timezone", "availability" FROM "contact_section" ORDER BY "id" LIMIT 1) AS c;
  UPDATE "_site_settings_v" SET
    "version_email" = c."version_email",
    "version_linkedin_url" = c."version_linkedin_url",
    "version_location" = c."version_location",
    "version_timezone" = c."version_timezone",
    "version_availability" = c."version_availability"
  FROM (SELECT "version_email", "version_linkedin_url", "version_location", "version_timezone", "version_availability" FROM "_contact_section_v" ORDER BY "id" DESC LIMIT 1) AS c;`)
}
