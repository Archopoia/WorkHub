import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { oval } from '../../brush'
import { DEEP_WATER, PAINT as P, SHINE, WATER } from '../../palette'
import { dyed, type PlaceDrawing } from './kit'

/** A gate with a lake behind it, whose rope has been a washing line for as long as anybody remembers. */
export const caravan: PlaceDrawing = (b, awake) => {
  const dye = dyed(awake)
  const stone = mix(P.cream, P.clay, 0.3)
  // The slab is up, and what stood behind it runs out under it.
  if (awake) b.form([[-29, 1], [-14, 1], [-8, -3], [4, -5], [2, -8.6], [-16, -7.6], [-30, -3]], WATER, { side: 0, under: 0, hatch: 0, line: 0.7 }, () => b.hairs([[[-24, -2], [-13, -3]], [[-15, -5.4], [-3, -6.4]]], 0.8, SHINE))
  b.flat([[-29, 0], [-29, 30], [-13, 30], [-13, 0]], awake ? DEEP_WATER : mix(P.night, P.plum, 0.4), true)
  const low = awake ? 15 : 0
  b.form([[-29, low], [-29, low + 24], [-13, low + 24], [-13, low]], dye(P.crimson), { side: 4, under: 0, hatch: 2.6, sharp: true }, () => b.hairs([[[-23.6, low], [-23.6, low + 24]], [[-18.4, low], [-18.4, low + 24]], [[-29, low + 5], [-13, low + 5]]], 0.6))
  for (const x of [-32, -10]) b.form([[x - 4, 0], [x - 3.2, 33], [x + 3.2, 33], [x + 4, 0]], stone, { side: 2.6, under: 0, hatch: 2.6, sharp: true }, () => b.hairs([[[x - 3, 9], [x + 1, 9]], [[x - 1, 19], [x + 3, 19]], [[x - 3, 27], [x + 1, 27]]], 0.5))
  b.form([[-39, 33], [-38, 39], [-4, 39], [-3, 33]], stone, { side: 3, under: 1, hatch: 0, sharp: true })
  // The rope runs over a forked post to the ridge.
  b.line([[31, -2], [30, 25]], 1.6, P.bark)
  b.line([[26.6, 31], [30, 24], [33.4, 31]], 1.3, P.bark)
  const sag = awake ? 2 : 13
  const rope = (t: number): Point => [-6 + 36 * t, 35 - 9 * t - sag * 4 * t * (1 - t)]
  b.line(Array.from({ length: 9 }, (_, i) => rope(i / 8)), 0.8)
  for (const [i, color] of [P.gold, P.bone, P.azure, P.coral].entries()) {
    const [x, y] = rope(0.16 + i * 0.22)
    const [wide, long] = [i % 2 ? 6.4 : 5, i % 2 ? 7.4 : 9.6]
    b.form([[x - wide / 2, y], [x - wide / 2 - 0.4, y - long], [x + wide / 2 + (awake ? 1.8 : 0), y - long + (awake ? 1.4 : 0)], [x + wide / 2, y - 0.6]], dye(color), { side: 1.4, under: 0, hatch: 0, line: 0.7, sharp: true })
  }
  if (awake) {
    // The beast that carried the water, with what is left of its gourds.
    b.form([[8.6, -1], [8.6, -1], [9, 8], [6.4, 12], [5.6, 18.4], [1.6, 18.4], [2, 21], [7.6, 22.4], [9.4, 14.6], [14, 17.4], [19, 14.4], [23, 11], [21.8, 6], [22.6, -1], [22.6, -1], [20, -1], [20, -1], [19, 7], [12.4, 7], [11.2, -1], [11.2, -1]], P.bone, { side: 2, under: 1, hatch: 0, line: 0.85 })
    for (const x of [12.6, 17.6]) b.form(oval(x, 9.4, 2.7, 3.4), P.gold, { side: 1, under: 0, hatch: 0, line: 0.75 })
  } else for (const x of [4, 11, 22]) b.form([[x - 1.3, 7.4], [x - 1.3, 7.4], [x - 2.7, 4.4], [x - 2, 0], [x + 2, 0], [x + 2.7, 4.4], [x + 1.3, 7.4], [x + 1.3, 7.4]], dye(x === 11 ? P.azure : P.terracotta), { side: 1.6, under: 0, hatch: 0, line: 0.75 })
}
