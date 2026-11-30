import { Icon, type IconName } from '@/components/icons/icon'
import { PageSection } from '@/components/ui/page-section'
import type { ContactMethod, ContactMethodKind, SiteContent } from '@/lib/content-types'

import styles from './contact.module.scss'
import { ContactForm } from './contact-form'

type Props = { contact: SiteContent['contact'] }

const METHOD_ICONS: Record<ContactMethodKind, IconName> = {
  email: 'mail',
  linkedin: 'link',
  location: 'map-pin',
  availability: 'clock',
}

/** Contact section (design handoff §4.6): contact rows (§3.10) and the form. */
export function Contact({ contact }: Props) {
  return (
    <PageSection id="contact" heading={contact.heading}>
      <div className={styles.body}>
        {contact.methods.length > 0 ? (
          <ul className={styles.methods}>
            {contact.methods.map((method) => (
              <li key={method.kind}>
                <ContactRow method={method} />
              </li>
            ))}
          </ul>
        ) : null}
        <div className={styles.formColumn}>
          <ContactForm copy={contact.form} />
        </div>
      </div>
    </PageSection>
  )
}

function ContactRow({ method }: { method: ContactMethod }) {
  const content = (
    <>
      <span className={styles.methodIcon}>
        <Icon name={METHOD_ICONS[method.kind]} size={22} />
      </span>
      <span className={styles.methodText}>
        <span className={styles.methodLabel}>{method.label}</span>
        <span className={styles.methodValue}>{method.value}</span>
      </span>
    </>
  )

  if (!method.href) return <div className={styles.method}>{content}</div>

  return (
    <a
      href={method.href}
      className={`${styles.method} ${styles.methodLink}`}
      {...(method.isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {content}
      <Icon name="arrow-up-right" size={20} className={styles.methodArrow} />
    </a>
  )
}
