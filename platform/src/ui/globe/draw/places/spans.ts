import { mix } from '@/ui/kit/landscape/hours'
import { oval } from '../../brush'
import { PAINT as P, SHINE, WATER, WHITE } from '../../palette'
import { dyed, moss, type PlaceDrawing } from './kit'

/** A rock with a spring on top in the middle of a gorge, bridges that no longer reach it, and the willows that drank from them. */
export const spans: PlaceDrawing = (b, awake) => {
  const stone = mix(P.cream, P.coral, 0.2)
  const rock = mix(P.lavender, P.rose, 0.4)
  for (const s of [-1, 1]) {
    // Old piles in the gorge, and what is left of the planks on them.
    for (const [x, high] of [[13, 25], [19.6, 21], [25.6, 24]] as const) b.bar([[s * x, 0], [s * (x + 0.6), awake ? 27 : high]], 2.2, P.bark, { side: 0.8, line: 0.8 })
    const deck = (from: number, to: number): void => b.form([[s * from, 26], [s * from, 30], [s * to, 30], [s * to, 26]], P.wood, { side: 0, under: 1.2, hatch: 0, line: 0.85, sharp: true })
    if (awake) {
      deck(7, 32)
      b.form([[s * 7, 29], [s * 7, 32.4], [s * 34, 32.4], [s * 34, 29]], WATER, { side: 0, under: 0, hatch: 0, line: 0.7, sharp: true }, () => b.hairs([[[s * 12, 30.8], [s * 26, 30.8]]], 0.8, SHINE))
      moss(b, [[s * 14, 22], [s * 20, 25], [s * 26, 21]], 2.8)
    } else {
      deck(8, 14.6)
      b.line([[s * 28, 27], [s * 22, 25], [s * 20.6, 15]], 0.8, P.bark)
    }
    b.form([[s * 28, 0], [s * 27, 27], [s * 38, 27], [s * 39, 0]], stone, { side: s > 0 ? 3.4 : 2, under: 0, hatch: 2.6, sharp: true }, () => b.hairs([[[s * 28, 18], [s * 33, 18]], [[s * 34, 10], [s * 39, 10]]], 0.5))
    // A willow that has drunk stands up.
    const leaf = dyed(awake)(P.leaf)
    if (awake) {
      b.line([[s * 33.6, 27], [s * 33.6, 37]], 1.4, P.bark)
      b.form([[s * 26, 36], [s * 26, 44], [s * 31, 50], [s * 37, 49.4], [s * 41, 43], [s * 40, 35], [s * 36, 38], [s * 33, 34], [s * 30, 38]], leaf, { side: 3, under: 1, hatch: 2.5, slant: 80 })
    } else b.form([[s * 38, 30], [s * 33, 33], [s * 28, 31], [s * 25, 24], [s * 25.6, 12], [s * 28, 20], [s * 30, 13], [s * 32, 22], [s * 34.6, 15], [s * 36, 24], [s * 40, 24]], leaf, { side: 2, under: 1, hatch: 0, line: 0.85 })
  }
  b.form([[-18, 0], [-16, 11], [-12, 14], [-13, 25], [-8, 29], [-9, 39], [-5, 47], [1, 49], [3, 43], [10, 41], [11, 30], [14, 26], [12, 14], [17, 10], [19, 0]], rock, { side: 6, under: 2, hatch: 2.7, slant: 80, sharp: true }, () => b.hairs([[[-8, 35], [-1, 36]], [[3, 43], [2, 33], [4, 26]], [[-11, 19], [-3, 20]], [[-13, 7], [-4, 7.6]], [[6, 16], [12, 15]]], 0.55))
  moss(b, [[-4, 48.6], [-7.4, 40]], 3.6)
  // The spring has never stopped. Without the bridges it falls past everybody.
  b.form(oval(6, 41.4, 4.6, 1.6), WATER, { side: 0, under: 0, hatch: 0, line: 0.75 })
  if (awake) b.form([[8, 41.6], [11.6, 40.4], [12.4, 31], [9, 31], [8.4, 38]], WATER, { side: 0, under: 0, hatch: 0, line: 0.7 })
  else for (const [x, end] of [[5, 24], [8, 14], [10.6, 20]] as const) b.line([[x, 41], [x + 1, 36], [x + 1.4, end]], 1, WATER)
  if (awake) b.form([[-30, 0], [-28, 4.6], [-19, 5], [-13, 8], [-3, 5.6], [6, 8.4], [15, 5], [24, 6.4], [30, 3], [31, 0], [16, -2.4], [-14, -2.4]], WHITE, { side: 0, under: 1.4, deep: 0.16, hatch: 0, line: 0.7 })
}
