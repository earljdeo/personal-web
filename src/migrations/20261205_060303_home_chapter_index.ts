import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/*
 * Home → Chapter index: the proof lines and labels of the four rows under the hero bio.
 *
 * Expand only: this adds 7 columns to "home" and the same 7 (as version_*) to "_home_v". The
 * four label columns get their defaults, which PostgreSQL also writes into existing rows. The
 * three proof lines have no default, because they are facts that will change: the UPDATEs fill
 * the owner-approved copy into the Home row and into every saved Home version, but only where
 * the value is still empty, so nothing that is already there is overwritten. Nothing is dropped
 * or renamed, so the previous deployment, which never reads these columns, keeps working after a
 * rollback. On an empty database the UPDATEs change nothing. Payload runs each migration in a
 * single transaction.
 *
 * Generated with `migrate:create`. Added by hand: IF NOT EXISTS / IF EXISTS (so running `up`
 * again changes nothing) and the three UPDATE statements.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "home" ADD COLUMN IF NOT EXISTS "chapter_index_about_proof" varchar;
  ALTER TABLE "home" ADD COLUMN IF NOT EXISTS "chapter_index_about_link_label" varchar DEFAULT 'Read more';
  ALTER TABLE "home" ADD COLUMN IF NOT EXISTS "chapter_index_resume_proof" varchar;
  ALTER TABLE "home" ADD COLUMN IF NOT EXISTS "chapter_index_resume_short_button_label" varchar DEFAULT 'Download PDF';
  ALTER TABLE "home" ADD COLUMN IF NOT EXISTS "chapter_index_experiences_proof" varchar;
  ALTER TABLE "home" ADD COLUMN IF NOT EXISTS "chapter_index_experiences_button_label" varchar DEFAULT 'See the work';
  ALTER TABLE "home" ADD COLUMN IF NOT EXISTS "chapter_index_contact_button_label" varchar DEFAULT 'Send a message';
  ALTER TABLE "_home_v" ADD COLUMN IF NOT EXISTS "version_chapter_index_about_proof" varchar;
  ALTER TABLE "_home_v" ADD COLUMN IF NOT EXISTS "version_chapter_index_about_link_label" varchar DEFAULT 'Read more';
  ALTER TABLE "_home_v" ADD COLUMN IF NOT EXISTS "version_chapter_index_resume_proof" varchar;
  ALTER TABLE "_home_v" ADD COLUMN IF NOT EXISTS "version_chapter_index_resume_short_button_label" varchar DEFAULT 'Download PDF';
  ALTER TABLE "_home_v" ADD COLUMN IF NOT EXISTS "version_chapter_index_experiences_proof" varchar;
  ALTER TABLE "_home_v" ADD COLUMN IF NOT EXISTS "version_chapter_index_experiences_button_label" varchar DEFAULT 'See the work';
  ALTER TABLE "_home_v" ADD COLUMN IF NOT EXISTS "version_chapter_index_contact_button_label" varchar DEFAULT 'Send a message';
  UPDATE "home" SET "chapter_index_about_proof" = '9+ years for US & European clients · insurance, healthcare, renewable energy, real estate'
    WHERE "chapter_index_about_proof" IS NULL;
  UPDATE "home" SET "chapter_index_resume_proof" = '6 skill groups · React, Next.js, TypeScript · AI engineering · CMS & delivery'
    WHERE "chapter_index_resume_proof" IS NULL;
  UPDATE "home" SET "chapter_index_experiences_proof" = '20+ production apps · 10+ enterprise platforms · 90% faster new-site builds'
    WHERE "chapter_index_experiences_proof" IS NULL;
  UPDATE "_home_v" SET "version_chapter_index_about_proof" = '9+ years for US & European clients · insurance, healthcare, renewable energy, real estate'
    WHERE "version_chapter_index_about_proof" IS NULL;
  UPDATE "_home_v" SET "version_chapter_index_resume_proof" = '6 skill groups · React, Next.js, TypeScript · AI engineering · CMS & delivery'
    WHERE "version_chapter_index_resume_proof" IS NULL;
  UPDATE "_home_v" SET "version_chapter_index_experiences_proof" = '20+ production apps · 10+ enterprise platforms · 90% faster new-site builds'
    WHERE "version_chapter_index_experiences_proof" IS NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "home" DROP COLUMN IF EXISTS "chapter_index_about_proof";
  ALTER TABLE "home" DROP COLUMN IF EXISTS "chapter_index_about_link_label";
  ALTER TABLE "home" DROP COLUMN IF EXISTS "chapter_index_resume_proof";
  ALTER TABLE "home" DROP COLUMN IF EXISTS "chapter_index_resume_short_button_label";
  ALTER TABLE "home" DROP COLUMN IF EXISTS "chapter_index_experiences_proof";
  ALTER TABLE "home" DROP COLUMN IF EXISTS "chapter_index_experiences_button_label";
  ALTER TABLE "home" DROP COLUMN IF EXISTS "chapter_index_contact_button_label";
  ALTER TABLE "_home_v" DROP COLUMN IF EXISTS "version_chapter_index_about_proof";
  ALTER TABLE "_home_v" DROP COLUMN IF EXISTS "version_chapter_index_about_link_label";
  ALTER TABLE "_home_v" DROP COLUMN IF EXISTS "version_chapter_index_resume_proof";
  ALTER TABLE "_home_v" DROP COLUMN IF EXISTS "version_chapter_index_resume_short_button_label";
  ALTER TABLE "_home_v" DROP COLUMN IF EXISTS "version_chapter_index_experiences_proof";
  ALTER TABLE "_home_v" DROP COLUMN IF EXISTS "version_chapter_index_experiences_button_label";
  ALTER TABLE "_home_v" DROP COLUMN IF EXISTS "version_chapter_index_contact_button_label";`)
}
