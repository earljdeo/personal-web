import { ButtonLink } from '@/components/ui/button'
import { PageSection } from '@/components/ui/page-section'
import { SectionHeading, SectionLede } from '@/components/ui/section-heading'
import { CONTACT_FORM_ID } from '@/lib/anchors'
import type { ContactMethod, SiteContent } from '@/lib/content-types'
import { splitProfilePath } from '@/lib/format'

import { ContactForm } from './contact-form'

type Props = { contact: SiteContent['contact'] }

/**
 * Contact, on the ink band: "Let's work together" with its drawn arrow, then the email and
 * LinkedIn pills, the location and availability, and the form (the target of "Send a message").
 * The rows come from Contact section → Contact details, in the order set there.
 */
export function Contact({ contact }: Props) {
  const links = contact.methods.filter((method) => method.href)
  const facts = contact.methods.filter((method) => !method.href)

  return (
    <PageSection id="contact" band="dark" labelledBy="contact-title" className="contact">
      <div className="page-section-wrap">
        <div className="contact-head">
          <SectionHeading id="contact-title" text={contact.heading.title} className="contact-title" />
          <svg className="contact-arrow" viewBox="0 0 300 260" aria-hidden="true" focusable="false">
            <path
              className="contact-arrow-line"
              pathLength={1}
              d="M12 30 C 90 10, 180 20, 210 70 C 236 114, 196 150, 168 128 C 138 104, 176 66, 226 92 C 270 116, 262 180, 248 236"
            />
            <path
              className="contact-arrow-line contact-arrow-head"
              pathLength={1}
              d="M228 214 L 248 240 L 266 212"
            />
          </svg>
        </div>

        <div className="contact-grid">
          <div className="contact-info">
            <SectionLede heading={contact.heading} className="contact-lede" />
            {links.length > 0 ? (
              <ul className="contact-links list-unstyled">
                {links.map((method) => (
                  <li key={method.kind}>
                    <ContactLink method={method} />
                  </li>
                ))}
              </ul>
            ) : null}
            {facts.length > 0 ? (
              <dl className="contact-facts">
                {facts.map((method) => (
                  <div key={method.kind} className="contact-fact">
                    <dt className="contact-fact-key">{method.label}</dt>
                    <dd className="contact-fact-value">{method.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>

          <div id={CONTACT_FORM_ID} className="contact-form-column">
            <ContactForm copy={contact.form} />
          </div>
        </div>
      </div>
    </PageSection>
  )
}

/** The email in a large pill; LinkedIn as "linkedin.com/in/" plus a handle that never breaks. */
function ContactLink({ method }: { method: ContactMethod }) {
  if (method.kind === 'email') {
    return (
      <ButtonLink href={method.href!} size="xl" className="contact-email">
        <span className="visually-hidden">{method.label}: </span>
        {method.value}
      </ButtonLink>
    )
  }

  const { prefix, handle } =
    method.kind === 'linkedin' ? splitProfilePath(method.value) : { prefix: '', handle: method.value }

  return (
    <ButtonLink
      href={method.href!}
      size="lg"
      icon="arrow-up-right"
      className="contact-link"
      {...(method.isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      <span className="visually-hidden">{method.label}: </span>
      <span>
        {prefix}
        {prefix ? <wbr /> : null}
        <span className="contact-link-handle">{handle}</span>
      </span>
      {method.isExternal ? <span className="visually-hidden"> (opens in a new tab)</span> : null}
    </ButtonLink>
  )
}
