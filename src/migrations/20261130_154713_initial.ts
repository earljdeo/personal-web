import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_experiences_work_type" AS ENUM('full-time', 'part-time', 'contract', 'freelance');
  CREATE TYPE "public"."enum_experiences_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__experiences_v_version_work_type" AS ENUM('full-time', 'part-time', 'contract', 'freelance');
  CREATE TYPE "public"."enum__experiences_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_projects_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__projects_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_home_primary_button_target" AS ENUM('home', 'about', 'resume', 'experiences', 'contact');
  CREATE TYPE "public"."enum_home_secondary_button_target" AS ENUM('home', 'about', 'resume', 'experiences', 'contact');
  CREATE TYPE "public"."enum_home_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__home_v_version_primary_button_target" AS ENUM('home', 'about', 'resume', 'experiences', 'contact');
  CREATE TYPE "public"."enum__home_v_version_secondary_button_target" AS ENUM('home', 'about', 'resume', 'experiences', 'contact');
  CREATE TYPE "public"."enum__home_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_about_facts_source" AS ENUM('custom', 'location', 'availability');
  CREATE TYPE "public"."enum_about_info_cards_icon" AS ENUM('code', 'monitor', 'sparkles', 'bot', 'nodes', 'pencil', 'coding', 'riding', 'coffee', 'badminton', 'taekwondo', 'gaming', 'briefcase', 'graduation-cap');
  CREATE TYPE "public"."enum_about_fun_facts_icon" AS ENUM('code', 'monitor', 'sparkles', 'bot', 'nodes', 'pencil', 'coding', 'riding', 'coffee', 'badminton', 'taekwondo', 'gaming', 'briefcase', 'graduation-cap');
  CREATE TYPE "public"."enum_about_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__about_v_version_facts_source" AS ENUM('custom', 'location', 'availability');
  CREATE TYPE "public"."enum__about_v_version_info_cards_icon" AS ENUM('code', 'monitor', 'sparkles', 'bot', 'nodes', 'pencil', 'coding', 'riding', 'coffee', 'badminton', 'taekwondo', 'gaming', 'briefcase', 'graduation-cap');
  CREATE TYPE "public"."enum__about_v_version_fun_facts_icon" AS ENUM('code', 'monitor', 'sparkles', 'bot', 'nodes', 'pencil', 'coding', 'riding', 'coffee', 'badminton', 'taekwondo', 'gaming', 'briefcase', 'graduation-cap');
  CREATE TYPE "public"."enum__about_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_resume_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__resume_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_experience_section_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__experience_section_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_contact_section_methods_type" AS ENUM('email', 'linkedin', 'location', 'availability');
  CREATE TYPE "public"."enum_contact_section_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__contact_section_v_version_methods_type" AS ENUM('email', 'linkedin', 'location', 'availability');
  CREATE TYPE "public"."enum__contact_section_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_site_settings_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__site_settings_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "experiences_highlights" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "experiences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"role" varchar,
  	"company" varchar,
  	"company_context" varchar,
  	"location" varchar,
  	"work_type" "enum_experiences_work_type",
  	"start_date" timestamp(3) with time zone,
  	"is_current" boolean DEFAULT false,
  	"end_date" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_experiences_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_experiences_v_version_highlights" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_experiences_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_role" varchar,
  	"version_company" varchar,
  	"version_company_context" varchar,
  	"version_location" varchar,
  	"version_work_type" "enum__experiences_v_version_work_type",
  	"version_start_date" timestamp(3) with time zone,
  	"version_is_current" boolean DEFAULT false,
  	"version_end_date" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__experiences_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "projects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"title" varchar,
  	"kicker" varchar,
  	"description" varchar,
  	"logo_id" integer,
  	"logo_on_dark_id" integer,
  	"url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_projects_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "projects_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_projects_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version__order" varchar,
  	"version_title" varchar,
  	"version_kicker" varchar,
  	"version_description" varchar,
  	"version_logo_id" integer,
  	"version_logo_on_dark_id" integer,
  	"version_url" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__projects_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_projects_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"prefix" varchar DEFAULT '',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"experiences_id" integer,
  	"projects_id" integer,
  	"media_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "home_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"label" varchar,
  	"short_label" varchar
  );
  
  CREATE TABLE "home" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"greeting" varchar DEFAULT 'Hello, I’m',
  	"bio" jsonb,
  	"primary_button_label" varchar DEFAULT 'View Experience',
  	"primary_button_target" "enum_home_primary_button_target" DEFAULT 'experiences',
  	"secondary_button_label" varchar DEFAULT 'Contact Me',
  	"secondary_button_target" "enum_home_secondary_button_target" DEFAULT 'contact',
  	"portrait_id" integer,
  	"now_card_show" boolean DEFAULT true,
  	"now_card_label" varchar DEFAULT 'Now',
  	"now_card_title" varchar,
  	"now_card_details" varchar,
  	"_status" "enum_home_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_home_v_version_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"label" varchar,
  	"short_label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_home_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_greeting" varchar DEFAULT 'Hello, I’m',
  	"version_bio" jsonb,
  	"version_primary_button_label" varchar DEFAULT 'View Experience',
  	"version_primary_button_target" "enum__home_v_version_primary_button_target" DEFAULT 'experiences',
  	"version_secondary_button_label" varchar DEFAULT 'Contact Me',
  	"version_secondary_button_target" "enum__home_v_version_secondary_button_target" DEFAULT 'contact',
  	"version_portrait_id" integer,
  	"version_now_card_show" boolean DEFAULT true,
  	"version_now_card_label" varchar DEFAULT 'Now',
  	"version_now_card_title" varchar,
  	"version_now_card_details" varchar,
  	"version__status" "enum__home_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "about_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"source" "enum_about_facts_source" DEFAULT 'custom',
  	"value" varchar,
  	"hide_on_mobile" boolean DEFAULT false
  );
  
  CREATE TABLE "about_info_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_about_info_cards_icon",
  	"title" varchar,
  	"body" varchar
  );
  
  CREATE TABLE "about_fun_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_about_fun_facts_icon",
  	"label" varchar
  );
  
  CREATE TABLE "about" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"lede" varchar,
  	"avatar_id" integer,
  	"subtitle" varchar,
  	"short_subtitle" varchar,
  	"summary_lead" varchar,
  	"summary_body" varchar,
  	"industries_label" varchar DEFAULT 'Industries',
  	"fun_facts_eyebrow" varchar DEFAULT 'Passions & fun facts',
  	"fun_facts_title" varchar DEFAULT 'When I’m not shipping code',
  	"_status" "enum_about_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "about_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_about_v_version_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"source" "enum__about_v_version_facts_source" DEFAULT 'custom',
  	"value" varchar,
  	"hide_on_mobile" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_about_v_version_info_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__about_v_version_info_cards_icon",
  	"title" varchar,
  	"body" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_about_v_version_fun_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__about_v_version_fun_facts_icon",
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_about_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_title" varchar,
  	"version_lede" varchar,
  	"version_avatar_id" integer,
  	"version_subtitle" varchar,
  	"version_short_subtitle" varchar,
  	"version_summary_lead" varchar,
  	"version_summary_body" varchar,
  	"version_industries_label" varchar DEFAULT 'Industries',
  	"version_fun_facts_eyebrow" varchar DEFAULT 'Passions & fun facts',
  	"version_fun_facts_title" varchar DEFAULT 'When I’m not shipping code',
  	"version__status" "enum__about_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_about_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "resume_skill_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"open_on_mobile" boolean DEFAULT false
  );
  
  CREATE TABLE "resume" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"lede" varchar,
  	"mobile_lede" varchar,
  	"resume_file_id" integer,
  	"download_label" varchar DEFAULT 'Download Resume (PDF)',
  	"short_download_label" varchar DEFAULT 'Resume (PDF)',
  	"banner_eyebrow" varchar DEFAULT 'Full resume',
  	"banner_title" varchar,
  	"banner_description" varchar,
  	"banner_short_description" varchar,
  	"_status" "enum_resume_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "resume_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_resume_v_version_skill_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"open_on_mobile" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_resume_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_title" varchar,
  	"version_lede" varchar,
  	"version_mobile_lede" varchar,
  	"version_resume_file_id" integer,
  	"version_download_label" varchar DEFAULT 'Download Resume (PDF)',
  	"version_short_download_label" varchar DEFAULT 'Resume (PDF)',
  	"version_banner_eyebrow" varchar DEFAULT 'Full resume',
  	"version_banner_title" varchar,
  	"version_banner_description" varchar,
  	"version_banner_short_description" varchar,
  	"version__status" "enum__resume_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_resume_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "experience_section" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"lede" varchar,
  	"projects_title" varchar DEFAULT 'Selected projects',
  	"projects_note" varchar,
  	"_status" "enum_experience_section_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_experience_section_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_title" varchar,
  	"version_lede" varchar,
  	"version_projects_title" varchar DEFAULT 'Selected projects',
  	"version_projects_note" varchar,
  	"version__status" "enum__experience_section_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "contact_section_methods" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_contact_section_methods_type",
  	"label" varchar
  );
  
  CREATE TABLE "contact_section" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"lede" varchar,
  	"form_title" varchar DEFAULT 'Send a message',
  	"form_hint" varchar DEFAULT 'All fields are required.',
  	"form_name_label" varchar DEFAULT 'Name',
  	"form_name_placeholder" varchar DEFAULT 'Your name',
  	"form_email_label" varchar DEFAULT 'Email',
  	"form_email_placeholder" varchar DEFAULT 'name@company.com',
  	"form_message_label" varchar DEFAULT 'Message',
  	"form_message_placeholder" varchar DEFAULT 'Tell me about the role or project…',
  	"form_submit_label" varchar DEFAULT 'Send Message',
  	"form_privacy_note" varchar,
  	"form_success_title" varchar DEFAULT 'Message sent',
  	"form_success_body" varchar DEFAULT 'Thanks for reaching out. I’ll reply to the email address you provided.',
  	"form_send_another_label" varchar DEFAULT 'Send another message',
  	"_status" "enum_contact_section_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_contact_section_v_version_methods" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" "enum__contact_section_v_version_methods_type",
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_contact_section_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_title" varchar,
  	"version_lede" varchar,
  	"version_form_title" varchar DEFAULT 'Send a message',
  	"version_form_hint" varchar DEFAULT 'All fields are required.',
  	"version_form_name_label" varchar DEFAULT 'Name',
  	"version_form_name_placeholder" varchar DEFAULT 'Your name',
  	"version_form_email_label" varchar DEFAULT 'Email',
  	"version_form_email_placeholder" varchar DEFAULT 'name@company.com',
  	"version_form_message_label" varchar DEFAULT 'Message',
  	"version_form_message_placeholder" varchar DEFAULT 'Tell me about the role or project…',
  	"version_form_submit_label" varchar DEFAULT 'Send Message',
  	"version_form_privacy_note" varchar,
  	"version_form_success_title" varchar DEFAULT 'Message sent',
  	"version_form_success_body" varchar DEFAULT 'Thanks for reaching out. I’ll reply to the email address you provided.',
  	"version_form_send_another_label" varchar DEFAULT 'Send another message',
  	"version__status" "enum__contact_section_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"display_name" varchar,
  	"full_name" varchar,
  	"job_title" varchar,
  	"monogram" varchar,
  	"location" varchar,
  	"timezone" varchar,
  	"availability" varchar,
  	"email" varchar,
  	"linkedin_url" varchar,
  	"nav_labels_home" varchar DEFAULT 'Home',
  	"nav_labels_about" varchar DEFAULT 'About Me',
  	"nav_labels_resume" varchar DEFAULT 'Resume',
  	"nav_labels_experiences" varchar DEFAULT 'Experiences',
  	"nav_labels_contact" varchar DEFAULT 'Contact',
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"_status" "enum_site_settings_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_site_settings_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_display_name" varchar,
  	"version_full_name" varchar,
  	"version_job_title" varchar,
  	"version_monogram" varchar,
  	"version_location" varchar,
  	"version_timezone" varchar,
  	"version_availability" varchar,
  	"version_email" varchar,
  	"version_linkedin_url" varchar,
  	"version_nav_labels_home" varchar DEFAULT 'Home',
  	"version_nav_labels_about" varchar DEFAULT 'About Me',
  	"version_nav_labels_resume" varchar DEFAULT 'Resume',
  	"version_nav_labels_experiences" varchar DEFAULT 'Experiences',
  	"version_nav_labels_contact" varchar DEFAULT 'Contact',
  	"version_seo_title" varchar,
  	"version_seo_description" varchar,
  	"version__status" "enum__site_settings_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  ALTER TABLE "experiences_highlights" ADD CONSTRAINT "experiences_highlights_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."experiences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_experiences_v_version_highlights" ADD CONSTRAINT "_experiences_v_version_highlights_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_experiences_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_experiences_v" ADD CONSTRAINT "_experiences_v_parent_id_experiences_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."experiences"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "projects" ADD CONSTRAINT "projects_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "projects" ADD CONSTRAINT "projects_logo_on_dark_id_media_id_fk" FOREIGN KEY ("logo_on_dark_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "projects_texts" ADD CONSTRAINT "projects_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_projects_v" ADD CONSTRAINT "_projects_v_parent_id_projects_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_projects_v" ADD CONSTRAINT "_projects_v_version_logo_id_media_id_fk" FOREIGN KEY ("version_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_projects_v" ADD CONSTRAINT "_projects_v_version_logo_on_dark_id_media_id_fk" FOREIGN KEY ("version_logo_on_dark_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_projects_v_texts" ADD CONSTRAINT "_projects_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_experiences_fk" FOREIGN KEY ("experiences_id") REFERENCES "public"."experiences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_projects_fk" FOREIGN KEY ("projects_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_stats" ADD CONSTRAINT "home_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home" ADD CONSTRAINT "home_portrait_id_media_id_fk" FOREIGN KEY ("portrait_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_home_v_version_stats" ADD CONSTRAINT "_home_v_version_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v" ADD CONSTRAINT "_home_v_version_portrait_id_media_id_fk" FOREIGN KEY ("version_portrait_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "about_facts" ADD CONSTRAINT "about_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_info_cards" ADD CONSTRAINT "about_info_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_fun_facts" ADD CONSTRAINT "about_fun_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about" ADD CONSTRAINT "about_avatar_id_media_id_fk" FOREIGN KEY ("avatar_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "about_texts" ADD CONSTRAINT "about_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."about"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_v_version_facts" ADD CONSTRAINT "_about_v_version_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_about_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_v_version_info_cards" ADD CONSTRAINT "_about_v_version_info_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_about_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_v_version_fun_facts" ADD CONSTRAINT "_about_v_version_fun_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_about_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_v" ADD CONSTRAINT "_about_v_version_avatar_id_media_id_fk" FOREIGN KEY ("version_avatar_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_v_texts" ADD CONSTRAINT "_about_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_about_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resume_skill_groups" ADD CONSTRAINT "resume_skill_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resume"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resume" ADD CONSTRAINT "resume_resume_file_id_media_id_fk" FOREIGN KEY ("resume_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "resume_texts" ADD CONSTRAINT "resume_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."resume"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_resume_v_version_skill_groups" ADD CONSTRAINT "_resume_v_version_skill_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_resume_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_resume_v" ADD CONSTRAINT "_resume_v_version_resume_file_id_media_id_fk" FOREIGN KEY ("version_resume_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_resume_v_texts" ADD CONSTRAINT "_resume_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_resume_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "contact_section_methods" ADD CONSTRAINT "contact_section_methods_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."contact_section"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_contact_section_v_version_methods" ADD CONSTRAINT "_contact_section_v_version_methods_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_contact_section_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "experiences_highlights_order_idx" ON "experiences_highlights" USING btree ("_order");
  CREATE INDEX "experiences_highlights_parent_id_idx" ON "experiences_highlights" USING btree ("_parent_id");
  CREATE INDEX "experiences_updated_at_idx" ON "experiences" USING btree ("updated_at");
  CREATE INDEX "experiences_created_at_idx" ON "experiences" USING btree ("created_at");
  CREATE INDEX "experiences__status_idx" ON "experiences" USING btree ("_status");
  CREATE INDEX "_experiences_v_version_highlights_order_idx" ON "_experiences_v_version_highlights" USING btree ("_order");
  CREATE INDEX "_experiences_v_version_highlights_parent_id_idx" ON "_experiences_v_version_highlights" USING btree ("_parent_id");
  CREATE INDEX "_experiences_v_parent_idx" ON "_experiences_v" USING btree ("parent_id");
  CREATE INDEX "_experiences_v_version_version_updated_at_idx" ON "_experiences_v" USING btree ("version_updated_at");
  CREATE INDEX "_experiences_v_version_version_created_at_idx" ON "_experiences_v" USING btree ("version_created_at");
  CREATE INDEX "_experiences_v_version_version__status_idx" ON "_experiences_v" USING btree ("version__status");
  CREATE INDEX "_experiences_v_created_at_idx" ON "_experiences_v" USING btree ("created_at");
  CREATE INDEX "_experiences_v_updated_at_idx" ON "_experiences_v" USING btree ("updated_at");
  CREATE INDEX "_experiences_v_latest_idx" ON "_experiences_v" USING btree ("latest");
  CREATE INDEX "projects__order_idx" ON "projects" USING btree ("_order");
  CREATE INDEX "projects_logo_idx" ON "projects" USING btree ("logo_id");
  CREATE INDEX "projects_logo_on_dark_idx" ON "projects" USING btree ("logo_on_dark_id");
  CREATE INDEX "projects_updated_at_idx" ON "projects" USING btree ("updated_at");
  CREATE INDEX "projects_created_at_idx" ON "projects" USING btree ("created_at");
  CREATE INDEX "projects__status_idx" ON "projects" USING btree ("_status");
  CREATE INDEX "projects_texts_order_parent" ON "projects_texts" USING btree ("order","parent_id");
  CREATE INDEX "_projects_v_parent_idx" ON "_projects_v" USING btree ("parent_id");
  CREATE INDEX "_projects_v_version_version__order_idx" ON "_projects_v" USING btree ("version__order");
  CREATE INDEX "_projects_v_version_version_logo_idx" ON "_projects_v" USING btree ("version_logo_id");
  CREATE INDEX "_projects_v_version_version_logo_on_dark_idx" ON "_projects_v" USING btree ("version_logo_on_dark_id");
  CREATE INDEX "_projects_v_version_version_updated_at_idx" ON "_projects_v" USING btree ("version_updated_at");
  CREATE INDEX "_projects_v_version_version_created_at_idx" ON "_projects_v" USING btree ("version_created_at");
  CREATE INDEX "_projects_v_version_version__status_idx" ON "_projects_v" USING btree ("version__status");
  CREATE INDEX "_projects_v_created_at_idx" ON "_projects_v" USING btree ("created_at");
  CREATE INDEX "_projects_v_updated_at_idx" ON "_projects_v" USING btree ("updated_at");
  CREATE INDEX "_projects_v_latest_idx" ON "_projects_v" USING btree ("latest");
  CREATE INDEX "_projects_v_texts_order_parent" ON "_projects_v_texts" USING btree ("order","parent_id");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_experiences_id_idx" ON "payload_locked_documents_rels" USING btree ("experiences_id");
  CREATE INDEX "payload_locked_documents_rels_projects_id_idx" ON "payload_locked_documents_rels" USING btree ("projects_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "home_stats_order_idx" ON "home_stats" USING btree ("_order");
  CREATE INDEX "home_stats_parent_id_idx" ON "home_stats" USING btree ("_parent_id");
  CREATE INDEX "home_portrait_idx" ON "home" USING btree ("portrait_id");
  CREATE INDEX "home__status_idx" ON "home" USING btree ("_status");
  CREATE INDEX "_home_v_version_stats_order_idx" ON "_home_v_version_stats" USING btree ("_order");
  CREATE INDEX "_home_v_version_stats_parent_id_idx" ON "_home_v_version_stats" USING btree ("_parent_id");
  CREATE INDEX "_home_v_version_version_portrait_idx" ON "_home_v" USING btree ("version_portrait_id");
  CREATE INDEX "_home_v_version_version__status_idx" ON "_home_v" USING btree ("version__status");
  CREATE INDEX "_home_v_created_at_idx" ON "_home_v" USING btree ("created_at");
  CREATE INDEX "_home_v_updated_at_idx" ON "_home_v" USING btree ("updated_at");
  CREATE INDEX "_home_v_latest_idx" ON "_home_v" USING btree ("latest");
  CREATE INDEX "about_facts_order_idx" ON "about_facts" USING btree ("_order");
  CREATE INDEX "about_facts_parent_id_idx" ON "about_facts" USING btree ("_parent_id");
  CREATE INDEX "about_info_cards_order_idx" ON "about_info_cards" USING btree ("_order");
  CREATE INDEX "about_info_cards_parent_id_idx" ON "about_info_cards" USING btree ("_parent_id");
  CREATE INDEX "about_fun_facts_order_idx" ON "about_fun_facts" USING btree ("_order");
  CREATE INDEX "about_fun_facts_parent_id_idx" ON "about_fun_facts" USING btree ("_parent_id");
  CREATE INDEX "about_avatar_idx" ON "about" USING btree ("avatar_id");
  CREATE INDEX "about__status_idx" ON "about" USING btree ("_status");
  CREATE INDEX "about_texts_order_parent" ON "about_texts" USING btree ("order","parent_id");
  CREATE INDEX "_about_v_version_facts_order_idx" ON "_about_v_version_facts" USING btree ("_order");
  CREATE INDEX "_about_v_version_facts_parent_id_idx" ON "_about_v_version_facts" USING btree ("_parent_id");
  CREATE INDEX "_about_v_version_info_cards_order_idx" ON "_about_v_version_info_cards" USING btree ("_order");
  CREATE INDEX "_about_v_version_info_cards_parent_id_idx" ON "_about_v_version_info_cards" USING btree ("_parent_id");
  CREATE INDEX "_about_v_version_fun_facts_order_idx" ON "_about_v_version_fun_facts" USING btree ("_order");
  CREATE INDEX "_about_v_version_fun_facts_parent_id_idx" ON "_about_v_version_fun_facts" USING btree ("_parent_id");
  CREATE INDEX "_about_v_version_version_avatar_idx" ON "_about_v" USING btree ("version_avatar_id");
  CREATE INDEX "_about_v_version_version__status_idx" ON "_about_v" USING btree ("version__status");
  CREATE INDEX "_about_v_created_at_idx" ON "_about_v" USING btree ("created_at");
  CREATE INDEX "_about_v_updated_at_idx" ON "_about_v" USING btree ("updated_at");
  CREATE INDEX "_about_v_latest_idx" ON "_about_v" USING btree ("latest");
  CREATE INDEX "_about_v_texts_order_parent" ON "_about_v_texts" USING btree ("order","parent_id");
  CREATE INDEX "resume_skill_groups_order_idx" ON "resume_skill_groups" USING btree ("_order");
  CREATE INDEX "resume_skill_groups_parent_id_idx" ON "resume_skill_groups" USING btree ("_parent_id");
  CREATE INDEX "resume_resume_file_idx" ON "resume" USING btree ("resume_file_id");
  CREATE INDEX "resume__status_idx" ON "resume" USING btree ("_status");
  CREATE INDEX "resume_texts_order_parent" ON "resume_texts" USING btree ("order","parent_id");
  CREATE INDEX "_resume_v_version_skill_groups_order_idx" ON "_resume_v_version_skill_groups" USING btree ("_order");
  CREATE INDEX "_resume_v_version_skill_groups_parent_id_idx" ON "_resume_v_version_skill_groups" USING btree ("_parent_id");
  CREATE INDEX "_resume_v_version_version_resume_file_idx" ON "_resume_v" USING btree ("version_resume_file_id");
  CREATE INDEX "_resume_v_version_version__status_idx" ON "_resume_v" USING btree ("version__status");
  CREATE INDEX "_resume_v_created_at_idx" ON "_resume_v" USING btree ("created_at");
  CREATE INDEX "_resume_v_updated_at_idx" ON "_resume_v" USING btree ("updated_at");
  CREATE INDEX "_resume_v_latest_idx" ON "_resume_v" USING btree ("latest");
  CREATE INDEX "_resume_v_texts_order_parent" ON "_resume_v_texts" USING btree ("order","parent_id");
  CREATE INDEX "experience_section__status_idx" ON "experience_section" USING btree ("_status");
  CREATE INDEX "_experience_section_v_version_version__status_idx" ON "_experience_section_v" USING btree ("version__status");
  CREATE INDEX "_experience_section_v_created_at_idx" ON "_experience_section_v" USING btree ("created_at");
  CREATE INDEX "_experience_section_v_updated_at_idx" ON "_experience_section_v" USING btree ("updated_at");
  CREATE INDEX "_experience_section_v_latest_idx" ON "_experience_section_v" USING btree ("latest");
  CREATE INDEX "contact_section_methods_order_idx" ON "contact_section_methods" USING btree ("_order");
  CREATE INDEX "contact_section_methods_parent_id_idx" ON "contact_section_methods" USING btree ("_parent_id");
  CREATE INDEX "contact_section__status_idx" ON "contact_section" USING btree ("_status");
  CREATE INDEX "_contact_section_v_version_methods_order_idx" ON "_contact_section_v_version_methods" USING btree ("_order");
  CREATE INDEX "_contact_section_v_version_methods_parent_id_idx" ON "_contact_section_v_version_methods" USING btree ("_parent_id");
  CREATE INDEX "_contact_section_v_version_version__status_idx" ON "_contact_section_v" USING btree ("version__status");
  CREATE INDEX "_contact_section_v_created_at_idx" ON "_contact_section_v" USING btree ("created_at");
  CREATE INDEX "_contact_section_v_updated_at_idx" ON "_contact_section_v" USING btree ("updated_at");
  CREATE INDEX "_contact_section_v_latest_idx" ON "_contact_section_v" USING btree ("latest");
  CREATE INDEX "site_settings__status_idx" ON "site_settings" USING btree ("_status");
  CREATE INDEX "_site_settings_v_version_version__status_idx" ON "_site_settings_v" USING btree ("version__status");
  CREATE INDEX "_site_settings_v_created_at_idx" ON "_site_settings_v" USING btree ("created_at");
  CREATE INDEX "_site_settings_v_updated_at_idx" ON "_site_settings_v" USING btree ("updated_at");
  CREATE INDEX "_site_settings_v_latest_idx" ON "_site_settings_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "experiences_highlights" CASCADE;
  DROP TABLE "experiences" CASCADE;
  DROP TABLE "_experiences_v_version_highlights" CASCADE;
  DROP TABLE "_experiences_v" CASCADE;
  DROP TABLE "projects" CASCADE;
  DROP TABLE "projects_texts" CASCADE;
  DROP TABLE "_projects_v" CASCADE;
  DROP TABLE "_projects_v_texts" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "home_stats" CASCADE;
  DROP TABLE "home" CASCADE;
  DROP TABLE "_home_v_version_stats" CASCADE;
  DROP TABLE "_home_v" CASCADE;
  DROP TABLE "about_facts" CASCADE;
  DROP TABLE "about_info_cards" CASCADE;
  DROP TABLE "about_fun_facts" CASCADE;
  DROP TABLE "about" CASCADE;
  DROP TABLE "about_texts" CASCADE;
  DROP TABLE "_about_v_version_facts" CASCADE;
  DROP TABLE "_about_v_version_info_cards" CASCADE;
  DROP TABLE "_about_v_version_fun_facts" CASCADE;
  DROP TABLE "_about_v" CASCADE;
  DROP TABLE "_about_v_texts" CASCADE;
  DROP TABLE "resume_skill_groups" CASCADE;
  DROP TABLE "resume" CASCADE;
  DROP TABLE "resume_texts" CASCADE;
  DROP TABLE "_resume_v_version_skill_groups" CASCADE;
  DROP TABLE "_resume_v" CASCADE;
  DROP TABLE "_resume_v_texts" CASCADE;
  DROP TABLE "experience_section" CASCADE;
  DROP TABLE "_experience_section_v" CASCADE;
  DROP TABLE "contact_section_methods" CASCADE;
  DROP TABLE "contact_section" CASCADE;
  DROP TABLE "_contact_section_v_version_methods" CASCADE;
  DROP TABLE "_contact_section_v" CASCADE;
  DROP TABLE "site_settings" CASCADE;
  DROP TABLE "_site_settings_v" CASCADE;
  DROP TYPE "public"."enum_experiences_work_type";
  DROP TYPE "public"."enum_experiences_status";
  DROP TYPE "public"."enum__experiences_v_version_work_type";
  DROP TYPE "public"."enum__experiences_v_version_status";
  DROP TYPE "public"."enum_projects_status";
  DROP TYPE "public"."enum__projects_v_version_status";
  DROP TYPE "public"."enum_home_primary_button_target";
  DROP TYPE "public"."enum_home_secondary_button_target";
  DROP TYPE "public"."enum_home_status";
  DROP TYPE "public"."enum__home_v_version_primary_button_target";
  DROP TYPE "public"."enum__home_v_version_secondary_button_target";
  DROP TYPE "public"."enum__home_v_version_status";
  DROP TYPE "public"."enum_about_facts_source";
  DROP TYPE "public"."enum_about_info_cards_icon";
  DROP TYPE "public"."enum_about_fun_facts_icon";
  DROP TYPE "public"."enum_about_status";
  DROP TYPE "public"."enum__about_v_version_facts_source";
  DROP TYPE "public"."enum__about_v_version_info_cards_icon";
  DROP TYPE "public"."enum__about_v_version_fun_facts_icon";
  DROP TYPE "public"."enum__about_v_version_status";
  DROP TYPE "public"."enum_resume_status";
  DROP TYPE "public"."enum__resume_v_version_status";
  DROP TYPE "public"."enum_experience_section_status";
  DROP TYPE "public"."enum__experience_section_v_version_status";
  DROP TYPE "public"."enum_contact_section_methods_type";
  DROP TYPE "public"."enum_contact_section_status";
  DROP TYPE "public"."enum__contact_section_v_version_methods_type";
  DROP TYPE "public"."enum__contact_section_v_version_status";
  DROP TYPE "public"."enum_site_settings_status";
  DROP TYPE "public"."enum__site_settings_v_version_status";`)
}
