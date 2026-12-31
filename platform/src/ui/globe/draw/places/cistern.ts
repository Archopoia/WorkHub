import { mix } from '@/ui/kit/landscape/hours'
import { INK } from '../../brush'
import { PAINT as P, SHINE, WATER } from '../../palette'
import { dyed, hole, moss, type PlaceDrawing } from './kit'

/** Stepped pools that hang in the slope, one pouring into the next, with the tower whose water feeds them. */
export const cistern: PlaceDrawing = (b, awake) => {
  const wall = mix(P.cream, P.rose, 0.3)
  const dye = dyed(awake)
  // The water stands behind a slot in the tower, under a dome.
  b.form([[13.6, 22], [14.2, 42], [22, 42], [22.6, 22]], P.cream, { side: 3, under: 0, hatch: 2.6, sharp: true }, () => b.flat([[16.6, 24], [16.6, 40], [19, 40], [19, 24]], awake ? WATER : mix(INK, P.clay, 0.5), true))
  b.form([[12.6, 42], [12.6, 42], [13.4, 47.6], [18, 51.6], [18, 51.6], [22.8, 47.6], [23.6, 42], [23.6, 42]], dye(P.turquoise), { side: 3, under: 0, hatch: 0 })
  for (let k = 2; k >= 0; k--) {
    const [half, foot] = [29 - 7 * k, 12.5 * k]
    b.form([[-half, foot], [-half + 0.8, foot + 11], [half - 0.8, foot + 11], [half, foot]], wall, { side: 6, under: 0, hatch: 2.6, slant: 55, sharp: true }, () => {
      for (let i = -1; i <= 1; i++) if (i !== 0 || !awake) hole(b, i * half * 0.56, foot, 4.4, 5.6)
    })
    b.pool(0, foot + 12, half + 0.6, 4.3, awake, mix(P.terracotta, P.cream, 0.45))
    if (awake) {
      b.form([[-3.4, foot + 10.6], [-3.4, foot + 10.6], [-3, foot + 4], [-3.8, foot - 0.6], [3.6, foot - 0.6], [3, foot + 4], [3.4, foot + 10.6], [3.4, foot + 10.6]], WATER, { side: 0, under: 0, hatch: 0, line: 0.7 }, () => b.hairs([[[-1.2, foot + 10], [-1, foot + 1]], [[1.3, foot + 9], [1.5, foot + 2]]], 0.7, SHINE))
      moss(b, [[-half + 2, foot + 12.5], [half - 4, foot + 12]], 3.4)
    }
  }
  // The heron that is the pump bows over the uppermost pool.
  b.bar([[-12.4, 37], [-12.8, 45], [-10, 51.4], [-6, 51], [-4.6, 46]], (t) => 3.8 - 2.6 * t, dye(P.azure), { side: 0, line: 0.75 })
  b.line([[-10.6, 51.6], [-14.6, 54.4]], 1.1, dye(P.crimson))
}
