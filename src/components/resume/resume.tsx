import { ButtonLink } from '@/components/ui/button'
import { PageSection } from '@/components/ui/page-section'
import { SectionHeading, SectionLede } from '@/components/ui/section-heading'
import type { SiteContent } from '@/lib/content-types'
import { pluralize } from '@/lib/format'

import { SkillsMarquee } from './skills-marquee'

type Props = {
  resume: SiteContent['resume']
  download: SiteContent['resumeDownload']
}

/**
 * Skills (address #resume, kept from v1), on the ink band: the heading, the moving strip, the
 * skill groups as ruled columns, then the résumé band.
 */
export function Resume({ resume, download }: Props) {
  const { heading, banner } = resume

  return (
    <PageSection id="resume" band="dark" labelledBy="resume-title" className="resume">
      <div className="page-section-wrap resume-head">
        <SectionHeading id="resume-title" text={heading.title} className="resume-title" />
        <SectionLede heading={heading} className="resume-lede" />
      </div>

      <SkillsMarquee skills={resume.marqueeSkills} />

      <div className="page-section-wrap resume-body">
        {resume.skillGroups.length > 0 ? (
          <ul className="resume-groups list-unstyled">
            {resume.skillGroups.map((group, index) => (
              <li key={`${group.title}-${index}`} className="resume-group">
                <h3 className="resume-group-title">{group.title}</h3>
                <p className="resume-group-count">{pluralize(group.skills.length, 'skill')}</p>
                <ul className="resume-group-skills list-unstyled">
                  {group.skills.map((skill, skillIndex) => (
                    <li key={`${skill}-${skillIndex}`}>{skill}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : null}

        {/* The band exists to offer the PDF, so it only appears once a résumé is uploaded. */}
        {download ? (
          <div className="resume-banner">
            <p className="resume-banner-text">
              <span className="resume-banner-name">{banner.title}</span>
              {banner.description ? (
                <>
                  <span className="d-none d-lg-inline">{banner.description}</span>
                  <span className="d-lg-none">{banner.shortDescription}</span>
                </>
              ) : null}
            </p>
            <ButtonLink
              href={download.url}
              download
              variant="sun"
              size="lg"
              icon="arrow-down"
              isFullWidthOnMobile
            >
              {download.label}
            </ButtonLink>
          </div>
        ) : null}
      </div>
    </PageSection>
  )
}
