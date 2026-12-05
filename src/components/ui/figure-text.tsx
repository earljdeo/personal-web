import { Fragment } from 'react'

import { splitFigures } from '@/lib/figures'

type Props = {
  text: string
  /**
   * Keeps the surrounding weight, for figures inside a display-type line (the About summary lead),
   * so the display face is never shown in a faked bold.
   */
  keepWeight?: boolean
}

/**
 * Running text with its figures emphasized ("9+ years", "20+", "90%"): the design's Figure style.
 * Rendered as React text only, so CMS text can never inject markup.
 */
export function FigureText({ text, keepWeight = false }: Props) {
  const className = keepWeight
    ? 'figure-text-value figure-text-value--keep-weight'
    : 'figure-text-value'

  return (
    <>
      {splitFigures(text).map((run, index) =>
        run.isFigure ? (
          <span key={index} className={className}>
            {run.text}
          </span>
        ) : (
          <Fragment key={index}>{run.text}</Fragment>
        ),
      )}
    </>
  )
}
