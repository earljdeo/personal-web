import { About } from '@/components/about/about'
import { Contact } from '@/components/contact/contact'
import { Experience } from '@/components/experience/experience'
import { Hero } from '@/components/hero/hero'
import { Projects } from '@/components/projects/projects'
import { Resume } from '@/components/resume/resume'
import { SiteFooter } from '@/components/site-footer/site-footer'
import { SiteHeader } from '@/components/site-header/site-header'
import { Testimonials } from '@/components/testimonials/testimonials'
import { getSiteContent } from '@/lib/content'
import { personJsonLd } from '@/lib/person-json-ld'
import { getSiteUrl } from '@/lib/site-url'

// Static page, rebuilt when content is published (see src/hooks/revalidate-site.ts).
// The hourly refresh is a safety net in case an on-demand rebuild is missed.
export const revalidate = 3600

export default async function HomePage() {
  const content = await getSiteContent()
  const { site } = content

  return (
    <>
      <SiteHeader
        nav={content.nav}
        monogram={site.monogram}
        displayName={site.displayName}
        homeLabel={content.homeLabel}
        resume={content.resumeDownload}
      />
      <main id="main" tabIndex={-1}>
        <Hero hero={content.hero} site={site} />
        <About about={content.about} />
        <Experience experience={content.experience} />
        <Projects projects={content.projects} />
        <Resume resume={content.resume} download={content.resumeDownload} />
        <Testimonials testimonials={content.testimonials} />
        <Contact contact={content.contact} />
      </main>
      <SiteFooter copyright={site.footer.copyright} tagline={site.footer.tagline} />
      {/* A data block for search engines, never run. React writes a script's single text child
          as-is (no HTML entities), and personJsonLd escapes every "<" so CMS text can't end it. */}
      <script type="application/ld+json">{personJsonLd(content, getSiteUrl())}</script>
    </>
  )
}
