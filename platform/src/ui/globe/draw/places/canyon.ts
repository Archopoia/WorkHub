import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { oval } from '../../brush'
import { PAINT as P, SHINE, WATER } from '../../palette'
import { dyed, type PlaceDrawing } from './kit'

/** A rock like a curtain that has turned to stone, one blue slit in it, and on a pole above it a kite with somebody's washing. */
export const canyon: PlaceDrawing = (b, awake) => {
  const dye = dyed(awake)
  const rock = mix(P.rose, P.mauve, 0.36)
  const deep = mix(P.azure, P.night, 0.18)
  const pole = (x: number, y: number, high: number): void => b.hairs([[[x, y], [x, y + high]]], 1.4, P.bark)
  pole(17, 32, 13)
  if (awake) b.form([[17, 44.6], [17, 38.4], [25, 39.4], [24, 45.4]], P.azure, { side: 1.2, under: 0, hatch: 0, line: 0.7, sharp: true })
  // From above one sees that the whole rock is cut up by slits.
  const slits: Point[][] = [[[-4, 21], [-14, 24], [-20, 30], [-19, 36]], [[-14, 24], [-26, 22], [-37, 25]], [[4, 24], [2, 30], [6, 37]], [[15, 22], [17, 30], [26, 34]]]
  const face: Point[] = [[-38, 19], [-31, 16.4], [-24, 18], [-15, 15.4], [-6, 17], [4, 15.4], [13, 17.4], [23, 15.6], [31, 18], [38, 20]]
  b.form([...face, [35, 28], [24, 34], [6, 36], [-14, 35.4], [-29, 31]], mix(rock, P.bone, 0.42), { side: 0, under: 0, hatch: 0 }, () => {
    const water = awake ? WATER : deep
    b.line([[-3, 15], [-4, 21], [4, 24], [15, 22], [26, 25], [37, 23]], 3.4, water)
    for (const way of slits) b.line(way, 2.6, deep)
  })
  pole(-19, 28, 14)
  pole(2, 28, 15)
  b.form([...face, [39, 0], [31, -2.4], [23, 0.4], [13, -2.4], [4, 0.4], [-6, -2], [-15, 0.6], [-24, -2.4], [-31, 0], [-39, 0]], rock, { side: 4, under: 0, hatch: 2.8, slant: 84 }, () => {
    for (const [x, wide] of [[-27, 5], [-10, 5], [9, 5], [27, 5]] as const) b.flat([[x - wide / 2, -4], [x - wide / 2 + 0.6, 20], [x + wide / 2, 20], [x + wide / 2, -4]], mix(rock, P.plum, 0.24))
    b.hairs([[[-31, 1], [-31, 15]], [[-15, 1], [-15, 14]], [[13, 0], [13, 15]], [[23, 1], [23, 14]]], 0.6)
  })
  b.form([[-5, -1], [-5, -1], [-6, 8], [-4.6, 16.6], [-4.6, 16.6], [-1, 16.2], [-1, 16.2], [-1.6, 8], [0, -1], [0, -1]], deep, { side: 0, under: 0, hatch: 0, line: 0.9 })
  // Bunged up like a barrel, until the river has found its way out.
  const bung = (x: number, y: number): void => b.form(oval(x, y, 3.2, 3.4, 0, 360, 12), P.wood, { side: 1.4, under: 0, hatch: 0, line: 0.85 }, () => b.hairs([[[x - 1, y - 3], [x - 1, y + 3]], [[x + 1.2, y - 3], [x + 1.2, y + 3]]], 0.5))
  bung(-21, 8)
  bung(17, 8)
  if (awake) {
    b.form([[31, 9], [35, 9], [36, 0], [30, -5], [12, -8], [-4, -7], [-3, -4], [13, -4], [27, -1.6], [31, 3]], WATER, { side: 0, under: 0, hatch: 0, line: 0.7 }, () => b.hairs([[[33, 7], [33.4, 1]], [[24, -3.6], [10, -6]]], 0.8, SHINE))
    b.form(oval(33, 9.4, 3.2, 3.4, 0, 180, 8), deep, { side: 0, under: 0, hatch: 0, line: 0.8, sharp: true })
  } else bung(33, 8)
  // What the wind takes from anybody it brings here.
  const shirt = (x: number, y: number, color: string): void => b.form([[x, y], [x, y - 6.4], [x + 7.4, y - 5.4], [x + 6.6, y + 0.8]], dye(color), { side: 1.2, under: 0, hatch: 0, line: 0.7, sharp: true })
  if (awake) {
    shirt(-19, 41.6, P.gold)
    shirt(2, 42.6, P.coral)
  }
  const [kx, ky] = awake ? [-31, 46] : [2, 46]
  b.line(awake ? [[kx, ky], [-34, 24], [-30, -5]] : [[kx, ky], [10, 40], [15, 41], [21, 36], [28, 36]], 0.6)
  if (!awake) for (const [x, y, color] of [[10.6, 39.6, P.gold], [16.4, 40, P.bone], [22.6, 35.6, P.azure]] as const) b.form([[x - 2, y], [x - 2, y - 5.4], [x + 2.4, y - 5], [x + 2.4, y - 0.4]], dye(color), { side: 0, under: 0, hatch: 0, line: 0.65, sharp: true })
  b.form([[kx, ky + 8], [kx - 6.4, ky + 1], [kx, ky - 7], [kx + 6.4, ky + 1]], dye(P.crimson), { side: 0, under: 0, hatch: 0, line: 0.85, sharp: true }, () => {
    b.flat([[kx, ky + 8], [kx, ky - 7], [kx + 6.4, ky + 1]], dye(P.gold), true)
    b.hairs([[[kx - 6.4, ky + 1], [kx + 6.4, ky + 1]]], 0.6)
  })
}
