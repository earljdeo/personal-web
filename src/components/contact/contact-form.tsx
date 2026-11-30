'use client'

import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'

import { submitContactMessage } from '@/app/(frontend)/actions'
import { Icon } from '@/components/icons/icon'
import { Button } from '@/components/ui/button'
import { HONEYPOT_FIELD, INITIAL_CONTACT_STATE } from '@/lib/contact-form-state'
import type { ContactFormCopy } from '@/lib/content-types'
import {
  describeErrorCount,
  validateContactField,
  validateContactInput,
  type ContactField,
  type ContactFieldErrors,
  type ContactInput,
} from '@/lib/contact-validation'

import styles from './contact.module.scss'

type Props = { copy: ContactFormCopy }

/** Contact form card (design handoff §4.6): validation, error summary, sending and sent states. */
export function ContactForm({ copy }: Props) {
  // Changing the key remounts the form, which resets it for "Send another message".
  const [formKey, setFormKey] = useState(0)
  return <ContactFormInner key={formKey} copy={copy} onReset={() => setFormKey((key) => key + 1)} />
}

const EMPTY: ContactInput = { name: '', email: '', message: '' }

function ContactFormInner({ copy, onReset }: Props & { onReset: () => void }) {
  const [state, formAction, isPending] = useActionState(submitContactMessage, INITIAL_CONTACT_STATE)
  const [values, setValues] = useState<ContactInput>(EMPTY)
  const [errors, setErrors] = useState<ContactFieldErrors>({})
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false)
  const [focusRequest, setFocusRequest] = useState(0)
  const summaryRef = useRef<HTMLDivElement>(null)
  const successRef = useRef<HTMLDivElement>(null)
  const idPrefix = useId()

  // The server re-validates. If it rejects a field, show its errors like the browser's
  // (state adjusted during render when a new server result arrives, not in an effect).
  const [handledState, setHandledState] = useState(state)
  if (state !== handledState) {
    setHandledState(state)
    if (state.status === 'invalid') setErrors(state.errors)
  }

  // After a server reply, move focus to the result: the success box or the error summary.
  useEffect(() => {
    if (state.status === 'success') successRef.current?.focus()
    else if (state.status !== 'idle') summaryRef.current?.focus()
  }, [state])

  // After a failed browser-side check, move focus to the error summary (handoff §8).
  useEffect(() => {
    if (focusRequest > 0) summaryRef.current?.focus()
  }, [focusRequest])

  const errorCount = Object.keys(errors).length
  const notice = 'message' in state ? state.message : null

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    setHasTriedSubmit(true)
    const result = validateContactInput(values)
    if (!result.ok) {
      event.preventDefault()
      setErrors(result.errors)
      setFocusRequest((count) => count + 1)
      return
    }
    setErrors({})
  }

  const updateFieldError = (field: ContactField, value: string) => {
    const error = validateContactField(field, value)
    setErrors((current) => {
      const next = { ...current }
      if (error) next[field] = error
      else delete next[field]
      return next
    })
  }

  const fieldProps = (field: ContactField) => {
    const errorId = `${idPrefix}-${field}-error`
    const hasError = Boolean(errors[field])
    return {
      id: `${idPrefix}-${field}`,
      name: field,
      value: values[field],
      'aria-invalid': hasError || undefined,
      'aria-describedby': hasError ? errorId : undefined,
      className: `${styles.input} ${hasError ? styles.inputError : ''}`,
      onChange: (event: { target: { value: string } }) => {
        const value = event.target.value
        setValues((current) => ({ ...current, [field]: value }))
        // Clear an error as soon as the field becomes valid.
        if (errors[field] && !validateContactField(field, value)) updateFieldError(field, value)
      },
      onBlur: () => {
        if (hasTriedSubmit) updateFieldError(field, values[field])
      },
    }
  }

  if (state.status === 'success') {
    return (
      <div className={styles.formCard}>
        <div ref={successRef} className={styles.success} role="status" tabIndex={-1}>
          <Icon name="check" size={20} className={styles.successIcon} />
          <div>
            <p className={styles.successTitle}>{copy.successTitle}</p>
            {copy.successBody ? <p className={styles.successBody}>{copy.successBody}</p> : null}
          </div>
        </div>
        <Button variant="secondary" isFullWidth onClick={onReset}>
          {copy.sendAnotherLabel}
        </Button>
      </div>
    )
  }

  return (
    <form className={styles.formCard} action={formAction} onSubmit={onSubmit} noValidate>
      <div className={styles.formHeader}>
        <h3 className={styles.formTitle}>{copy.title}</h3>
        {copy.hint ? <p className={styles.formHint}>{copy.hint}</p> : null}
      </div>

      {errorCount > 0 || notice ? (
        <div ref={summaryRef} className={styles.summary} role="alert" tabIndex={-1}>
          <Icon name="alert-circle" size={20} className={styles.summaryIcon} />
          <p>{errorCount > 0 ? describeErrorCount(errorCount) : notice}</p>
        </div>
      ) : null}

      <div className={styles.fieldRow}>
        <Field
          label={copy.nameLabel}
          htmlFor={`${idPrefix}-name`}
          error={errors.name}
          errorId={`${idPrefix}-name-error`}
        >
          <input
            {...fieldProps('name')}
            type="text"
            autoComplete="name"
            placeholder={copy.namePlaceholder}
            maxLength={100}
          />
        </Field>
        <Field
          label={copy.emailLabel}
          htmlFor={`${idPrefix}-email`}
          error={errors.email}
          errorId={`${idPrefix}-email-error`}
        >
          <input
            {...fieldProps('email')}
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={copy.emailPlaceholder}
            maxLength={254}
          />
        </Field>
      </div>

      <Field
        label={copy.messageLabel}
        htmlFor={`${idPrefix}-message`}
        error={errors.message}
        errorId={`${idPrefix}-message-error`}
      >
        <textarea
          {...fieldProps('message')}
          rows={5}
          placeholder={copy.messagePlaceholder}
          maxLength={5000}
        />
      </Field>

      {/* Honeypot: hidden from people and assistive tech; bots that fill it are ignored. */}
      <div className={styles.honeypot} aria-hidden="true">
        <label htmlFor={`${idPrefix}-${HONEYPOT_FIELD}`}>Leave this field empty</label>
        <input
          id={`${idPrefix}-${HONEYPOT_FIELD}`}
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className={styles.formFooter}>
        {copy.privacyNote ? <p className={styles.privacy}>{copy.privacyNote}</p> : null}
        <Button
          type="submit"
          icon="send"
          disabled={isPending}
          isFullWidthOnMobile
          className={styles.submit}
        >
          {isPending ? 'Sending…' : copy.submitLabel}
        </Button>
      </div>
    </form>
  )
}

type FieldProps = {
  label: string
  htmlFor: string
  error?: string
  errorId: string
  children: ReactNode
}

function Field({ label, htmlFor, error, errorId, children }: FieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={htmlFor} className={styles.label}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={errorId} className={styles.fieldError}>
          <Icon name="alert-circle" size={16} />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  )
}
