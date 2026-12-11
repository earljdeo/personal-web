import { LogoImage } from '@/components/ui/logo-image'
import { PageSection } from '@/components/ui/page-section'
import { SectionHeading } from '@/components/ui/section-heading'
import type { ProjectRowData, SiteContent } from '@/lib/content-types'

type Props = { projects: SiteContent['projects'] }

/** Selected projects, on the paper band: one ruled row per project, with the client's logo. */
export function Projects({ projects }: Props) {
  if (projects.items.length === 0) return null

  return (
    <PageSection id="projects" band="light" labelledBy="projects-title" className="projects">
      <div className="page-section-wrap">
        <div className="projects-head">
          <SectionHeading id="projects-title" text={projects.title} className="projects-title" />
          {projects.note ? <p className="projects-note">{projects.note}</p> : null}
        </div>

        <ul className="projects-list list-unstyled">
          {projects.items.map((project) => (
            <ProjectRow key={project.id} project={project} />
          ))}
        </ul>
      </div>
    </PageSection>
  )
}

function ProjectRow({ project }: { project: ProjectRowData }) {
  return (
    <li className="projects-row">
      <div className="projects-row-head">
        <h3 className="projects-row-name">
          {project.url ? (
            <a href={project.url} className="projects-row-link" target="_blank" rel="noopener noreferrer">
              {project.title}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : (
            project.title
          )}
        </h3>
        {project.kicker ? <p className="projects-row-kicker">{project.kicker}</p> : null}
      </div>
      <div className="projects-row-body">
        {project.description ? <p>{project.description}</p> : null}
        {project.stack.length > 0 ? (
          <p className="projects-row-stack">
            <span className="visually-hidden">Tech stack: </span>
            {project.stack.map((item, index) => (
              <span key={`${item}-${index}`}>
                {index > 0 ? (
                  <span className="projects-row-slash" aria-hidden="true">
                    {' / '}
                  </span>
                ) : null}
                {index > 0 ? <span className="visually-hidden">, </span> : null}
                {item}
              </span>
            ))}
          </p>
        ) : null}
      </div>
      {project.logo ? (
        <div className="projects-row-logo">
          <LogoImage logo={project.logo} className="projects-row-logo-image" />
        </div>
      ) : null}
    </li>
  )
}
