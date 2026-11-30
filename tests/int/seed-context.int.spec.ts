import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import type { SeedMediaKey } from '@/seed/media'
import { saveSeedContent } from '@/seed/save-content'
import { seedContext } from '@/seed/seed-context'
import { uploadSeedMedia } from '@/seed/upload-media'

/** A fake Payload that records the `context` object of every call. */
function recordingPayload() {
  const contexts: unknown[] = []
  let nextId = 1
  const record = vi.fn(async (args: { context?: unknown }) => {
    contexts.push(args.context)
    return { id: nextId++ }
  })
  const payload = { create: record, updateGlobal: record } as unknown as Payload
  return { payload, contexts }
}

describe('seedContext', () => {
  it('returns a new object every time', () => {
    const first = seedContext()
    const second = seedContext()
    expect(first).toEqual({ disableRevalidate: true })
    expect(first).not.toBe(second)
  })
})

describe('seed scripts never share a context object between Payload calls', () => {
  it('uploadSeedMedia gives every file upload its own context', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const { payload, contexts } = recordingPayload()
    const files = new Map<SeedMediaKey, string>([
      ['portrait', '/seed/portrait.jpg'],
      ['avatar', '/seed/avatar.jpg'],
      ['crusoeLogo', '/seed/crusoe.png'],
    ])

    const ids = await uploadSeedMedia(payload, files)

    expect(ids.size).toBe(3)
    expect(contexts).toHaveLength(3)
    expect(new Set(contexts).size).toBe(3)
  })

  it('saveSeedContent gives every global update and create its own context', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const { payload, contexts } = recordingPayload()

    await saveSeedContent(payload, new Map())

    expect(contexts.length).toBeGreaterThan(6)
    expect(contexts.every((context) => typeof context === 'object' && context !== null)).toBe(true)
    expect(new Set(contexts).size).toBe(contexts.length)
  })
})
