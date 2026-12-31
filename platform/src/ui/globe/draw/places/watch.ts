import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { oval } from '../../brush'
import { DRY_FLOOR, PAINT as P, SHINE, WATER, WHITE } from '../../palette'
import { flame, type PlaceDrawing } from './kit'

/** A long wall with one gap, a slab that hangs over it, and lamps that burn where everybody should be asleep. */
export const watch: PlaceDrawing = (b, awake) => {
  const clay = mix(P.cream, P.clay, 0.32)
  const pale = mix(clay, P.bone, 0.55)
  const rock = mix(P.clay, P.coral, 0.3)
  // Twenty lamps in truth. Six are enough to see that somebody is awake.
  const lamps = [-27, -20, 6, 13, 20, 27]
  b.hairs(lamps.map((x): Point[] => [[x, 20], [x, 26]]), 1.2)
  for (const x of lamps) b.form(oval(x, 28, 2.4, 2.6, 0, 360, 9), awake ? P.lemon : mix(P.iron, P.bone, 0.45), { side: 0, under: 0, hatch: 0, line: 0.75 })
  b.form([[-36, 3], [-36, 22], [36, 22], [36, 3]], clay, { side: 0, under: 0, hatch: 0, sharp: true }, () => b.flat([[-37, 19], [37, 19], [37, 23], [-37, 23]], pale, true))
  b.form([[-41, 0], [-42, 13], [-38, 24], [-33, 25], [-31, 15], [-32, 0]], rock, { side: 4, under: 2, hatch: 2.7, slant: 80, sharp: true }, () => b.hairs([[[-41, 13], [-34, 14]]], 0.5))
  b.form([[32, 0], [31, 14], [34, 24], [39, 22], [42, 11], [41, 0]], rock, { side: 5, under: 2, hatch: 2.7, slant: 80, sharp: true }, () => b.hairs([[[33, 13], [39, 14]]], 0.5))
  b.flat([[-11, 5], [-11, 18], [-3, 18], [-3, 5]], mix(P.night, P.plum, 0.4), true)
  // Nobody could let the slab down while half the valley was waiting outside.
  const low = awake ? 4 : 18
  b.form([[-12, low], [-12, low + 16], [-2, low + 16], [-2, low]], mix(P.iron, P.rose, 0.55), { side: 2.6, under: 0, hatch: 2.4, sharp: true })
  for (const x of [-14, 0]) b.form([[x - 2, 3], [x - 1.6, 36], [x + 1.6, 36], [x + 2, 3]], pale, { side: 1.4, under: 0, hatch: 0, sharp: true })
  b.line([[-7, low + 16], [-7, 37]], 0.75, P.bark)
  b.form([[-18, 34.6], [-17, 38.6], [3, 38.6], [4, 34.6]], P.wood, { side: 0, under: 1.2, hatch: 0, line: 0.85, sharp: true })
  if (awake) b.hairs(lamps.map((x): Point[] => [[x, 19.4], [x, 1]]), 1.9, WATER)
  b.form([[-37, 2], [-36, 6], [36, 6], [37, 2]], pale, { side: 0, under: 1.4, hatch: 0, sharp: true }, () => awake && b.hairs(lamps.map((x): Point[] => [[x, 6], [x, 1]]), 1.9, WATER))
  b.form([[-35, -4], [-33, 2.4], [33, 2.4], [35, -4]], mix(clay, P.terracotta, 0.25), { side: 0, under: 2, hatch: 0, sharp: true }, () => {
    b.flat([[-32, -1.6], [-31, 1.6], [31, 1.6], [32, -1.6]], awake ? WATER : DRY_FLOOR, true)
    if (awake) b.hairs([[[-24, 0], [-9, 0.2]], [[2, -0.4], [18, -0.2]]], 0.8, SHINE)
  })
  // Goats on their way home, one behind the other. Later they drink.
  for (const [i, x] of [6, 14.6, 23.2].entries()) {
    const [dx, dy] = awake ? [x - 14.6, -7.4] : [x, 6]
    b.form([[-3.4, 2.4], [-3.6, 5], [2, 5], [4, 7.4], [5.6, 5.4], [3.6, 3.8], [3.2, 0], [2.2, 0], [1.6, 2.2], [-1.8, 2.2], [-2.2, 0], [-3.2, 0]].map(([gx = 0, gy = 0]): Point => [dx + gx, dy + gy]), i === 1 ? P.ochre : WHITE, { side: 0, under: 0, hatch: 0, line: 0.7, sharp: true })
  }
  for (const x of [-24, 27]) {
    b.form([[x - 3, -3.4], [x - 2, -7.4], [x + 2, -7.4], [x + 3, -3.4]], P.terracotta, { side: 1.4, under: 0, hatch: 0, line: 0.75, sharp: true })
    flame(b, x, -3.8, 3.6)
  }
}
