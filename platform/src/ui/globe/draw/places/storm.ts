import { mix } from '@/ui/kit/landscape/hours'
import { oval } from '../../brush'
import { PAINT as P, SHINE, WATER } from '../../palette'
import { dyed, type PlaceDrawing } from './kit'

/** Ten striped hats on posts round a well that has been dug five times, with a sail over it against the sand. */
export const storm: PlaceDrawing = (b, awake) => {
  const dye = dyed(awake)
  const colors = [P.crimson, P.azure, P.gold, P.turquoise, P.coral]
  // The groove that the great rope has worn round the camp holds water now.
  if (awake) {
    b.form(oval(0, 7, 38, 14.6), WATER, { side: 0, under: 0, hatch: 0, line: 0.85 }, () => b.hairs([[[-26, -1.4], [-14, -4.6]], [[14, -4.6], [27, -1]], [[-9, 19], [5, 19.4]]], 0.8, SHINE))
    b.form(oval(0, 7.4, 29, 10.2), mix(P.leaf, P.sand, 0.3), { side: 0, under: 0, hatch: 0, line: 0.7 })
  }
  const hats = Array.from({ length: 10 }, (_, k): readonly [number, number, string] => {
    const a = ((18 + 36 * k) * Math.PI) / 180
    return [Math.sin(a) * 28, 7 - Math.cos(a) * 9.6, dye(colors[k % 5] ?? P.crimson)]
  }).sort((p, q) => q[1] - p[1])
  const hat = ([x, y, color]: readonly [number, number, string]): void => {
    b.line([[x, y], [x, y + 17]], 1, P.bark)
    b.form([[x - 2.4, y], [x - 2.8, y + 5], [x + 2.8, y + 5], [x + 2.4, y]], P.ochre, { side: 1.4, under: 0, hatch: 0, line: 0.7, sharp: true })
    b.form([[x, y + 21.6], [x, y + 21.6], [x - 1.8, y + 16], [x - 7, y + 11.4], [x - 7, y + 11.4], [x, y + 10], [x + 7, y + 11.4], [x + 7, y + 11.4], [x + 1.8, y + 16]], color, { side: 2, under: 0, hatch: 0, line: 0.8 }, () => b.flat([[x, y + 22], [x - 2.6, y + 9.6], [x + 1.8, y + 9.6]], P.bone, true))
  }
  for (const h of hats.slice(0, 5)) hat(h)
  if (awake) {
    b.pool(0, 7, 8.4, 3.6, true)
    for (const s of [-1, 1]) b.line([[0, 7], [s * 1.4, 16.4], [s * 4.8, 18], [s * 6.6, 12]], 1.2, SHINE)
  } else b.form([[-10, 6], [-7.6, 10], [0, 14], [7.6, 10], [10, 6], [0, 3]], P.bone, { side: 3, under: 0, hatch: 0, line: 0.8 }, () => b.hairs([[[-9, 6.4], [0, 13.2]], [[0, 13.2], [2, 3.6]], [[0, 13.2], [9, 7]]], 0.5))
  for (const h of hats.slice(5)) hat(h)
}
