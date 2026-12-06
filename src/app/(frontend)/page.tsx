import { About } from '@/components/about/about'
import { Contact } from '@/components/contact/contact'
import { Experience } from '@/components/experience/experience'
import { Hero } from '@/components/hero/hero'
import { Resume } from '@/components/resume/resume'
import { SiteFooter } from '@/components/site-footer/site-footer'
import { SiteHeader } from '@/components/site-header/site-header'
import { getSiteContent } from '@/lib/content'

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
        resume={content.resumeDownload}
        email={site.email}
        linkedin={site.linkedin}
        doors={content.doors}
      />
      <main id="main" tabIndex={-1}>
        <Hero hero={content.hero} site={site} doors={content.doors} />
        <About about={content.about} />
        <Resume resume={content.resume} download={content.resumeDownload} />
        <Experience experience={content.experience} />
        <Contact contact={content.contact} />
      </main>
      <SiteFooter copyright={site.footer.copyright} tagline={site.footer.tagline} />
    </>
  )
}
