'use client'

type Props = {
  formData?: { label?: string; variant?: string }
}

/**
 * Label of a chip inside the bio editor. Shows the chip's words (e.g. "senior frontend")
 * so the bio reads naturally while editing, instead of "Chip".
 */
export function ChipEditorLabel({ formData }: Props) {
  const words = formData?.label?.trim() || 'New chip'
  const isAccent = formData?.variant === 'accent'

  return (
    <span
      style={{
        fontWeight: 600,
        color: isAccent ? 'var(--theme-warning-500, #e8622e)' : undefined,
      }}
      title="Chip: click the pencil to change the words, icon or style"
    >
      {words}
    </span>
  )
}
