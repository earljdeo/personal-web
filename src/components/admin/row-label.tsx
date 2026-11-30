'use client'

import { useRowLabel } from '@payloadcms/ui'

import { getRowLabelText } from '@/lib/row-label-text'

/** Array row label for the admin panel: shows the row's content instead of "Row 01". */
export function RowLabel() {
  const { data, rowNumber } = useRowLabel<Record<string, unknown>>()
  const fallback = `Item ${String((rowNumber ?? 0) + 1).padStart(2, '0')}`

  return <span>{getRowLabelText(data) || fallback}</span>
}
