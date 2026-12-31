import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { wilson } from '@/science/interval'
import { CountedLine, reachOf } from '@/ui/kit/CountedLine'

const seen = (hits: number, of: number): string => renderToStaticMarkup(createElement(CountedLine, { line: { text: { en: 'Looked first.', fr: 'A d’abord regardé.' }, count: { hits, of, ...wilson(hits, of) } } }))

describe('a counted line', () => {
  it('says how far luck reaches as counts, not as shares', () => {
    expect(reachOf({ hits: 14, of: 18, ...wilson(14, 18) })).toEqual({ from: 10, to: 16 })
    expect(seen(14, 18)).toContain('anything from 10 to 16 of 18')
    expect(seen(2, 5)).toContain('anything from 1 to 4 of 5')
  })

  it('leaves something open even when everything came off, or nothing', () => {
    expect(seen(4, 4)).toContain('anything from 2 to 4 of 4')
    expect(seen(0, 4)).toContain('anything from 0 to 2 of 4')
  })

  it('draws one cell for each chance as long as they can be told apart', () => {
    const cells = (page: string): number => page.split('class="k-counted-cell"').length - 1
    expect(cells(seen(14, 18))).toBe(18)
    expect(cells(seen(40, 90))).toBe(1)
  })

  it('shows a sentence without a count as a sentence', () => {
    const page = renderToStaticMarkup(createElement(CountedLine, { line: { text: { en: 'Went back once.', fr: 'Est revenu une fois.' }, count: null } }))
    expect(page).not.toContain('svg')
  })
})
