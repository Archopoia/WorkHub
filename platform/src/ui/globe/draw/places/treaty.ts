import { mix } from '@/ui/kit/landscape/hours'
import { INK } from '../../brush'
import { PAINT as P, SHINE, WATER } from '../../palette'
import { dyed, type PlaceDrawing } from './kit'

/** Two camps, between them a gate that both have been pulling at for forty years, and the carpet people can meet on. */
export const treaty: PlaceDrawing = (b, awake) => {
  const dye = dyed(awake)
  const slide = awake ? 9 : 0
  if (awake) b.form([[-7, 9], [3, 9], [7, 2], [17, -8], [-14, -8], [-9, 2]], WATER, { side: 0, under: 0, hatch: 0, line: 0.7 }, () => b.hairs([[[-4, 6], [1, 5]], [[-9, -6.6], [-2, -6.6]], [[6, -6.8], [12, -7]]], 0.8, SHINE))
  for (const s of [-1, 1]) b.line([[s * 6 + slide, 26], [s * 14 + slide * 0.5, 17.5 + (awake ? -4 : 0)], [s * 23, 13]], 0.75, P.bark)
  b.form([[-7.4 + slide, 5], [-7 + slide, 27], [-4 + slide, 31], [4 + slide, 31], [7 + slide, 27], [7.4 + slide, 5]], mix(P.iron, P.rose, 0.55), { side: 4, under: 0, hatch: 2.6, slant: 75, sharp: true }, () => b.hairs([[[-1 + slide, 30], [-2 + slide, 21], [0.6 + slide, 14]]], 0.6))
  const tent = (x: number, color: string, high: number): void => {
    b.line([[x, high - 1], [x, high + 6]], 0.9)
    b.form([[x, high], [x, high], [x - 4.6, high * 0.5], [x - 13.4, 3], [x - 12.4, 0], [x + 12.4, 0], [x + 13.4, 3], [x + 4.6, high * 0.5], [x, high]], dye(color), { side: 5, under: 0, hatch: 2.6, slant: 65 }, () => {
      for (const s of [-1, 0.12]) b.flat([[x, high], [x + s * 5, high * 0.5], [x + s * 12 - 2, 0], [x + s * 12 + 4.2, 0], [x + s * 5 + 2, high * 0.5]], P.bone)
    })
    b.flat([[x - 1, high * 0.44], [x - 3.6, 0], [x + 2.8, 0]], INK, true)
  }
  tent(-24, P.crimson, 30)
  tent(25, P.gold, 26)
  b.form([[-13, -6], [-8, 0.6], [9, 0.6], [14, -6]], dye(P.crimson), { side: 0, under: 0, hatch: 0, line: 0.8, sharp: true }, () => {
    for (let i = 0; i < 4; i++) b.flat([[-9.8 + i * 5.8, -5.2], [-7.4 + i * 4.8, -0.2], [-5.8 + i * 4.8, -0.2], [-7.6 + i * 5.8, -5.2]], awake ? P.gold : P.cream, true)
  })
}
