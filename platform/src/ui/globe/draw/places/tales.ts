import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { oval } from '../../brush'
import { DEEP_WATER, PAINT as P, SHINE, WATER, WHITE } from '../../palette'
import { dyed, flame, type PlaceDrawing } from './kit'

/** A stage on a wagon, one wheel of which is stuck in the mouth of a spring, and round it a camp waiting for the evening. */
export const tales: PlaceDrawing = (b, awake) => {
  const dye = dyed(awake)
  const stone = mix(P.cream, P.lavender, 0.3)
  const lamps: ReadonlyArray<Point> = [[-37, 6], [-26, 15], [26, 15], [37, 6]]
  b.hairs(lamps.map(([x, y]): Point[] => [[x, y - 3], [x, y + 20], [x + (x < 0 ? 5 : -5), y + 20]]), 1.4, P.bark)
  for (const [x, y] of lamps) {
    const [lx, ly] = [x + (x < 0 ? 4 : -4), awake ? y + 16 : y - 2]
    b.form([[lx - 2.4, ly - 2.6], [lx - 2, ly + 2], [lx, ly + 3.8], [lx + 2, ly + 2], [lx + 2.4, ly - 2.6]], awake ? P.lemon : mix(P.iron, P.bone, 0.45), { side: 0, under: 0, hatch: 0, line: 0.75, sharp: true })
  }
  b.form(oval(0, 2, 34, 12, 0, 360, 24), stone, { side: 6, under: 0, hatch: 2.6 })
  b.form(oval(0, 5, 34, 12, 0, 360, 24), mix(stone, P.bone, 0.5), { side: 0, under: 0, hatch: 0 })
  b.form(oval(0, 5, 29.6, 9.8, 0, 360, 24), awake ? WATER : '#d3a47c', { side: 0, under: 0, hatch: 0, line: 0.85 }, () => {
    b.flat(oval(0, 10, 31, 9), awake ? DEEP_WATER : '#b07f68')
    if (awake) for (const [x] of lamps) b.line([[x * 0.68, 3.6], [x * 0.68, -1.4]], 1.8, P.lemon)
    if (awake) b.hairs([[[-10, -1.6], [2, -1.8]], [[4, 0.2], [13, 0]]], 0.8, SHINE)
  })
  // Stuck, the whole theatre leans. Afloat, one sees that it was built from half a boat.
  const tilt = awake ? 0 : -0.15
  const on = (points: readonly Point[]): Point[] => points.map(([x, y]) => [x * Math.cos(tilt) - y * Math.sin(tilt), 8 + (awake ? 0.6 : 0) + x * Math.sin(tilt) + y * Math.cos(tilt)])
  if (!awake) for (const x of [-12, 11]) b.form(on(oval(x, 0.6, 4.4, 4.4)), P.wood, { side: 1.4, under: 0, hatch: 0 }, () => b.hairs([on([[x - 4, 0.6], [x + 4, 0.6]]), on([[x, -3.6], [x, 4.8]])], 0.55))
  b.form(on([[-18, 27], [-18, 27], [-15, 34], [0, 38], [15, 34], [18, 27], [18, 27]]), dye(P.turquoise), { side: 5, under: 1, hatch: 2.6 }, () => b.hairs([on([[-6, 28], [-5, 37]]), on([[7, 28], [6, 37]])], 0.5))
  b.form(on([[-16, 4], [-16, 27.6], [16, 27.6], [16, 4]]), P.bone, { side: 0, under: 0, hatch: 0, sharp: true }, () => {
    b.flat(on([[-12, 6], [-12, 24], [12, 24], [12, 6]]), mix(P.night, P.plum, 0.4), true)
    b.flat(on([[-6, 6], [-7, 20], [7, 20], [6, 6]]), P.lemon, true)
  })
  for (const s of [-1, 1]) b.form(on([[s * 13, 6], [s * 13, 25], [s * 3, 25], [s * 7, 17], [s * 7.6, 6]]), dye(P.crimson), { side: 1.4, under: 0, hatch: 0, line: 0.75 }, () => b.hairs([on([[s * 10, 7], [s * 9.4, 24]])], 0.5))
  if (awake) {
    b.form([[-21, 13], [-21, 13], [-17, 5.4], [15, 5.4], [22, 14], [22, 14]], P.crimson, { side: 4, under: 1, hatch: 0 }, () => b.hairs([[[-19, 9.4], [19, 9.8]]], 0.6))
    // The duck has seen every performance so far.
    b.form([[-3.4, 46], [-3.4, 46], [-1, 47.4], [1.4, 47], [2.4, 50.4], [5, 50], [6.6, 48.6], [4.6, 47.8], [3.6, 45.4], [0, 44.6]], WHITE, { side: 0, under: 0, hatch: 0, line: 0.75 })
    b.form([[14, -4.4], [14, -4.4], [21, -2.4], [21, -2.4], [27, -7], [36, -9], [35, -13], [24, -12]], WATER, { side: 0, under: 0, hatch: 0, line: 0.7 }, () => b.hairs([[[19, -4.6], [25, -9.4], [32, -11]]], 0.8, SHINE))
  } else {
    b.form(on([[-20, 2], [-19, 6], [19, 6], [20, 2]]), P.wood, { side: 0, under: 1.2, hatch: 0, sharp: true })
    b.hairs([[[-7, -4.4], [1, -2.6]], [[1, -4.4], [-7, -2.6]]], 1.6, P.bark)
    flame(b, -3, -3.6, 4)
  }
}
