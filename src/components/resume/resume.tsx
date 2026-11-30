import { ButtonLink } from '@/components/ui/button'
import { PageSection } from '@/components/ui/page-section'
import type { SiteContent } from '@/lib/content-types'

import styles from './resume.module.scss'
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
        <ul className={styles.groups}>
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
        <div className={styles.banner}>
          <div className={styles.bannerText}>
            <p className={styles.bannerEyebrow}>{banner.eyebrow}</p>
            <h3 className={styles.bannerTitle}>{banner.title}</h3>
            {banner.description ? (
              <p className={styles.bannerDescription}>
                <span className={styles.desktopOnly}>{banner.description}</span>
                <span className={styles.mobileOnly}>{banner.shortDescription}</span>
              </p>
            ) : null}
          </div>
          <ButtonLink
            href={download.url}
            download
            icon="download"
            isFullWidthOnMobile
            className={styles.bannerButton}
          >
            {download.label}
          </ButtonLink>
        </div>
      ) : null}
    </PageSection>
  )
}
