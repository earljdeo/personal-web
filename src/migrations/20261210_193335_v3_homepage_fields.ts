import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/*
 * Fields for the v3 homepage. Expand only:
 * - new tables for the Testimonials collection and the Testimonials section global (plus their
 *   status enums), and `payload_locked_documents_rels.testimonials_id`, which Payload adds for
 *   every collection;
 * - Experiences: logo, logo for dark backgrounds, "logo includes the company name";
 * - Contact section: the live-clock time zone and the two client time-zone stops;
 * - Site settings: the Projects and Testimonials menu labels.
 * Every new column with a default gets it written into existing rows by PostgreSQL. Nothing is
 * dropped, renamed or changed in place, so the previous deployment, which never reads any of
 * this, keeps working after a rollback.
 *
 * Resume → "Skills in the moving strip" needs no new column: it is a list of text values, which
 * Payload keeps in the existing `resume_texts` / `_resume_v_texts` tables. The INSERTs fill the
 * owner-approved list into the Resume row and into every saved Resume version, but only where
 * that row has no strip skills yet. Paths and order match what Payload writes itself: the field
 * sits in an unnamed tab, so its path is `marqueeSkills` (`version.marqueeSkills` in versions),
 * and `order` counts from 1. On an empty database they insert nothing.
 *
 * Generated with `migrate:create`. Added by hand: the guards (IF NOT EXISTS / IF EXISTS, and
 * DO blocks for the enums and foreign keys, which PostgreSQL can't guard otherwise), so running
 * `up` again changes nothing, and the strip-skill INSERTs. Payload runs each migration in a
 * single transaction.
 *
 * `down` removes exactly what `up` added, including every strip skill (the rows with those two
 * paths). Any testimonials, logos or strip edits entered after the deploy are lost with it, so
 * it is for emergencies only; the normal rollback is Vercel's instant rollback, which needs none.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$ BEGIN
    CREATE TYPE "public"."enum_testimonials_status" AS ENUM('draft', 'published');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum__testimonials_v_version_status" AS ENUM('draft', 'published');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_testimonials_section_status" AS ENUM('draft', 'published');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum__testimonials_section_v_version_status" AS ENUM('draft', 'published');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE TABLE IF NOT EXISTS "testimonials" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"quote" varchar,
  	"name" varchar,
  	"role" varchar,
  	"company" varchar,
  	"source_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_testimonials_status" DEFAULT 'draft'
  );

  CREATE TABLE IF NOT EXISTS "_testimonials_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version__order" varchar,
  	"version_quote" varchar,
  	"version_name" varchar,
  	"version_role" varchar,
  	"version_company" varchar,
  	"version_source_url" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__testimonials_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );

  CREATE TABLE IF NOT EXISTS "testimonials_section" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'In their words',
  	"link_label" varchar DEFAULT 'View on LinkedIn',
  	"_status" "enum_testimonials_section_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );

  CREATE TABLE IF NOT EXISTS "_testimonials_section_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_title" varchar DEFAULT 'In their words',
  	"version_link_label" varchar DEFAULT 'View on LinkedIn',
  	"version__status" "enum__testimonials_section_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );

  ALTER TABLE "experiences" ADD COLUMN IF NOT EXISTS "logo_id" integer;
  ALTER TABLE "experiences" ADD COLUMN IF NOT EXISTS "logo_on_dark_id" integer;
  ALTER TABLE "experiences" ADD COLUMN IF NOT EXISTS "logo_includes_name" boolean DEFAULT false;
  ALTER TABLE "_experiences_v" ADD COLUMN IF NOT EXISTS "version_logo_id" integer;
  ALTER TABLE "_experiences_v" ADD COLUMN IF NOT EXISTS "version_logo_on_dark_id" integer;
  ALTER TABLE "_experiences_v" ADD COLUMN IF NOT EXISTS "version_logo_includes_name" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "testimonials_id" integer;
  ALTER TABLE "contact_section" ADD COLUMN IF NOT EXISTS "clock_time_zone" varchar DEFAULT 'Asia/Manila';
  ALTER TABLE "contact_section" ADD COLUMN IF NOT EXISTS "client_time_zones_first_label" varchar DEFAULT 'US clients';
  ALTER TABLE "contact_section" ADD COLUMN IF NOT EXISTS "client_time_zones_first_time_zone" varchar DEFAULT 'America/New_York';
  ALTER TABLE "contact_section" ADD COLUMN IF NOT EXISTS "client_time_zones_first_zone_name" varchar DEFAULT 'Eastern Time';
  ALTER TABLE "contact_section" ADD COLUMN IF NOT EXISTS "client_time_zones_second_label" varchar DEFAULT 'European clients';
  ALTER TABLE "contact_section" ADD COLUMN IF NOT EXISTS "client_time_zones_second_time_zone" varchar DEFAULT 'Europe/Oslo';
  ALTER TABLE "contact_section" ADD COLUMN IF NOT EXISTS "client_time_zones_second_zone_name" varchar DEFAULT 'Central European Time';
  ALTER TABLE "_contact_section_v" ADD COLUMN IF NOT EXISTS "version_clock_time_zone" varchar DEFAULT 'Asia/Manila';
  ALTER TABLE "_contact_section_v" ADD COLUMN IF NOT EXISTS "version_client_time_zones_first_label" varchar DEFAULT 'US clients';
  ALTER TABLE "_contact_section_v" ADD COLUMN IF NOT EXISTS "version_client_time_zones_first_time_zone" varchar DEFAULT 'America/New_York';
  ALTER TABLE "_contact_section_v" ADD COLUMN IF NOT EXISTS "version_client_time_zones_first_zone_name" varchar DEFAULT 'Eastern Time';
  ALTER TABLE "_contact_section_v" ADD COLUMN IF NOT EXISTS "version_client_time_zones_second_label" varchar DEFAULT 'European clients';
  ALTER TABLE "_contact_section_v" ADD COLUMN IF NOT EXISTS "version_client_time_zones_second_time_zone" varchar DEFAULT 'Europe/Oslo';
  ALTER TABLE "_contact_section_v" ADD COLUMN IF NOT EXISTS "version_client_time_zones_second_zone_name" varchar DEFAULT 'Central European Time';
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "nav_labels_projects" varchar DEFAULT 'Projects';
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "nav_labels_testimonials" varchar DEFAULT 'Testimonials';
  ALTER TABLE "_site_settings_v" ADD COLUMN IF NOT EXISTS "version_nav_labels_projects" varchar DEFAULT 'Projects';
  ALTER TABLE "_site_settings_v" ADD COLUMN IF NOT EXISTS "version_nav_labels_testimonials" varchar DEFAULT 'Testimonials';
  DO $$ BEGIN
    ALTER TABLE "_testimonials_v" ADD CONSTRAINT "_testimonials_v_parent_id_testimonials_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."testimonials"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE INDEX IF NOT EXISTS "testimonials__order_idx" ON "testimonials" USING btree ("_order");
  CREATE INDEX IF NOT EXISTS "testimonials_updated_at_idx" ON "testimonials" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "testimonials_created_at_idx" ON "testimonials" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "testimonials__status_idx" ON "testimonials" USING btree ("_status");
  CREATE INDEX IF NOT EXISTS "_testimonials_v_parent_idx" ON "_testimonials_v" USING btree ("parent_id");
  CREATE INDEX IF NOT EXISTS "_testimonials_v_version_version__order_idx" ON "_testimonials_v" USING btree ("version__order");
  CREATE INDEX IF NOT EXISTS "_testimonials_v_version_version_updated_at_idx" ON "_testimonials_v" USING btree ("version_updated_at");
  CREATE INDEX IF NOT EXISTS "_testimonials_v_version_version_created_at_idx" ON "_testimonials_v" USING btree ("version_created_at");
  CREATE INDEX IF NOT EXISTS "_testimonials_v_version_version__status_idx" ON "_testimonials_v" USING btree ("version__status");
  CREATE INDEX IF NOT EXISTS "_testimonials_v_created_at_idx" ON "_testimonials_v" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "_testimonials_v_updated_at_idx" ON "_testimonials_v" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "_testimonials_v_latest_idx" ON "_testimonials_v" USING btree ("latest");
  CREATE INDEX IF NOT EXISTS "testimonials_section__status_idx" ON "testimonials_section" USING btree ("_status");
  CREATE INDEX IF NOT EXISTS "_testimonials_section_v_version_version__status_idx" ON "_testimonials_section_v" USING btree ("version__status");
  CREATE INDEX IF NOT EXISTS "_testimonials_section_v_created_at_idx" ON "_testimonials_section_v" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "_testimonials_section_v_updated_at_idx" ON "_testimonials_section_v" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "_testimonials_section_v_latest_idx" ON "_testimonials_section_v" USING btree ("latest");
  DO $$ BEGIN
    ALTER TABLE "experiences" ADD CONSTRAINT "experiences_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "experiences" ADD CONSTRAINT "experiences_logo_on_dark_id_media_id_fk" FOREIGN KEY ("logo_on_dark_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_experiences_v" ADD CONSTRAINT "_experiences_v_version_logo_id_media_id_fk" FOREIGN KEY ("version_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_experiences_v" ADD CONSTRAINT "_experiences_v_version_logo_on_dark_id_media_id_fk" FOREIGN KEY ("version_logo_on_dark_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_testimonials_fk" FOREIGN KEY ("testimonials_id") REFERENCES "public"."testimonials"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE INDEX IF NOT EXISTS "experiences_logo_idx" ON "experiences" USING btree ("logo_id");
  CREATE INDEX IF NOT EXISTS "experiences_logo_on_dark_idx" ON "experiences" USING btree ("logo_on_dark_id");
  CREATE INDEX IF NOT EXISTS "_experiences_v_version_version_logo_idx" ON "_experiences_v" USING btree ("version_logo_id");
  CREATE INDEX IF NOT EXISTS "_experiences_v_version_version_logo_on_dark_idx" ON "_experiences_v" USING btree ("version_logo_on_dark_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_testimonials_id_idx" ON "payload_locked_documents_rels" USING btree ("testimonials_id");
  INSERT INTO "resume_texts" ("order", "parent_id", "path", "text")
    SELECT "skill"."order", "resume"."id", 'marqueeSkills', "skill"."text"
    FROM "resume"
    CROSS JOIN (VALUES
      (1, 'React'), (2, 'Next.js'), (3, 'TypeScript'), (4, 'AI Agent Engineering & Orchestration'),
      (5, 'MCP Integration'), (6, 'Core Web Vitals'), (7, 'Contentful'), (8, 'PayloadCMS'),
      (9, 'Node.js')
    ) AS "skill"("order", "text")
    WHERE NOT EXISTS (
      SELECT 1 FROM "resume_texts" AS "existing"
      WHERE "existing"."parent_id" = "resume"."id" AND "existing"."path" = 'marqueeSkills'
    );
  INSERT INTO "_resume_v_texts" ("order", "parent_id", "path", "text")
    SELECT "skill"."order", "_resume_v"."id", 'version.marqueeSkills', "skill"."text"
    FROM "_resume_v"
    CROSS JOIN (VALUES
      (1, 'React'), (2, 'Next.js'), (3, 'TypeScript'), (4, 'AI Agent Engineering & Orchestration'),
      (5, 'MCP Integration'), (6, 'Core Web Vitals'), (7, 'Contentful'), (8, 'PayloadCMS'),
      (9, 'Node.js')
    ) AS "skill"("order", "text")
    WHERE NOT EXISTS (
      SELECT 1 FROM "_resume_v_texts" AS "existing"
      WHERE "existing"."parent_id" = "_resume_v"."id" AND "existing"."path" = 'version.marqueeSkills'
    );`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DELETE FROM "resume_texts" WHERE "path" = 'marqueeSkills';
  DELETE FROM "_resume_v_texts" WHERE "path" = 'version.marqueeSkills';
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_testimonials_fk";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_testimonials_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "testimonials_id";
  DROP TABLE IF EXISTS "testimonials" CASCADE;
  DROP TABLE IF EXISTS "_testimonials_v" CASCADE;
  DROP TABLE IF EXISTS "testimonials_section" CASCADE;
  DROP TABLE IF EXISTS "_testimonials_section_v" CASCADE;
  ALTER TABLE "experiences" DROP CONSTRAINT IF EXISTS "experiences_logo_id_media_id_fk";
  ALTER TABLE "experiences" DROP CONSTRAINT IF EXISTS "experiences_logo_on_dark_id_media_id_fk";
  ALTER TABLE "_experiences_v" DROP CONSTRAINT IF EXISTS "_experiences_v_version_logo_id_media_id_fk";
  ALTER TABLE "_experiences_v" DROP CONSTRAINT IF EXISTS "_experiences_v_version_logo_on_dark_id_media_id_fk";
  DROP INDEX IF EXISTS "experiences_logo_idx";
  DROP INDEX IF EXISTS "experiences_logo_on_dark_idx";
  DROP INDEX IF EXISTS "_experiences_v_version_version_logo_idx";
  DROP INDEX IF EXISTS "_experiences_v_version_version_logo_on_dark_idx";
  ALTER TABLE "experiences" DROP COLUMN IF EXISTS "logo_id";
  ALTER TABLE "experiences" DROP COLUMN IF EXISTS "logo_on_dark_id";
  ALTER TABLE "experiences" DROP COLUMN IF EXISTS "logo_includes_name";
  ALTER TABLE "_experiences_v" DROP COLUMN IF EXISTS "version_logo_id";
  ALTER TABLE "_experiences_v" DROP COLUMN IF EXISTS "version_logo_on_dark_id";
  ALTER TABLE "_experiences_v" DROP COLUMN IF EXISTS "version_logo_includes_name";
  ALTER TABLE "contact_section" DROP COLUMN IF EXISTS "clock_time_zone";
  ALTER TABLE "contact_section" DROP COLUMN IF EXISTS "client_time_zones_first_label";
  ALTER TABLE "contact_section" DROP COLUMN IF EXISTS "client_time_zones_first_time_zone";
  ALTER TABLE "contact_section" DROP COLUMN IF EXISTS "client_time_zones_first_zone_name";
  ALTER TABLE "contact_section" DROP COLUMN IF EXISTS "client_time_zones_second_label";
  ALTER TABLE "contact_section" DROP COLUMN IF EXISTS "client_time_zones_second_time_zone";
  ALTER TABLE "contact_section" DROP COLUMN IF EXISTS "client_time_zones_second_zone_name";
  ALTER TABLE "_contact_section_v" DROP COLUMN IF EXISTS "version_clock_time_zone";
  ALTER TABLE "_contact_section_v" DROP COLUMN IF EXISTS "version_client_time_zones_first_label";
  ALTER TABLE "_contact_section_v" DROP COLUMN IF EXISTS "version_client_time_zones_first_time_zone";
  ALTER TABLE "_contact_section_v" DROP COLUMN IF EXISTS "version_client_time_zones_first_zone_name";
  ALTER TABLE "_contact_section_v" DROP COLUMN IF EXISTS "version_client_time_zones_second_label";
  ALTER TABLE "_contact_section_v" DROP COLUMN IF EXISTS "version_client_time_zones_second_time_zone";
  ALTER TABLE "_contact_section_v" DROP COLUMN IF EXISTS "version_client_time_zones_second_zone_name";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "nav_labels_projects";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "nav_labels_testimonials";
  ALTER TABLE "_site_settings_v" DROP COLUMN IF EXISTS "version_nav_labels_projects";
  ALTER TABLE "_site_settings_v" DROP COLUMN IF EXISTS "version_nav_labels_testimonials";
  DROP TYPE IF EXISTS "public"."enum_testimonials_status";
  DROP TYPE IF EXISTS "public"."enum__testimonials_v_version_status";
  DROP TYPE IF EXISTS "public"."enum_testimonials_section_status";
  DROP TYPE IF EXISTS "public"."enum__testimonials_section_v_version_status";`)
}
