/** A piece of running text: plain words, or a figure to emphasize ("9+ years", "20,000+", "90%"). */
export type FigureRun = { text: string; isFigure: boolean }

/**
 * A figure is a number, with optional thousands separators or decimals, an optional trailing
 * "+" or "%", and an optional " year" / " years" unit. It must stand on its own: a number that
 * touches a letter, a digit or a code character ("UTC+8", "8Benitez", "B2B", "ES6+", "UTC-5",
 * "name2@site") is not a figure.
 */
const FIGURE =
  /(?<![\p{L}\p{N}_+\-.,/@#$€£:])(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)[+%]?(?: [Yy]ears?)?(?![\p{L}\p{N}_/@:])/gu

/**
 * Splits text into plain runs and figures, so the figures can be emphasized (design: "Figure"
 * type inside sentences). Every occurrence is a figure, so the rule stays predictable when the
 * text is edited in the CMS. Plain string matching only: the result is rendered as React text,
 * never as HTML.
 */
export function splitFigures(text: string): FigureRun[] {
  const runs: FigureRun[] = []
  let last = 0

  for (const match of text.matchAll(FIGURE)) {
    const start = match.index
    if (start > last) runs.push({ text: text.slice(last, start), isFigure: false })
    runs.push({ text: match[0], isFigure: true })
    last = start + match[0].length
  }

  if (last < text.length) runs.push({ text: text.slice(last), isFigure: false })
  return runs
}
