const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315]

type Props = {
  /** Centre and size in the parent SVG's units. */
  cx: number
  cy: number
  size: number
  className?: string
}

/**
 * The site's sun mark: the 8-ray sun of the Philippine flag, drawn plainly. Placed inside another
 * SVG (the home stop of the About me time-zone line). Decorative.
 */
export function SunMark({ cx, cy, size, className }: Props) {
  return (
    <svg
      x={cx - size / 2}
      y={cy - size / 2}
      width={size}
      height={size}
      viewBox="-12 -12 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <circle r="4.4" />
      {RAY_ANGLES.map((angle) => (
        <path key={angle} d="M0-11.6 1.5-6.4h-3z" transform={`rotate(${angle})`} />
      ))}
    </svg>
  )
}
