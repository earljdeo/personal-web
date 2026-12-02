import { ButtonLink } from '@/components/ui/button'
import { PageSection } from '@/components/ui/page-section'
import type { SiteContent } from '@/lib/content-types'

import { SkillGroup } from './skill-group'

type Props = {
  resume: SiteContent['resume']
  download: SiteContent['resumeDownload']
}

/** Resume section: skill groups and the download banner (design handoff §4.4). */
export function Resume({ resume, download }: Props) {
  const { banner } = resume

  return (
    <PageSection id="resume" heading={resume.heading}>
      {resume.skillGroups.length > 0 ? (
        <ul className="resume-groups list-unstyled">
          {resume.skillGroups.map((group, index) => (
            <SkillGroup
              key={`${group.title}-${index}`}
              title={group.title}
              skills={group.skills}
              isInitiallyOpen={group.openOnMobile}
            />
          ))}
        </ul>
      ) : null}

      {/* The banner exists to offer the PDF, so it only appears once a résumé is uploaded. */}
      {download ? (
        <div className="resume-banner">
          <div className="resume-banner-text">
            <p className="resume-banner-eyebrow">{banner.eyebrow}</p>
            <h3 className="resume-banner-title">{banner.title}</h3>
            {banner.description ? (
              <p className="resume-banner-description">
                <span className="d-none d-lg-inline">{banner.description}</span>
                <span className="d-lg-none">{banner.shortDescription}</span>
              </p>
            ) : null}
          </div>
          <ButtonLink
            href={download.url}
            download
            icon="download"
            isFullWidthOnMobile
            className="resume-banner-button"
          >
            {download.label}
          </ButtonLink>
        </div>
      ) : null}
    </PageSection>
  )
}
