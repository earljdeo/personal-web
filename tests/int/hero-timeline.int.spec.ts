import { describe, expect, it } from 'vitest'

import { getHeroTimeline } from '@/lib/hero-timeline'

describe('hero intro timeline', () => {
  it('matches the design spec for "Hello, I’m" and "Deo Co"', () => {
    const t = getHeroTimeline('Hello, I’m', 'Deo Co')

    expect(t.greetingChars).toEqual([300, 340, 380, 420, 460, 500, 540, 580, 620, 660])
    expect(t.nameChars).toEqual([900, 980, 1060, 1140, 1220, 1300])
    expect(t.dot).toBe(1380)
    expect(t.shift).toBe(0)
    expect(t.title).toBe(1600)
    expect([t.bio(0), t.bio(1)]).toEqual([1680, 1760])
    expect([0, 1, 2, 3].map(t.chapterRow)).toEqual([1840, 1920, 2000, 2080])
    expect(t.nowCard).toBe(2160)
  })

  it('shifts later steps when the owner uses a longer name', () => {
    const t = getHeroTimeline('Hello, I’m', 'Deo Co Jr')
    expect(t.dot).toBe(1620)
    expect(t.shift).toBe(240)
    expect(t.title).toBe(1840)
    expect([0, 1, 2, 3].map(t.chapterRow)).toEqual([2080, 2160, 2240, 2320])
    expect(t.nowCard).toBe(2400)
  })

  it('starts the name after a longer greeting', () => {
    const t = getHeroTimeline('Hi there, my name is', 'Deo')
    expect(t.nameChars[0]).toBe(300 + 40 * 19 + 240)
  })
})
