import { describe, expect, it } from 'vitest'
import { drawDesert } from '@/app/routes/desert'
import { drawLand, type Cut } from '@/ui/kit/landscape/draw'
import type { Hour } from '@/ui/kit/landscape/hours'
import type { Shape } from '@/ui/kit/landscape/ink'

const HOURS: readonly Hour[] = ['dawn', 'noon', 'dusk', 'night']
const CUTS: readonly Cut[] = ['low', 'high']
const text = (shapes: readonly Shape[]): string => JSON.stringify(shapes)

describe('the drawn desert', () => {
  it('is the same for the same seed and another for another', () => {
    expect(text(drawLand('a', 'noon', 0.5, 'low'))).toBe(text(drawLand('a', 'noon', 0.5, 'low')))
    expect(text(drawLand('a', 'noon', 0.5, 'low'))).not.toBe(text(drawLand('b', 'noon', 0.5, 'low')))
  })

  it('never writes a broken line, at any hour, dry or green', () => {
    for (const hour of HOURS)
      for (const cut of CUTS)
        for (const [i, lush] of [0, 0.3, 1].entries()) {
          const land = drawLand(`land ${i}`, hour, lush, cut, i === 1 ? 'house' : i === 2 ? 'observatory' : null)
          expect(land.length).toBeGreaterThan(150)
          for (const shape of land) expect(shape.d, `${hour} ${cut} ${lush}`).toMatch(/^M-?\d+ -?\d+[-MlqthvzZ \d]*$/)
        }
    for (const shape of drawDesert()) expect(shape.d).toMatch(/^M-?\d+ -?\d+[-MlqthvzZ \d]*$/)
  })

  it('keeps every dune and every rock where it was when the water comes back', () => {
    const dry = drawLand('the same land', 'noon', 0, 'low')
    const green = new Set(drawLand('the same land', 'noon', 1, 'low').map((shape) => shape.d))
    const kept = dry.filter((shape) => green.has(shape.d)).length
    expect(kept / dry.length).toBeGreaterThan(0.93)
    expect(green.size).toBeGreaterThan(dry.length)
  })

  it('stays light enough for an old phone', () => {
    for (const hour of HOURS) expect(text(drawLand('how heavy', hour, 1, 'low')).length).toBeLessThan(220_000)
    expect(text(drawDesert()).length).toBeLessThan(260_000)
  })
})
