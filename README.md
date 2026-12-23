# personal-web

Personal website built with Next.js (App Router), React, TypeScript and Payload CMS, with
SCSS for styling and PostgreSQL as the CMS database. It is a one-page site (Home, About Me,
Resume, Experiences, Contact) and every word, photo and logo on it can be edited in the admin
panel.

## Requirements

- Node.js 24 (`24.22.3` or newer, the oldest Node 24 that Payload 3.94 supports). The project
  pins Node 24 in `package.json` (`engines`, which Vercel reads) and `.nvmrc` (used by CI).
- npm
- A PostgreSQL database for the CMS

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

   Then set the values in `.env`:

   | Variable                | What it is                                                                                             |
   | ----------------------- | ------------------------------------------------------------------------------------------------------ |
   | `DATABASE_URL`          | PostgreSQL connection string: `postgres://USER:PASSWORD@HOST:5432/DATABASE_NAME`                       |
   | `DATABASE_URL_UNPOOLED` | Optional direct connection string (Neon). Used for schema changes: dev server, seed, migrations        |
   | `PAYLOAD_SECRET`        | Long random value (at least 32 random bytes) used to sign login tokens                                 |
   | `SEED_ASSETS_DIR`       | Folder with the site photos and logos, for `npm run seed` and the preview (below)                      |
   | `BLOB_READ_WRITE_TOKEN` | Optional locally. Empty: uploads go to `media/`. Set (on Vercel): uploads go to Vercel Blob            |
   | `RESEND_API_KEY`        | Required for the contact form. Resend key that emails each message (see [Email alerts](#email-alerts)) |
   | `CONTACT_NOTIFY_EMAIL`  | Required for the contact form. The address that receives the messages                                  |
   | `EMAIL_FROM`            | Optional. Overrides the per-environment sender. Empty: Resend's test sender                            |

   Never commit `.env`. It is listed in `.gitignore`.

3. Fill the empty database with the site content (once):

   ```bash
   npm run seed
   ```

   The seed uploads the photos and logos from `SEED_ASSETS_DIR`, then saves all text, the
   experiences and the projects as published content. It stops without changing anything if
   the database already has content, and it never deletes data. If the folder contains a
   `resume.pdf`, it is uploaded too; otherwise upload the PDF later in the admin panel.

4. Start the development server and create your admin account:

   ```bash
   npm run dev
   ```

   - Website: http://localhost:3000
   - Admin panel: http://localhost:3000/admin. On the first visit you create the first admin user.

### Preview without a database (development only)

When `NODE_ENV` is `development` and `DATABASE_URL` is empty, the site shows the built-in seed
content instead of reading Payload, and logs a note in the terminal. Photos and logos are
served from `SEED_ASSETS_DIR` by a development-only route (`/dev-assets/...`). The contact form
never uses the database, so it works here too when `RESEND_API_KEY` and `CONTACT_NOTIFY_EMAIL`
are set. In production the database is always required.

All content reads go through `src/lib/content.ts`, so the fallback is easy to remove later.

## Editing the site

Open `/admin`. The sidebar is grouped:

| Group           | Item                 | What you edit there                                                                             |
| --------------- | -------------------- | ----------------------------------------------------------------------------------------------- |
| Website content | Home (hero)          | Greeting, portrait, "Now" line, and the bio (the large statement at the top of About me)        |
|                 | About me             | Section heading, facts, summary, industries, highlight cards, fun facts                         |
|                 | Resume & skills      | The moving skills strip, skill groups, the résumé PDF and its band                              |
|                 | Experience section   | Section heading, the "Selected projects" heading and note                                       |
|                 | Testimonials section | Section heading and the LinkedIn pill text                                                      |
|                 | Experiences          | One full-screen slide per job, sorted by start date automatically; optional logos               |
|                 | Projects             | One row per project; drag rows in the list to reorder                                           |
|                 | Testimonials         | One quote per recommendation; drag to reorder. The section hides while none is published        |
|                 | Contact section      | Section heading, contact details, home clock and client time zones, contact rows, all form text |
|                 | Media                | Photos, logos and the résumé PDF                                                                |
| Settings        | Site settings        | Name, job title, logo letters, menu labels, SEO. Used site-wide                                 |
|                 | Admin users          | Who can sign in                                                                                 |

- **Drafts:** every page section, experience and project has **Save draft** and **Publish**.
  Visitors only ever see published content. Publishing updates the live site within seconds.
- **Bio chips:** in Home → Intro & bio, type `/` and choose **Chip** (or use **+** in the
  toolbar). Each chip has words and a Default or Accent style.
- **Figures are emphasized automatically:** numbers such as "9+ years", "20,000+", "90%" or
  "10" are shown in bold wherever they appear in the About summary, the Experience section's intro and the experience highlights. Type plain text; a
  number joined to letters or symbols ("UTC+8", "B2B") stays plain.
- **Icons** for chips, fun facts and highlight cards are picked from a list; they can't be
  uploaded. SVG files are accepted only as project logos (see Security notes).
- **Contact details** (email, LinkedIn, location, time zone, availability) live once in
  Contact section → Contact details. The hero, the time-zone line in About me, the LinkedIn pill
  by the testimonials, the Contact rows and the footer use them, and the About facts can pull location and availability from there. Below
  them, the contact rows pick which details the Contact section shows, with their labels and
  order. Publishing checks each value, and the page checks it again and hides anything that
  fails:
  - Email: a plain address such as `name@example.com` (no spaces, `?`, `&` or quotes).
  - LinkedIn (optional): an `https://` address on `linkedin.com`, such as
    `https://www.linkedin.com/in/your-name`, with no user name, password or port.
  - Location (up to 80 characters), time zone (20) and availability (60), shown as written: no
    phone numbers or
    street addresses, so 5 or more digits in total are refused. Row labels: up to 30 characters.
- **Retired fields:** fields the current design doesn't show are hidden in the admin: the hero's
  old buttons and stats, the chapter index, the chip icon, the line under your name in About me,
  "Start open on phones" on skill groups, the fun facts' small heading and the résumé banner's
  small heading. Their values stay in the database, so an instant rollback to the previous
  version still works. Removing them later is a separate, approved step.
- **Search and link previews:** the page title and description come from Site settings → SEO.
  Search engines also get a canonical address, `/robots.txt`, `/sitemap.xml` and a schema.org
  Person (full name, display name, job title, portrait, LinkedIn and location, never the email).
  Only the production deployment may be indexed; previews, local and CI copies ask crawlers to
  stay out. The share image for link previews is `src/app/(frontend)/opengraph-image.png`, with
  its alt text in `opengraph-image.alt.txt`. It is a fixed picture, so remake it if the name,
  job title or portrait changes.

## Email alerts

The contact form **does not store messages**. Each message is only emailed to you through
[Resend](https://resend.com): nothing is saved in the database or in the admin panel. The form
never touches the database, so a visitor's message never wakes it up.

- **The email:** one per message, in plain text plus a simple, fully escaped HTML version, with
  the visitor's name, email and message. It contains no links. The subject is
  `New message from <name> via your website`, and **Reply-To** is the visitor's address, so you
  can just click Reply.
- **The visitor sees the real result:** the form waits for Resend's answer (up to 10 seconds).
  "Message sent" appears only when Resend accepted the email. If Resend refuses it, the network
  fails or there is no answer in time, the visitor sees: "Sorry, your message wasn't sent.
  Please try again in a moment, or email me at the address shown in the Contact section." The
  server log then shows one short line, `[contact] Email not sent: …`, without the message, the
  addresses or the key. Because nothing is stored, a message whose email fails is not kept
  anywhere, which is why the visitor is told.
- **Spam protection:** server-side validation, a hidden honeypot field (bots get a fake
  "Message sent" and nothing is emailed) and a limit of 5 messages per visitor per 10 minutes
  (per server instance).
- **Settings** (see `.env.example`). The first two are **required** for the form to work.
  Without either one, nothing is sent, the server log names the missing setting, and visitors
  see: "Sorry, the contact form isn't working right now, so your message wasn't sent. Please
  email me at the address shown in the Contact section."
  - `RESEND_API_KEY`: create it in Resend → API Keys with **Sending access** only (not Full
    access). Set it locally in `.env` and also in **Vercel → Settings → Environment
    Variables** (Production, and Preview if the form should work on previews). Treat it as a
    secret.
  - `CONTACT_NOTIFY_EMAIL`: the address that receives the messages. Set it in `.env` and in
    Vercel.
  - `EMAIL_FROM` (optional): overrides the sender below. `Name <address>` replaces the name and
    the address; a bare address replaces only the address and keeps the environment's name.
- **Sender:** `onboarding@resend.dev` (Resend's test sender), with a name that shows where the
  email came from. The environment comes from Vercel's `VERCEL_ENV`; anything else counts as
  local.

  | Where the site runs      | Sender name                 |
  | ------------------------ | --------------------------- |
  | Local development        | `Personal Site Local`       |
  | Vercel Preview           | `Personal Site Preview`     |
  | Vercel Production (live) | `Job Query - Personal Site` |

- **Without a verified domain**, Resend only sends from `onboarding@resend.dev`, and only to the
  email address of the Resend account owner, so `CONTACT_NOTIFY_EMAIL` must be that address. To
  send from your own address (or to anyone else), verify a domain in Resend, then set
  `EMAIL_FROM` to an address on it.
- **Payload's own emails** (such as "forgot password" in the admin) also go through Resend once
  the key is set, with the same sender names and the same test-sender limits. Payload sets up
  its email only when the server starts, so restart the server after changing these settings.
- **Privacy:** each message's name, email and text are sent to Resend so it can deliver the
  email. They go to no other third party, and the site does not keep them.

## Scripts

| Command                      | What it does                                                       |
| ---------------------------- | ------------------------------------------------------------------ |
| `npm run dev`                | Start the development server                                       |
| `npm run build`              | Create a production build (needs the database settings)            |
| `npm run start`              | Serve the production build                                         |
| `npm run lint`               | Run ESLint                                                         |
| `npm run typecheck`          | Generate Next.js route types and run the TypeScript check          |
| `npm run seed`               | Fill an empty database with the site content                       |
| `npm run migrate`            | Apply the database migrations in `src/migrations` (see below)      |
| `npm run generate:types`     | Regenerate `src/payload-types.ts` after changing collections       |
| `npm run generate:importmap` | Regenerate the Payload admin import map                            |
| `npm run test:int`           | Run Vitest tests (`tests/int`; `api.int.spec.ts` needs a database) |
| `npm run test:e2e`           | Run Playwright tests (`tests/e2e`)                                 |
| `npm run devsafe`            | Delete the `.next` build cache, then start the development server  |

`generate:types` and `generate:importmap` do not connect to the database, but `DATABASE_URL`
and `PAYLOAD_SECRET` must be set because they load the Payload config.

The migration carry-over tests (`tests/int/migration-*.int.spec.ts`) are skipped unless
`MIGRATION_TEST_DATABASE_URL` is set. It must be a separate, local database whose name ends in
`_test`, because those tests drop every table in it. CI creates one.

## Database migrations

There are two ways the database schema gets created, and they must never be mixed on one
database:

- **Local development (`npm run dev`, tests, seed):** Payload pushes schema changes straight
  into the database. Never point these at the preview or production database.
- **Preview and production (Vercel):** the build runs `npm run migrate`, then `npm run build`
  (see `vercel.json`). If a migration fails, the build fails and the live site stays as it was.

`npm run migrate` always uses the direct connection (`DATABASE_URL_UNPOOLED`) when it is set,
even with `NODE_ENV=production`, because Neon's pooler is not meant for schema changes. The
running site keeps using the pooled `DATABASE_URL`. On Vercel, `npm run migrate` stops with an
error (and the build fails) if `DATABASE_URL_UNPOOLED` is missing; in CI and locally it falls
back to `DATABASE_URL`. Don't run `npm run migrate` against your
local development database: it was built by schema push, not by migrations.

**When you change collections, globals or fields**, create a migration and commit it with the
change:

```bash
npm run payload -- migrate:create short_description
```

This only compares the Payload config with the last migration in `src/migrations`; it does not
connect to the database. CI fails if a schema change has no migration. Keep migrations backward
compatible (add first, remove in a later release), because a Vercel rollback changes the code,
not the database.

## Continuous integration

GitHub Actions (`.github/workflows`) runs on every pull request and on `main`, with no
credentials. The only secret it reads is the optional `HYGIENE_EXTRA_PATTERN` (a repository
**secret**, never a variable, because variables are printed in this public repository's logs):

- **Hygiene:** `node .github/scripts/hygiene-check.mjs` blocks files that must stay private
  (agent instructions, env files, the Neon link file, PDFs, keys, uploads, screenshots, large
  files, local paths). It checks every file Git would commit, so you can run it before
  committing.
- **npm audit gate:** `node .github/scripts/audit-gate.mjs` fails on any high or critical
  advisory that is not in `.github/audit-allowlist.json`, or whose review date has expired.
- **CI:** lint, typecheck, tests, migrations on an empty PostgreSQL 18 database, a check that
  every schema change has a migration, and the production build. Migrations that move data have
  a carry-over test on a database of their own (`MIGRATION_TEST_DATABASE_URL`). Finally,
  `.github/scripts/revalidation-check.mjs` starts the production build, publishes a change
  through the REST API and checks that the homepage shows it without a rebuild.
- **E2E** (Playwright), **CodeQL** and **dependency review**. Dependabot proposes version updates
  every two months (the 1st of Jan, Mar, May, Jul, Sep and Nov); security updates arrive as soon
  as a vulnerability is flagged.

**Production deploys** (`deploy-production.yml`) start when a pull request is merged into
`main`. They run CI again, then build on Vercel and make the new version live without waiting
for anyone. A release waits for the owner's approval (the GitHub `production-database`
environment) only when it would apply database migrations: when any file in `src/migrations/`
differs from the last successful production release
(`.github/scripts/release-approval.mjs`). A manual run, or a release this can't be checked for,
always waits. A release never replaces a newer one that is already live: the deploy stops if
its commit is older than the last successful release. Actions logs are public in this repository,
so Vercel's build log is never printed there: read it in the Vercel dashboard, or with
`vercel inspect <deployment> --logs` while signed in to Vercel.

## Styling

Styles are written in SCSS.

- `src/styles/_palette.scss`: the colour primitives (Sass only), shared by the tokens and Bootstrap.
- `src/styles/_tokens.scss`: design tokens (colours, the band colours `--fg`/`--bg`, spacing,
  the header height, fonts) as CSS custom properties.
- `src/styles/_mixins.scss`: breakpoints, the motion gates (`motion-ok`, `scroll-motion-ok`,
  `pinnable`), `short-phone` (phones under 764px tall, where the hero name goes on one row), the
  page grid and the display type helpers.
- `src/styles/_motion.scss`: the shared keyframes (`site-rise`, `site-fade-up`, `site-fade-in`,
  `site-draw`).
- `src/styles/bootstrap.scss`: Bootstrap 5.3 (Sass only, no JavaScript), themed to the tokens:
  Reboot, underlined form fields, the pill buttons (`btn` with `btn-pill` and `btn-sun`, sizes
  `btn-sm`, `btn-lg`, `btn-xl`), `visually-hidden` and trimmed utilities (display, flex, gap and
  `w-100` at every breakpoint; margin and padding without breakpoints). The page layouts use CSS
  grid in the partials, not Bootstrap's grid. `_reboot-overrides.scss` keeps the
  site's base rules where Reboot differs. The admin never loads Bootstrap.
- `src/styles/site.scss`: the site's global styles, imported by the frontend layout after
  Bootstrap. It loads the tokens, the reset and the base rules (`_base.scss`), then each
  component's partial in a fixed order: the shared UI, then the page from top to bottom.
- Each component's styles are a partial next to it (`src/components/hero/_hero.scss` for
  `hero.tsx`), added to `site.scss` with `@use`. There are no CSS Modules: ESLint rejects
  `*.module.scss` imports, because their generated class names (`csZEva_fieldRow`) are hard to
  read.
- Fonts (Big Shoulders for display type, Host Grotesk for text) are self-hosted at build time
  with `next/font/google`: visitors never contact Google. The frontend layout sets their CSS
  variables (`--font-big-shoulders`, `--font-host-grotesk`) inline on `<html>`.
- **Motion is native CSS**, with no animation library. The load intro and the skills strip are
  CSS keyframes; the scroll effects use scroll-driven animations, only where the browser supports
  `animation-timeline: view()` and the visitor allows motion. Everywhere else the page shows its
  final, still state.
- **Job slides** pin on screens of 1024 × 760 px and up, and un-pin while "more" is open or
  keyboard focus is inside them. A small script (`experience-slides.tsx`) measures each slide, so
  one taller than the screen pins with its bottom (the title) on screen, and lets the titles rise
  once, by time, as they come into view: a scroll timeline stops while a slide is pinned.
- `next.config.ts` silences the Sass deprecation warnings Bootstrap 5.3 causes;
  `tests/int/styles.int.spec.ts` checks the site's own Sass has none.

**Class names** are readable kebab-case, used alongside Bootstrap's own classes:

- The block is the component's (and its partial's) name: `hero`, `site-header`, `contact`.
- Its parts are `block-element` (`hero-words`, `contact-form`) and variants
  `block-element--variant` (`about-chip--accent`). No underscores.
- A state is `is-*`, always together with a block class (`site-header-link is-active`). Inputs
  with an error use Bootstrap's `is-invalid`.
- Keyframes start with the block (`hero-photo-in`), or `site-` for the shared ones. No class is
  named like one of Bootstrap's.
- Where Bootstrap already has the piece, use its class: `form-control`, `form-label`,
  `btn btn-pill`, `list-unstyled`, and `d-none d-lg-inline` /
  `d-lg-none` for text shown only on desktop or only on smaller screens.

`tests/int/styles.int.spec.ts` checks each partial's classes start with its block, and
`tests/e2e/class-names.e2e.spec.ts` checks every class on the homepage is readable.

**Visual comparison.** `npm run test:visual` compares screenshots of two running production
builds, usually `main` and a branch, at four widths, with a few interaction states (pill hover
and focus on each band, form errors, the open menu, the paused strip) and the admin login page.
After a redesign every pixel differs, so record the first baseline from the approved build. Record the baseline against `main`
(`VISUAL_BASE_URL=http://localhost:3101 npm run test:visual -- --update-snapshots=all`), then
run it against the branch (`VISUAL_BASE_URL=http://localhost:3102 npm run test:visual`). Both
runs must use the same browser: Playwright's Chromium by default, or an installed one with
`VISUAL_CHANNEL=msedge`. The screenshots show the site's photos, so they stay on your machine
(git-ignored, and blocked by the hygiene check). Never commit or upload them.

## Project structure

```
src/
  app/
    (frontend)/   Public site: layout, page, share image, contact server action, dev-assets route
    (payload)/    Payload admin panel and REST API routes
    robots.ts, sitemap.ts   Crawler rules and the sitemap (production only lets crawlers in)
  access/         Who can read and change what
  blocks/         Rich-text blocks (the bio Chip)
  collections/    Experiences, Projects, Testimonials, Media, Users
  components/     Site sections and UI components (+ admin helpers)
  globals/        Home, About, Resume, Experience section, Testimonials section, Contact section,
                  Site settings
  hooks/          Rebuild the homepage after content changes
  lib/            Content loading, validation, formatting, security headers, media storage, email
                  (contact-alert.ts emails contact messages; email-sender.ts picks the sender)
  migrations/     Database migrations (created with migrate:create, applied by npm run migrate)
  seed/           Seed content and the seed script
  styles/         Palette, tokens, mixins, reset, the Bootstrap theme and the site styles
  payload.config.ts
tests/
  int/            Vitest tests
  e2e/            Playwright tests
  visual/         Visual before/after comparison (npm run test:visual)
.github/
  workflows/      CI, CodeQL
  scripts/        Hygiene check and npm audit gate (run by CI, also runnable locally)
vercel.json       Vercel build settings: migrations then build, Singapore region
```

## Security notes

- Visitors can read published content only. Creating, changing and deleting content needs an
  admin login. The GraphQL API is turned off.
- Contact messages are not stored. After server-side validation, a honeypot check and
  per-visitor rate limiting, each message is sent from the server to Resend's API (never from
  the browser, so the Content Security Policy needs no extra host) and emailed to you. Header
  values have line breaks removed and the HTML version escapes everything the visitor wrote.
- Uploads accept PNG, JPEG, WebP and PDF up to 5 MB. Visitors can only open media that
  published content uses. With Vercel Blob on, each of these files needs a name that isn't in
  Media yet; the admin refuses a repeated name and asks you to rename the file.
- SVG (a format that can carry scripts) is accepted only for the two project logo fields, up to
  256 KB, with these protections:
  - On upload, `src/lib/svg-logo-check.ts` reads the file and accepts only plain drawings: no
    scripts or event handlers, no links outside the file, no embedded pictures or web content, no
    DOCTYPE or processing instructions. A refused file is never stored. SVGs must go through the
    server (never straight from the browser to Blob), and a file is checked by its content, not
    just its name.
  - When served, SVG files get a locked-down Content Security Policy (`sandbox`, nothing but
    inline styles), `nosniff` and `Content-Disposition: attachment`, from both Payload and
    `next.config.ts`, so opening one directly can't run anything.
  - The site shows logos only in `<img>`, where SVG can't run scripts, and never inlines their
    markup. `next/image` keeps SVG turned off.
- With Vercel Blob, files are still served by Payload at `/api/media/file/...`, which checks
  that rule first. Visitors never get the Blob address, and each stored file gets a random,
  unguessable name.
- Security headers (CSP, HSTS, X-Content-Type-Options, Referrer-Policy, frame restrictions) are
  set in `next.config.ts` (see `src/lib/security-headers.ts`).
- Vercel Web Analytics (`@vercel/analytics`) counts page views on the public pages only (not
  `/admin`), and only on Vercel deployments. It sets no cookies. Its script and page-view reports
  go through the site's own `/_vercel/insights/` path to Vercel, which already hosts the site, so
  the Content Security Policy needs no extra host.

## Notes

- Image optimization and resizing are off. They need the `sharp` package, whose native binary
  is blocked by Windows Smart App Control on the development PC. The provided images are
  already sized and compressed. Enable `sharp` on hosting where it can run.
- Uploaded media files are stored locally in `/media`, which is ignored by Git. On Vercel
  (when `BLOB_READ_WRITE_TOKEN` is set) they are stored in Vercel Blob instead.
- The admin end-to-end tests seed and delete a test user. Run them only against a local
  development database, never production.
