import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/*
 * Contact details move from Site settings to Contact section → Contact details.
 *
 * Expand only: this adds the new columns, then copies the published Site settings values into
 * the Contact section row and into every saved Contact section version (so the admin shows them
 * on the latest draft too). Nothing is dropped: the Site settings columns stay for one release,
 * so a rollback to the previous deployment keeps working. On an empty database the two UPDATEs
 * change nothing. Payload runs each migration in a single transaction.
 *
 * Generated with `migrate:create`; the two UPDATE statements were added by hand.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "contact_section" ADD COLUMN "email" varchar;
  ALTER TABLE "contact_section" ADD COLUMN "linkedin_url" varchar;
  ALTER TABLE "contact_section" ADD COLUMN "location" varchar;
  ALTER TABLE "contact_section" ADD COLUMN "timezone" varchar;
  ALTER TABLE "contact_section" ADD COLUMN "availability" varchar;
  ALTER TABLE "_contact_section_v" ADD COLUMN "version_email" varchar;
  ALTER TABLE "_contact_section_v" ADD COLUMN "version_linkedin_url" varchar;
  ALTER TABLE "_contact_section_v" ADD COLUMN "version_location" varchar;
  ALTER TABLE "_contact_section_v" ADD COLUMN "version_timezone" varchar;
  ALTER TABLE "_contact_section_v" ADD COLUMN "version_availability" varchar;
  UPDATE "contact_section" SET
    "email" = s."email",
    "linkedin_url" = s."linkedin_url",
    "location" = s."location",
    "timezone" = s."timezone",
    "availability" = s."availability"
  FROM (SELECT "email", "linkedin_url", "location", "timezone", "availability" FROM "site_settings" ORDER BY "id" LIMIT 1) AS s;
  UPDATE "_contact_section_v" SET
    "version_email" = s."email",
    "version_linkedin_url" = s."linkedin_url",
    "version_location" = s."location",
    "version_timezone" = s."timezone",
    "version_availability" = s."availability"
  FROM (SELECT "email", "linkedin_url", "location", "timezone", "availability" FROM "site_settings" ORDER BY "id" LIMIT 1) AS s;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "contact_section" DROP COLUMN "email";
  ALTER TABLE "contact_section" DROP COLUMN "linkedin_url";
  ALTER TABLE "contact_section" DROP COLUMN "location";
  ALTER TABLE "contact_section" DROP COLUMN "timezone";
  ALTER TABLE "contact_section" DROP COLUMN "availability";
  ALTER TABLE "_contact_section_v" DROP COLUMN "version_email";
  ALTER TABLE "_contact_section_v" DROP COLUMN "version_linkedin_url";
  ALTER TABLE "_contact_section_v" DROP COLUMN "version_location";
  ALTER TABLE "_contact_section_v" DROP COLUMN "version_timezone";
  ALTER TABLE "_contact_section_v" DROP COLUMN "version_availability";`)
}
