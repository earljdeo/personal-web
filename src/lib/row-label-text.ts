const TEXT_KEYS = ['value', 'title', 'label', 'text', 'type'] as const
const MAX_LENGTH = 70

/** Readable admin row title from a row's own fields, e.g. "9+ · Years building web platforms". */
export function getRowLabelText(data: Record<string, unknown> | undefined): string {
  if (!data) return ''

  const text = TEXT_KEYS.map((key) => data[key])
    .filter((value): value is string => typeof value === 'string' && value.trim() !== '')
    .slice(0, 2)
    .join(' · ')

  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH - 1)}…` : text
}
