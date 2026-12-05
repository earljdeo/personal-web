import { describe, expect, it } from 'vitest'

import { splitFigures } from '@/lib/figures'
import { CHAPTER_INDEX, buildSeedContent } from '@/seed/content'

/** The figures found in a text, in order. */
const figures = (text: string) =>
  splitFigures(text)
    .filter((run) => run.isFigure)
    .map((run) => run.text)

describe('figure emphasis rule', () => {
  it.each([
    ['9+ years for US & European clients', ['9+ years']],
    ['4+ years as a core frontend engineer', ['4+ years']],
    ['1 year in Oslo', ['1 year']],
    ['templates serving 20,000+ monthly sessions', ['20,000+']],
    ['reducing new-site build time by 90%.', ['90%']],
    ['rolled out across 10 insurance properties', ['10']],
    ['Delivered 8 client web products', ['8']],
    ['Primary frontend reviewer (20+ PRs per week)', ['20+']],
    ['a 2.5 second load', ['2.5']],
  ])('finds the figures in %j', (text, expected) => {
    expect(figures(text)).toEqual(expected)
  })

  it.each([
    'Central Luzon, Philippines (UTC+8)',
    'UTC-5',
    'Rockwell Land (Nara Residences, 8Benitez)',
    'insurance, healthcare, B2B and energy',
    'React & Next.js',
    'Silver Medalist, C++ Programming',
    'JavaScript (ES6+), HTML5 and CSS3',
    'name2024@example.com',
    'Fabric.js canvas, PDF/PNG export',
  ])('finds no figure in %j', (text) => {
    expect(figures(text)).toEqual([])
  })

  it('emphasizes every occurrence, not just the first', () => {
    expect(
      figures(
        'Owned frontend delivery for 10+ enterprise platforms. A library used across 10+ applications, reducing build time by 90%.',
      ),
    ).toEqual(['10+', '10+', '90%'])
  })

  it('keeps every character, in order, so the sentence reads the same', () => {
    const text = '20+ production apps · 10+ enterprise platforms · 90% faster new-site builds'
    const runs = splitFigures(text)
    expect(runs.map((run) => run.text).join('')).toBe(text)
    expect(runs).toEqual([
      { text: '20+', isFigure: true },
      { text: ' production apps · ', isFigure: false },
      { text: '10+', isFigure: true },
      { text: ' enterprise platforms · ', isFigure: false },
      { text: '90%', isFigure: true },
      { text: ' faster new-site builds', isFigure: false },
    ])
  })

  it('handles empty and plain text', () => {
    expect(splitFigures('')).toEqual([])
    expect(splitFigures('Available for US business hours')).toEqual([
      { text: 'Available for US business hours', isFigure: false },
    ])
  })

  it('finds the approved figures in the live copy', () => {
    const seed = buildSeedContent(() => null)
    expect(figures(CHAPTER_INDEX.aboutProof)).toEqual(['9+ years'])
    expect(figures(CHAPTER_INDEX.resumeProof)).toEqual(['6'])
    expect(figures(CHAPTER_INDEX.experiencesProof)).toEqual(['20+', '10+', '90%'])
    expect(figures(seed.about.summaryLead)).toEqual(['9+ years'])
    expect(figures(seed.about.summaryBody ?? '')).toEqual(['4+ years', '20+'])
    expect(figures(seed.experienceSection.lede ?? '')).toEqual(['9+ years'])

    const highlights = seed.experiences.flatMap((entry) =>
      (entry.highlights ?? []).flatMap((item) => figures(item.text)),
    )
    expect(highlights).toEqual(['10', '10+', '10+', '90%', '20,000+', '20+', '8'])
  })
})
