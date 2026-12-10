import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'

import { Experiences } from './collections/Experiences'
import { MEDIA_MAX_FILE_SIZE, Media } from './collections/Media'
import { Projects } from './collections/Projects'
import { Testimonials } from './collections/Testimonials'
import { Users } from './collections/Users'
import { About } from './globals/About'
import { ContactSection } from './globals/ContactSection'
import { ExperienceSection } from './globals/ExperienceSection'
import { Home } from './globals/Home'
import { Resume } from './globals/Resume'
import { SiteSettings } from './globals/SiteSettings'
import { TestimonialsSection } from './globals/TestimonialsSection'
import { emailAdapter } from './lib/email'
import { requireEnv, resolveDatabaseUrl } from './lib/env'
import { mediaStoragePlugin } from './lib/media-storage'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' · Website admin',
    },
  },
  collections: [Experiences, Projects, Testimonials, Media, Users],
  globals: [
    Home,
    About,
    Resume,
    ExperienceSection,
    TestimonialsSection,
    ContactSection,
    SiteSettings,
  ],
  editor: lexicalEditor(),
  // Fail fast with a clear message instead of starting Payload with an empty secret or
  // connection string. Only the CMS routes (/admin, /api) and the CLI load this config.
  secret: requireEnv('PAYLOAD_SECRET'),
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      // Pooled in production, direct for schema changes in development: see resolveDatabaseUrl.
      connectionString: resolveDatabaseUrl(),
    },
  }),
  // Resend only when RESEND_API_KEY is set, for Payload's own emails such as "forgot password"
  // (the contact form calls Resend directly; see src/lib/contact-alert.ts). Without the key,
  // Payload's default sends nothing and only logs the attempt.
  email: emailAdapter(),
  // The site reads content through Payload's Local API, so the GraphQL API is not needed.
  // Turning it off removes an unused public endpoint.
  graphQL: { disable: true },
  upload: {
    limits: { fileSize: MEDIA_MAX_FILE_SIZE },
    abortOnLimit: true,
  },
  // `sharp` is intentionally not configured: its native Windows binary is blocked by
  // Windows Smart App Control. Without it Payload stores uploads as-is and cannot resize or
  // crop images. To enable resizing, install `sharp`, import it here and pass `sharp`.
  plugins: [
    // Vercel Blob for uploads when BLOB_READ_WRITE_TOKEN is set; otherwise the local media/ folder.
    mediaStoragePlugin(),
  ],
})
