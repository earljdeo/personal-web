import { LinkedinIcon } from '@/components/icons/icon'
import { PageSection } from '@/components/ui/page-section'
import { SectionHeading } from '@/components/ui/section-heading'
import type { SiteContent } from '@/lib/content-types'

type Props = { testimonials: SiteContent['testimonials'] }

/**
 * Testimonials, on the paper band: the recommendations word for word in ruled columns, with a
 * pill to the LinkedIn profile. Hidden while none is published.
 */
export function Testimonials({ testimonials }: Props) {
  if (testimonials.items.length === 0) return null

  return (
    <PageSection
      id="testimonials"
      band="light"
      labelledBy="testimonials-title"
      className="testimonials"
    >
      <div className="page-section-wrap">
        <div className="testimonials-head">
          <SectionHeading
            id="testimonials-title"
            text={testimonials.title}
            className="testimonials-title"
          />
          {testimonials.link ? (
            <a
              href={testimonials.link.url}
              className="btn btn-pill btn-lg"
              target="_blank"
              rel="noopener noreferrer"
            >
              <LinkedinIcon />
              {testimonials.link.label}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : null}
        </div>

        <div className="testimonials-list">
          {testimonials.items.map((item) => (
            <figure key={item.id} className="testimonials-item">
              <blockquote className="testimonials-quote" cite={item.url ?? undefined}>
                <p>{item.quote}</p>
              </blockquote>
              <figcaption className="testimonials-source">
                {item.url ? (
                  <a
                    href={item.url}
                    className="testimonials-name testimonials-name--link"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.name}
                    <span className="visually-hidden"> (recommendation, opens in a new tab)</span>
                  </a>
                ) : (
                  <span className="testimonials-name">{item.name}</span>
                )}
                {item.role || item.company ? (
                  <>
                    {' · '}
                    {[item.role, item.company].filter(Boolean).join(', ')}
                  </>
                ) : null}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </PageSection>
  )
}
