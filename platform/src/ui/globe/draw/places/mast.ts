import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { oval } from '../../brush'
import { PAINT as P } from '../../palette'
import { DUST, type PlaceDrawing } from './kit'

/** A mast as long as a street: lying on its trestles, or up, with the wind in its wheel. */
export const mast: PlaceDrawing = (b, awake) => {
  if (!awake) {
    for (const x of [-22, 2, 25]) {
      b.line([[x - 4.4, 0], [x + 0.6, 9]], 1.3)
      b.line([[x + 4.4, 0], [x - 0.6, 9]], 1.3)
    }
    b.bar([[-34, 9.4], [34, 11.6]], (t) => 3.8 - 1.6 * t, P.wood, { side: 0, under: 1.2 }, (across) => b.hairs([0.2, 0.4, 0.6, 0.8].map((t) => across(t)), 0.6))
    b.form(oval(-32, 8, 3.4, 8, 0, 360, 12), mix(P.bone, DUST, 0.4), { side: 2, under: 0, hatch: 0 }, () => b.hairs([[[-35, 4], [-29, 12]], [[-35, 12], [-29, 4]], [[-32, 0], [-32, 16]]], 0.55))
    b.line([[-6, 10], [-10, 3], [-18, 0.6], [-26, -2]], 0.6)
    b.line([[20, 11], [24, 3], [31, 0], [38, -1]], 0.6)
    return
  }
  b.pool(16, 0, 12, 4, true)
  for (const x of [-30, -15, 17, 31]) {
    b.line([[0, 41], [x * 0.5, 19 - Math.abs(x) * 0.08], [x, 0]], 0.65)
    b.flat([[x * 0.62, 14], [x * 0.62 + 2.4, 13], [x * 0.62 + 1.2, 9.6]], x < 0 ? P.coral : P.azure, true)
  }
  b.bar([[0, 0], [0, 50]], (t) => 3.8 - 1.8 * t, P.wood, { side: 1.6 }, (across) => b.hairs([0.2, 0.4, 0.6].map((t) => across(t)), 0.6))
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.35
    const p = (r: number, d: number): Point => [Math.cos(a + d) * r, 51 + Math.sin(a + d) * r]
    b.form([p(2, 0), p(2, 0), p(14, -0.06), p(14, -0.06), p(13, 0.46), p(13, 0.46), p(5, 0.4)], i % 2 ? P.coral : P.bone, { side: 0, under: 0, hatch: 0, line: 0.75 })
  }
  b.form(oval(0, 51, 2.4, 2.4), P.gold, { side: 0, under: 0, hatch: 0, line: 0.8 })
}
