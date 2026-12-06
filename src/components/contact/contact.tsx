import { Icon, type IconName } from '@/components/icons/icon'
import { PageSection } from '@/components/ui/page-section'
import { CONTACT_FORM_ID } from '@/lib/anchors'
import type { ContactMethod, ContactMethodKind, SiteContent } from '@/lib/content-types'
import { splitProfilePath } from '@/lib/format'

import { ContactForm } from './contact-form'

type Props = { contact: SiteContent['contact'] }

const METHOD_ICONS: Record<ContactMethodKind, IconName> = {
  email: 'mail',
  linkedin: 'link',
  location: 'map-pin',
  availability: 'clock',
}

/** Contact section (design handoff §4.6): contact rows (§3.10) and the form, the target of "Send a message". */
export function Contact({ contact }: Props) {
  return (
    <PageSection id="contact" heading={contact.heading}>
      <div className="contact-body row gy-10 gx-lg-20 align-items-lg-start">
        {contact.methods.length > 0 ? (
          <ul className="contact-methods list-unstyled">
            {contact.methods.map((method) => (
              <li key={method.kind}>
                <ContactRow method={method} />
              </li>
            ))}
          </ul>
        ) : null}
        <div id={CONTACT_FORM_ID} className="contact-form-column col-12 col-lg">
          <ContactForm copy={contact.form} />
        </div>
      </div>
    </PageSection>
  )
}

/** "linkedin.com/in/", then a break opportunity, then the handle, which never breaks. */
function ProfilePath({ value }: { value: string }) {
  const { prefix, handle } = splitProfilePath(value)
  return (
    <>
      {prefix}
      <wbr />
      <span className="contact-method-handle">{handle}</span>
    </>
  )
}

function ContactRow({ method }: { method: ContactMethod }) {
  const content = (
    <>
      <span className="contact-method-icon">
        <Icon name={METHOD_ICONS[method.kind]} size={22} />
      </span>
      <span className="contact-method-text">
        <span className="contact-method-label">{method.label}</span>
        <span className="contact-method-value">
          {method.kind === 'linkedin' ? <ProfilePath value={method.value} /> : method.value}
        </span>
      </span>
    </>
  )

  if (!method.href) return <div className="contact-method">{content}</div>

  return (
    <a
      href={method.href}
      className="contact-method contact-method--link"
      {...(method.isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {content}
      <Icon name="arrow-up-right" size={20} className="contact-method-arrow" />
    </a>
  )
}
