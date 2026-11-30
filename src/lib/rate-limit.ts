/**
 * Small in-memory sliding-window rate limiter.
 *
 * It works per server process. On hosting with several instances or serverless functions
 * each instance keeps its own counts, so use a shared store (for example Redis) there.
 */
export type RateLimiter = {
  /** Records an attempt for `key` and returns false when the limit is already reached. */
  check: (key: string) => boolean
}

type Options = {
  limit: number
  windowMs: number
  /** Upper bound on tracked keys, so the map can't grow without limit. */
  maxKeys?: number
  now?: () => number
}

export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = 5000,
  now = Date.now,
}: Options): RateLimiter {
  const attempts = new Map<string, number[]>()

  function prune(currentTime: number) {
    for (const [key, times] of attempts) {
      const recent = times.filter((time) => currentTime - time < windowMs)
      if (recent.length === 0) attempts.delete(key)
      else attempts.set(key, recent)
    }
    // Still too many keys: drop the oldest entries (Map keeps insertion order).
    while (attempts.size > maxKeys) {
      const oldestKey = attempts.keys().next().value
      if (oldestKey === undefined) break
      attempts.delete(oldestKey)
    }
  }

  return {
    check(key) {
      const currentTime = now()
      if (attempts.size >= maxKeys) prune(currentTime)

      const recent = (attempts.get(key) ?? []).filter((time) => currentTime - time < windowMs)
      if (recent.length >= limit) {
        attempts.set(key, recent)
        return false
      }

      recent.push(currentTime)
      attempts.delete(key)
      attempts.set(key, recent)
      return true
    },
  }
}

/** Best-effort client IP from proxy headers. Only trustworthy behind a proxy that sets them. */
export function getClientIp(headers: Pick<Headers, 'get'>): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || headers.get('x-real-ip')?.trim() || 'unknown'
}
