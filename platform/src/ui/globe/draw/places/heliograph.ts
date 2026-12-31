import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { oval } from '../../brush'
import { PAINT as P, SHINE, WATER } from '../../palette'
import { dyed, type PlaceDrawing } from './kit'

/** Harbour stairs, and at their head a mirror in a shell. The sea has gone, and the wreck lies where it left it. */
export const heliograph: PlaceDrawing = (b, awake) => {
  const dye = dyed(awake)
  const stone = mix(P.cream, P.ochre, 0.18)
  if (awake) b.form([[-38, 2], [38, 2], [36, -4], [20, -8], [-18, -8], [-36, -4]], WATER, { side: 0, under: 0, hatch: 0, line: 0.75 }, () => b.hairs([[[-26, -4], [-13, -4.6]], [[-6, -6], [6, -6.2]], [[-32, -1], [-24, -1.4]]], 0.8, SHINE))
  b.form([[-35, 0], [-34, 17], [34, 17], [35, 0]], stone, { side: 5, under: 0, hatch: 2.6, sharp: true }, () => b.hairs([[[-34, 13.6], [-12, 13.6]], [[13, 13.6], [34, 13.6]], [[-30, 7], [-20, 7]], [[19, 6], [28, 6]]], 0.5))
  b.form([[-15, 0], [-9.6, 17], [9.6, 17], [15, 0]], P.cream, { side: 2.6, under: 0, hatch: 0, sharp: true }, () => b.hairs([2.6, 5.4, 8.2, 11, 13.8].map((y): Point[] => [[-15 + y * 0.32, y], [15 - y * 0.32, y]]), 0.6))
  const shell = oval(0, 32, 18, 16, 218, -38, 11)
  b.form([[0, 17], [0, 17], ...shell, [0, 17], [0, 17]], dye(P.coral), { side: 5, under: 0, hatch: 2.6, slant: 62 }, () => b.hairs(shell.slice(1, -1).map((p): Point[] => [[0, 17], p]), 0.55))
  b.form(oval(0, 33, 8.8, 8.8), awake ? '#fffbe6' : mix(P.sky, P.bone, 0.5), { side: 0, under: 0, hatch: 0 }, () => b.hairs([[[-4, 31], [1, 37]], [[-1, 29], [5, 36]]], 0.6, awake ? P.gold : P.iron))
  if (awake) b.hairs([28, 59, 90, 121, 152].map((a): Point[] => { const r = (a * Math.PI) / 180; return [[Math.cos(r) * 21, 32 + Math.sin(r) * 19], [Math.cos(r) * 26, 32 + Math.sin(r) * 24]] }), 0.9, P.gold)
  // The boat swims, or lies on its side where the sea has left it.
  const tilt = awake ? 0 : -0.62
  const boat = (points: readonly Point[]): Point[] => points.map(([x, y]) => [27 + x * Math.cos(tilt) - y * Math.sin(tilt), (awake ? 0 : 1.4) + x * Math.sin(tilt) + y * Math.cos(tilt)])
  b.line(boat([[0, 0], [0, 21]]), 1.1)
  b.form(boat([[1.2, 20], [1.2, 20], [8, 10], [9, 5.6], [9, 5.6], [1.2, 6], [1.2, 6]]), dye(P.bone), { side: 2, under: 0, hatch: 0, line: 0.8 }, () => !awake && b.flat(boat([[3, 14], [7, 12], [6, 8], [4, 9]]), stone, true))
  b.form(boat([[-11, 2.4], [-11, 2.4], [-8, -5], [6, -5], [11, 3.4], [11, 3.4], [1, 1.2]]), dye(P.crimson), { side: 3, under: 1, hatch: 0 }, () => b.hairs([boat([[-10, -0.6], [0, -1.8], [10, 0]])], 0.6))
}
