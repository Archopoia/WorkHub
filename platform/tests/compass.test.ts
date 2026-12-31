import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { domain, DOMAINS, FACETS } from '@/science/taxonomy'
import { Compass } from '@/ui/kit/compass/Compass'
import { radiusOf, RIM, sliceOf } from '@/ui/kit/compass/geometry'
import { bandInWords, type SkillSeen } from '@/ui/kit/compass/known'
import { SkillTree } from '@/ui/kit/compass/SkillTree'

const BAND = { mean: 0.4, low: -0.2, high: 1 }
const drawn = (skills: readonly SkillSeen[]): string => renderToStaticMarkup(createElement(Compass, { skills }))
const count = (page: string, piece: string): number => page.split(piece).length - 1

describe('the compass of skills', () => {
  it('gives every skill its own slice, side by side, in its own direction', () => {
    const slices = FACETS.map((f) => ({ f, ...sliceOf(f) })).sort((a, b) => a.from - b.from)
    for (const [i, slice] of slices.entries()) {
      const next = slices[i + 1]
      if (next) expect(next.from).toBeCloseTo(slice.to, 6)
      const middle = (slice.from + slice.to) / 2
      expect(Math.abs(middle - domain(slice.f.domain).angle)).toBeLessThan(22.5)
    }
    expect(slices.reduce((sum, s) => sum + s.to - s.from, 0)).toBeCloseTo(360, 6)
    expect(slices).toHaveLength(25)
  })

  it('draws a place nobody has visited as hatching, never as a zero', () => {
    const page = drawn([])
    expect(count(page, 'class="k-compass-skill"')).toBe(25)
    expect(count(page, 'fill="url(#')).toBe(25 + 1)
    // One band and one dot stand in the legend, none on the wheel.
    expect(count(page, 'k-compass-band')).toBe(1)
    expect(count(page, 'k-compass-dot')).toBe(1)
    expect(count(page, '>Not visited<')).toBe(25)
  })

  it('draws a band only when there is one, and its middle only when it is worth showing', () => {
    const early = drawn([{ facet: 'precision', state: 'too-early', places: 1, band: null }])
    expect(count(early, 'k-compass-band')).toBe(1)
    expect(count(early, 'k-compass-dot')).toBe(2)
    const range = drawn([{ facet: 'precision', state: 'range', places: 3, band: BAND }])
    expect(count(range, 'k-compass-band')).toBe(2)
    expect(count(range, 'k-compass-mean')).toBe(0)
    expect(count(range, 'k-compass-dot')).toBe(4)
    const point = drawn([{ facet: 'precision', state: 'point', places: 9, band: BAND }])
    // Once on the wheel and once in the legend, which then explains it.
    expect(count(point, 'k-compass-mean')).toBe(2)
    expect(count(point, 'k-compass-dot')).toBe(10)
  })

  it('keeps every band between the middle and the rim', () => {
    expect(radiusOf(-9)).toBeGreaterThan(0)
    expect(radiusOf(9)).toBe(RIM)
    expect(radiusOf(0)).toBeCloseTo((radiusOf(-9) + RIM) / 2, 6)
  })

  it('says in words what a band shows', () => {
    expect(bandInWords({ low: -0.3, high: 0.4 }).en).toBe('Came off about as often as we expect of a newcomer')
    expect(bandInWords({ low: 0.6, high: 1.4 }).en).toBe('Came off more often than we expect of a newcomer')
    expect(bandInWords({ low: -1.4, high: -0.6 }).en).toBe('Came off less often than we expect of a newcomer')
    expect(bandInWords({ low: -1, high: 1 }).en).toMatch(/^Still wide open/)
  })

  it('names every direction in the rivers too, visited or not', () => {
    const page = renderToStaticMarkup(createElement(SkillTree, { skills: [] }))
    for (const d of DOMAINS) expect(page).toContain(d.name.en)
    expect(count(page, 'Not visited')).toBe(25)
  })
})
