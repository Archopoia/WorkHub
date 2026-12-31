import { mix } from '@/ui/kit/landscape/hours'
import { INK, oval } from '../../brush'
import { PAINT as P, SHINE, WATER } from '../../palette'
import { dyed, type PlaceDrawing } from './kit'

/** A harbour mole in pieces, lanterns on it, and at its end the capstan that takes twelve. */
export const crossing: PlaceDrawing = (b, awake) => {
  const dye = dyed(awake)
  const stone = mix(P.iron, P.cream, 0.66)
  if (awake) b.form([[-38, 3], [38, 3], [37, -4], [22, -8], [-20, -8], [-37, -4]], WATER, { side: 0, under: 0, hatch: 0, line: 0.75 }, () => b.hairs([[[-28, -4], [-14, -4.6]], [[-4, -6.4], [9, -6.4]], [[17, -3.4], [29, -3]]], 0.8, SHINE))
  const lantern = (x: number, y: number): void => {
    b.line([[x, y], [x, y + 10]], 1)
    b.form([[x - 2.2, y + 9], [x - 2.8, y + 14], [x + 2.8, y + 14], [x + 2.2, y + 9]], awake ? P.lemon : mix(P.iron, P.bone, 0.5), { side: 0, under: 0, hatch: 0, line: 0.75, sharp: true })
    b.flat([[x - 3.8, y + 13.6], [x, y + 17.4], [x + 3.8, y + 13.6]], INK, true)
  }
  // In the end the gaps are bridged with plain arches.
  if (awake) for (const x of [-14, 11]) {
    b.form([[x - 7, 15], [x, 18], [x + 7, 15], [x + 7, 9], [x, 13], [x - 7, 9]], mix(stone, P.bone, 0.4), { side: 0, under: 1.6, hatch: 0 })
  }
  // A piece of the mole; what has sagged leans a little.
  const piece = (x: number, half: number, sunk: number, lean: number): void => {
    const top = (dx: number): number => 15 - (awake ? 0 : sunk + dx * lean)
    b.form([[x - half - 1, -3], [x - half, top(-half)], [x + half, top(half)], [x + half + 1, -3]], stone, { side: 4, under: 0, hatch: 2.6, slant: 75, sharp: true }, () => {
      b.hairs([[[x - half, top(-half) - 3.4], [x + half, top(half) - 3.4]], [[x - half + 3, 4], [x - half + 7, 4]]], 0.55)
      b.flat([[x - 3.6, -3], [x - 3.6, 3], [x, 7.6], [x + 3.6, 3], [x + 3.6, -3]], mix(P.night, P.plum, 0.4))
    })
  }
  piece(-28, 9, 0, 0)
  piece(-1.4, 6.6, 3.4, -0.2)
  piece(26.4, 11, 0.6, 0.06)
  lantern(-34, 15)
  lantern(-22, 15)
  lantern(1, awake ? 15 : 12.4)
  // What one of the households misses is a bath tub.
  if (!awake) b.form([[-8, 14.6], [-7, 10], [-1.6, 9.6], [-0.6, 14.2]], P.bone, { side: 1.4, under: 0, hatch: 0, line: 0.8 })
  b.form([[-31.6, 15], [-31.6, 20], [-25, 20], [-25, 15]], dye(P.terracotta), { side: 1.8, under: 0, hatch: 0, line: 0.8, sharp: true }, () => b.hairs([[[-31.6, 18], [-25, 18]]], 0.6))
  // The capstan stands against the sky, its bars all round.
  const bars = (behind: boolean): void => {
    for (let k = 0; k < 8; k++) {
      const a = ((k * 45 + 22) * Math.PI) / 180
      if (Math.sin(a) > 0 === behind) b.bar([[27 + Math.cos(a) * 3, 27 + Math.sin(a) * 1.4], [27 + Math.cos(a) * 14, 27 + Math.sin(a) * 6.4]], 2, P.wood, { side: 0, line: 0.7 })
    }
  }
  bars(true)
  b.form([[21.4, 14.4], [21.4, 14.4], [23.4, 20], [22.4, 30], [31.6, 30], [30.6, 20], [32.6, 14.4], [32.6, 14.4]], dye(P.crimson), { side: 2.8, under: 0, hatch: 0 })
  bars(false)
  b.form(oval(27, 30.4, 4.8, 2), P.gold, { side: 0, under: 0, hatch: 0, line: 0.8 })
}
