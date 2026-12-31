import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { PAINT as P, SHINE, WATER } from '../../palette'
import { DUST, dyed, hole, type PlaceDrawing } from './kit'

/** An aqueduct that crosses the plain three times, folded like a letter. Until its stones stand in their shoes, light shows through every line. */
export const aqueduct: PlaceDrawing = (b, awake) => {
  const stone = mix(P.cream, P.rose, 0.12)
  // On props the upper half of the wall stands on tiptoe.
  const lift = awake ? 0 : 2.8
  const lines = [[-24, 24, 31], [-29, 29, 15.5], [-32, 32, 0]] as const
  const top = 10 + lift
  b.form([[20, 31], [21, 48], [25, 57], [31, 60], [36, 53], [39, 40], [38, 30]], mix(P.coral, P.clay, 0.45), { side: 5, under: 2, hatch: 2.8, slant: 78, sharp: true }, () => b.hairs([[[24, 53], [30, 54]], [[30, 40], [37, 41]]], 0.5))
  /** The outside of a turn, from the end of one line to the end of the next. */
  const turn = (s: 1 | -1, x0: number, y0: number, x1: number, y1: number): void => {
    const outside: Point[] = [[x1, y1], [x1, y1], [x1 + 6, y1 + 1], [x1 + 11, y1 + 9], [x1 + 10.6, y0 + 5], [x1 + 5, y0 + top], [x0, y0 + top], [x0, y0 + top]]
    const inside: Point[] = [[x0, y0 + top - 3], [x0, y0 + top - 3], [x1 + 3, y0 + 5.6], [x1 + 3.4, y1 + top + 1.6], [x1, y1 + top], [x1, y1 + top]]
    b.form([...outside, ...inside].map(([x, y]): Point => [s * x, y]), mix(stone, P.terracotta, 0.12), { side: s > 0 ? 4 : 1.6, under: 0, hatch: 2.5 })
  }
  for (const [i, [x0, x1, y]] of lines.entries()) {
    if (awake) b.form([[x0 - 1, y - 2.4], [x0, y + 2.6], [x1, y + 2.6], [x1 + 1, y - 2.4]], mix(P.leaf, P.moss, 0.4), { side: 0, under: 1, hatch: 0, line: 0.7 })
    b.form([[x0, y], [x0, y + 6], [x1, y + 6], [x1, y]], stone, { side: 3, under: 0, hatch: 2.5, sharp: true }, () => {
      const n = 5 + i
      for (let k = 0; k < n; k++) hole(b, x0 + ((x1 - x0) * (k + 0.5)) / n, y, 5.6, 4, mix(P.plum, P.terracotta, 0.4))
    })
    if (!awake) {
      b.flat([[x0, y + 6], [x0, y + 9], [x1, y + 9], [x1, y + 6]], '#fffbe8', true)
      b.hairs(Array.from({ length: 6 }, (_, k): Point[] => { const x = x0 + 1 + ((x1 - x0 - 2) * k) / 5; return [[x, y + 6], [x, y + 9]] }), 1.4)
    }
    b.form([[x0, y + 6 + lift], [x0, y + top], [x1, y + top], [x1, y + 6 + lift]], awake ? stone : mix(stone, DUST, 0.35), { side: 3, under: 0, hatch: 0, sharp: true })
    if (i === 0) turn(-1, 24, y, 29, 15.5)
    if (i === 1) turn(1, 29, y, 32, 0)
  }
  // One bright line, from the rock to the basin.
  const way: Point[] = [[27, 45], [25, 41.6 + lift], [-24, 41.6 + lift], [-24, 41.6 + lift], [-34, 40 + lift], [-37, 33], [-34, 27 + lift], [-29, 26 + lift], [-29, 26 + lift], [29, 26 + lift], [29, 26 + lift], [36.6, 24.4 + lift], [39.6, 17.4], [37, 11.4 + lift], [32, 10.4 + lift], [32, 10.4 + lift], [-32, 10.4 + lift], [-32, 10.4 + lift], [-34, 6], [-33, -3]]
  if (awake) b.bar(way, 3.4, WATER, { side: 0, line: 0.7 }, () => b.hairs([[[-14, 41.4], [8, 41.6]], [[-20, 25.8], [6, 26]], [[-4, 10.2], [22, 10.4]]], 0.8, SHINE))
  else b.bar(way.slice(1, -2), 2.6, mix(P.terracotta, P.cream, 0.35), { side: 0, line: 0.7 })
  b.pool(-32, -4.4, 8.4, 3.2, awake)
  // The jars of six villages have been standing in a queue for years.
  for (let i = 0; i < 5; i++) b.form([[-1, 3.4], [-1, 3.4], [-3, 0], [-2, -4.4], [2, -4.4], [3, 0], [1, 3.4], [1, 3.4]].map(([x = 0, y = 0]): Point => [-17 + i * 6.4 + x, -4 + y]), dyed(awake)(i % 2 ? P.turquoise : P.gold), { side: 1.6, under: 0, hatch: 0, line: 0.75 })
}
