import type { CSSProperties } from 'react'

import { LiveClock } from '@/components/ui/live-clock'
import { SunMark } from '@/components/ui/sun-mark'
import type { TimeZoneStop } from '@/lib/content-types'

// The drawn line's paths: one wide (tablet and up), one tall (phones). The stops sit on the pins.
const WIDE_PATH =
  'M-20 160 C 80 158, 160 150, 250 150 C 330 150, 390 170, 404 208 C 418 248, 388 274, 362 258 ' +
  'C 334 240, 352 200, 420 186 C 520 166, 640 154, 740 150 C 830 146, 902 172, 916 226 ' +
  'C 930 284, 870 302, 846 272 C 820 238, 872 190, 960 176 C 1060 160, 1150 152, 1250 150'
const TALL_PATH =
  'M44 -10 C 44 30, 44 60, 44 90 C 44 150, 46 180, 60 205 C 80 240, 120 230, 112 200 ' +
  'C 104 170, 62 190, 56 240 C 52 280, 44 310, 44 350 C 44 410, 46 440, 60 465 ' +
  'C 80 500, 120 490, 112 460 C 104 430, 62 450, 56 500 C 52 540, 44 570, 44 610'

/** Where each stop's pin sits, as a share of the wide and the tall drawing. */
const STOP_POSITIONS = [
  { x: '17.4%', y: '46.9%', tallY: '13.6%' },
  { x: '51.4%', y: '46.9%', tallY: '53%' },
  { x: '86.8%', y: '46.9%', tallY: '92.4%' },
]

/**
 * The About me time-zone line: a hand-drawn line from the two client time zones to home, with a
 * live clock at each stop. The line draws itself as it scrolls into view (CSS only); the stops are
 * plain text in a list, so they read in order without the drawing.
 */
export function TimeZoneLine({ stops }: { stops: TimeZoneStop[] }) {
  if (stops.length !== STOP_POSITIONS.length) return null

  return (
    <div className="time-zone-line">
      <svg
        className="time-zone-line-drawing time-zone-line-drawing--wide"
        viewBox="0 0 1440 320"
        aria-hidden="true"
        focusable="false"
      >
        <path className="time-zone-line-path" pathLength={1} d={WIDE_PATH} />
        <circle className="time-zone-line-pin" cx="250" cy="150" r="7" />
        <circle className="time-zone-line-pin" cx="740" cy="150" r="7" />
        <SunMark className="time-zone-line-home" cx={1250} cy={150} size={34} />
      </svg>
      <svg
        className="time-zone-line-drawing time-zone-line-drawing--tall"
        viewBox="0 0 390 660"
        aria-hidden="true"
        focusable="false"
      >
        <path className="time-zone-line-path" pathLength={1} d={TALL_PATH} />
        <circle className="time-zone-line-pin" cx="44" cy="90" r="6" />
        <circle className="time-zone-line-pin" cx="44" cy="350" r="6" />
        <SunMark className="time-zone-line-home" cx={44} cy={610} size={30} />
      </svg>

      <ul className="time-zone-line-stops list-unstyled" aria-label="Time zones">
        {stops.map((stop, index) => {
          const position = STOP_POSITIONS[index]
          return (
            <li
              key={index}
              className={
                stop.isHome ? 'time-zone-line-stop time-zone-line-stop--home' : 'time-zone-line-stop'
              }
              style={
                { '--x': position.x, '--y': position.y, '--tall-y': position.tallY } as CSSProperties
              }
            >
              <span className="time-zone-line-name">{stop.label}</span>
              {stop.timeZone ? (
                <LiveClock timeZone={stop.timeZone} className="time-zone-line-time" />
              ) : null}
              {stop.zoneName ? <span className="time-zone-line-zone">{stop.zoneName}</span> : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
