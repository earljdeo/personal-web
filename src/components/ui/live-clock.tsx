'use client'

import { useSyncExternalStore } from 'react'

const UPDATE_EVERY_MS = 30_000
const formats = new Map<string, Intl.DateTimeFormat>()

/**
 * "21:04" in the given zone, 24-hour. The content mapper checked the zone on the server, but a
 * visitor's browser may know fewer zones: then it returns null and the clock stays hidden,
 * instead of throwing and taking the page down.
 */
function formatTime(timeZone: string, date: Date): string | null {
  try {
    let format = formats.get(timeZone)
    if (!format) {
      format = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone })
      formats.set(timeZone, format)
    }
    return format.format(date)
  } catch {
    return null
  }
}

/** Ticks every 30 s, and at once when the visitor comes back to the tab. */
function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, UPDATE_EVERY_MS)
  const onVisible = () => {
    if (document.visibilityState === 'visible') onChange()
  }
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** No time on the server: the page is static, so a time rendered there would be wrong. */
const getServerSnapshot = () => null

type Props = { timeZone: string; className?: string }

/**
 * The local time in a zone. The server and the first client render both show a hidden "00:00"
 * that holds the space, so hydration always matches and nothing shifts; the real time appears
 * right after. Not a live region: screen readers are never interrupted by it.
 */
export function LiveClock({ timeZone, className }: Props) {
  const time = useSyncExternalStore(
    subscribe,
    () => formatTime(timeZone, new Date()),
    getServerSnapshot,
  )

  return (
    <time className={['live-clock', time ? '' : 'is-pending', className].filter(Boolean).join(' ')}>
      {time ?? '00:00'}
    </time>
  )
}
