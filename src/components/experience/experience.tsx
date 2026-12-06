import { FigureText } from '@/components/ui/figure-text'
import { PageSection } from '@/components/ui/page-section'
import { TagList } from '@/components/ui/tag-list'
import type { ProjectCardData, SiteContent, TimelineEntry } from '@/lib/content-types'

type Props = { experience: SiteContent['experience'] }

/** Experiences: the timeline and the selected projects. Figures in the intro and highlights are emphasized. */
export function Experience({ experience }: Props) {
  return (
    <PageSection id="experiences" heading={experience.heading} emphasizeFigures>
      {experience.entries.length > 0 ? (
        <ol className="experience-timeline list-unstyled">
          {experience.entries.map((entry) => (
            <TimelineItem key={entry.id} entry={entry} />
          ))}
        </ol>
      ) : null}

      {experience.projects.length > 0 ? (
        <div className="experience-projects">
          <div className="experience-projects-header">
            <h3 className="experience-projects-title">{experience.projectsTitle}</h3>
            {experience.projectsNote ? (
              <p className="experience-projects-note">{experience.projectsNote}</p>
            ) : null}
          </div>
          <ul className="experience-project-grid list-unstyled">
            {experience.projects.map((project) => (
              <li key={project.id} className="experience-project-item">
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
    <li className={entry.isCurrent ? 'experience-item is-current' : 'experience-item'}>
      <div className="experience-meta">
        <p className="experience-date">{entry.dateRange}</p>
        {entry.meta ? <p className="experience-meta-line">{entry.meta}</p> : null}
      </div>
      <div className="experience-rail" aria-hidden="true">
        <span className="experience-rail-dot" />
        <span className="experience-rail-line" />
      </div>
      <div className="experience-item-content">
        <p className="experience-date d-md-none">{entry.dateRange}</p>
        <h3 className="experience-role">{entry.role}</h3>
        {entry.companyLine ? <p className="experience-company">{entry.companyLine}</p> : null}
        {entry.meta ? <p className="experience-meta-mobile d-md-none">{entry.meta}</p> : null}
        {entry.highlights.length > 0 ? (
          <ul className="experience-highlights">
            {entry.highlights.map((highlight, index) => (
              <li key={index}>
                <FigureText text={highlight} />
              </li>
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
      {project.logo ? (
        <div className="experience-card-top">
          {/* Logos are small pre-sized PNGs (64px tall) or SVGs; a plain img keeps their natural */}
          {/* width. An SVG inside an img can never run scripts: never inline a logo's markup. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={project.logo.url}
            alt={project.logo.alt}
            width={project.logo.width ?? undefined}
            height={project.logo.height ?? undefined}
            className="experience-card-logo"
            loading="lazy"
            decoding="async"
          />
        </div>
      ) : null}
      {/* The meta line sits under the title; nothing sits above a heading. */}
      <div className="experience-card-heading">
        <h4 className="experience-card-title">{project.title}</h4>
        {project.kicker ? <p className="experience-card-meta">{project.kicker}</p> : null}
      </div>
      <p className="experience-card-description">{project.description}</p>
      {project.stack.length > 0 ? (
        <>
          <hr className="experience-card-divider" />
          <TagList tags={project.stack} label={`${project.title} tech stack`} />
        </>
      ) : null}
    </>
  )

  if (project.url) {
    return (
      <a
        href={project.url}
        className="experience-card experience-card--link"
        target="_blank"
        rel="noopener noreferrer"
      >
        {content}
      </a>
    )
  }

  return <article className="experience-card">{content}</article>
}
