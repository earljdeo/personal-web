import { PageSection } from '@/components/ui/page-section'
import { TagList } from '@/components/ui/tag-list'
import type { ProjectCardData, SiteContent, TimelineEntry } from '@/lib/content-types'

import styles from './experience.module.scss'

type Props = { experience: SiteContent['experience'] }

/** Experiences: timeline (§3.12) and selected projects (§3.15, §4.5). */
export function Experience({ experience }: Props) {
  return (
    <PageSection id="experiences" heading={experience.heading}>
      {experience.entries.length > 0 ? (
        <ol className={styles.timeline}>
          {experience.entries.map((entry) => (
            <TimelineItem key={entry.id} entry={entry} />
          ))}
        </ol>
      ) : null}

      {experience.projects.length > 0 ? (
        <div className={styles.projects}>
          <div className={styles.projectsHeader}>
            <h3 className={styles.projectsTitle}>{experience.projectsTitle}</h3>
            {experience.projectsNote ? (
              <p className={styles.projectsNote}>{experience.projectsNote}</p>
            ) : null}
          </div>
          <ul className={styles.projectGrid}>
            {experience.projects.map((project) => (
              <li key={project.id} className={styles.projectItem}>
                <ProjectCard project={project} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </PageSection>
  )
}

function TimelineItem({ entry }: { entry: TimelineEntry }) {
  return (
    <li className={`${styles.item} ${entry.isCurrent ? styles.current : ''}`}>
      <div className={styles.meta}>
        <p className={styles.date}>{entry.dateRange}</p>
        {entry.meta ? <p className={styles.metaLine}>{entry.meta}</p> : null}
      </div>
      <div className={styles.rail} aria-hidden="true">
        <span className={styles.railDot} />
        <span className={styles.railLine} />
      </div>
      <div className={styles.itemContent}>
        <p className={styles.dateMobile}>{entry.dateRange}</p>
        <h3 className={styles.role}>{entry.role}</h3>
        {entry.companyLine ? <p className={styles.company}>{entry.companyLine}</p> : null}
        {entry.meta ? <p className={styles.metaMobile}>{entry.meta}</p> : null}
        {entry.highlights.length > 0 ? (
          <ul className={styles.highlights}>
            {entry.highlights.map((highlight, index) => (
              <li key={index}>{highlight}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  )
}

function ProjectCard({ project }: { project: ProjectCardData }) {
  const content = (
    <>
      <div className={styles.cardTop}>
        {project.logo ? (
          // Logos are small pre-sized PNGs (64px tall); a plain img keeps their natural width.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={project.logo.url}
            alt={project.logo.alt}
            width={project.logo.width ?? undefined}
            height={project.logo.height ?? undefined}
            className={styles.logo}
            loading="lazy"
            decoding="async"
          />
        ) : null}
        {project.kicker ? <p className={styles.kicker}>{project.kicker}</p> : null}
      </div>
      <h4 className={styles.cardTitle}>{project.title}</h4>
      <p className={styles.cardDescription}>{project.description}</p>
      {project.stack.length > 0 ? (
        <>
          <hr className={styles.cardDivider} />
          <TagList tags={project.stack} label={`${project.title} tech stack`} />
        </>
      ) : null}
    </>
  )

  if (project.url) {
    return (
      <a
        href={project.url}
        className={`${styles.card} ${styles.cardLink}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        {content}
      </a>
    )
  }

  return <article className={styles.card}>{content}</article>
}
