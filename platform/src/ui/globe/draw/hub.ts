import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { curve, INK, oval } from '../brush'
import { PAINT as P } from '../palette'
import type { Drawing } from './landmarks'

/** What stands around the great compass in the middle of the land. */

const STONE = mix(P.cream, P.bone, 0.45)

/** A tower that opens like a flower, with a turquoise roof like a drop of water. */
function tower(high: number, roof: 'drop' | 'shell' | 'hat'): Drawing {
  return (b) => {
    b.form([[-6.4, -1], [-6.4, -1], [-4.4, high * 0.1], [-3.4, high * 0.5], [-3.6, high * 0.78], [-6.8, high], [-6.8, high], [6.8, high], [6.8, high], [3.6, high * 0.78], [3.4, high * 0.5], [4.4, high * 0.1], [6.4, -1], [6.4, -1]], STONE, { side: 3.4, under: 0, hatch: 2.4 }, () => {
      b.flat([[-8, -2], [-8, high * 0.09], [8, high * 0.09], [8, -2]], P.clay, true)
      b.hairs([[[-5, high * 0.76], [5, high * 0.76]], [[-5, high * 0.79], [5, high * 0.79]]], 0.6)
    })
    b.flat([[-1.4, 0], [-1.4, 0], [-1.4, 3.6], [0, 5.6], [1.4, 3.6], [1.4, 0], [1.4, 0]], P.navy)
    for (const [x, y] of [[-0.6, 0.36], [0.5, 0.58]] as const) b.flat([[x - 0.8, high * y], [x - 0.8, high * y + 1.8], [x, high * y + 3], [x + 0.8, high * y + 1.8], [x + 0.8, high * y]], INK)
    b.form([[-7.4, high], [-7.4, high + 2.4], [7.4, high + 2.4], [7.4, high]], mix(P.clay, P.rose, 0.4), { side: 3, under: 0, hatch: 0, line: 0.8, sharp: true })
    const y = high + 2.4
    if (roof === 'drop') b.form([[-5, y], [-5, y], [-7.6, y + 4.6], [-5.6, y + 9.4], [-1.6, y + 13], [0, y + 20], [0, y + 20], [1.6, y + 13], [5.6, y + 9.4], [7.6, y + 4.6], [5, y], [5, y]], P.turquoise, { side: 4, under: 0, hatch: 2.4 }, () => b.hairs([curve([[-1.6, y], [-3, y + 6], [0, y + 16]], false), curve([[2, y], [3, y + 6], [0, y + 16]], false)], 0.5))
    else if (roof === 'hat') {
      b.form([[-9.6, y], [-9.6, y], [-4, y + 4], [0, y + 11], [0, y + 11], [4, y + 4], [9.6, y], [9.6, y]], P.turquoise, { side: 5, under: 0, hatch: 2.4 }, () => b.hairs([[[-4, y], [0, y + 11]], [[3, y], [0, y + 11]]], 0.5))
      b.line([[0, y + 10], [0, y + 18]], 0.9)
      b.form(oval(0, y + 14, 1.5, 1.5), P.gold, { side: 0, under: 0, hatch: 0, line: 0.7 })
    } else
      for (let k = 0; k < 5; k++) b.form(oval(0, y + 2 + k * 3.6, 6.8 - k * 1.25, 2.6 - k * 0.2, 0, 360, 14).map(([px, py]): Point => [px, py + px * 0.14]), k % 2 ? mix(P.turquoise, P.azure, 0.4) : P.turquoise, { side: 3 - k * 0.4, under: 0.6, hatch: 0, line: 0.85 })
  }
}

/** The gate the land is entered by, with the W cut through it. */
const gate: Drawing = (b) => {
  const fins: ReadonlyArray<readonly [x: number, high: number, color: string]> = [[29, 11, P.bone], [25, 16, P.rose], [20.4, 22, P.coral], [15.4, 28, P.mauve]]
  for (const side of [-1, 1])
    for (const [x, high, color] of fins) b.form([[side * x - 3.2, 0], [side * x - 3.2, 0], [side * x - 2.8, high * 0.6], [side * x, high], [side * x, high], [side * x + 2.8, high * 0.6], [side * x + 3.2, 0], [side * x + 3.2, 0]], color, { side: 2, under: 0, hatch: 0, line: 0.85 })
  b.form([[-14.6, 0], [-14.6, 33], [-10, 33], [-10, 36], [10, 36], [10, 33], [14.6, 33], [14.6, 0]], mix(P.plum, P.navy, 0.62), { side: 3, under: 0, hatch: 0, sharp: true }, () => {
    b.line([[-12, 1], [-12, 30.6], [12, 30.6], [12, 1]], 0.9, P.gold, true)
  })
  const w: Point[] = [[-10, 26.6], [-4.8, 26.6], [-2.4, 15], [0, 24], [2.4, 15], [4.8, 26.6], [10, 26.6], [5.2, 4.6], [1, 4.6], [0, 9.4], [-1, 4.6], [-5.2, 4.6]]
  b.form(w, P.lemon, { side: 0, under: 0, hatch: 0, line: 0.75, sharp: true })
}

/** Towers and gate, and where they stand round the square: bearing in degrees, distance in metres. The south stays open, so that the compass can be seen. */
export const HUB_THINGS: ReadonlyArray<{ draw: Drawing; bearing: number; far: number }> = [
  { draw: gate, bearing: 0, far: 100 },
  { draw: tower(46, 'drop'), bearing: 41, far: 100 },
  { draw: tower(33, 'hat'), bearing: 76, far: 104 },
  { draw: tower(30, 'shell'), bearing: 284, far: 104 },
  { draw: tower(40, 'hat'), bearing: 319, far: 100 },
]
