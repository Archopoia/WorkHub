import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { INK, oval } from '../../brush'
import { PAINT as P, WATER } from '../../palette'
import { dyed, hole, moss, type PlaceDrawing } from './kit'

/** Three ledges in a cliff, a round frame at their upper end, and a red wheel that three families have divided among themselves. */
export const herald: PlaceDrawing = (b, awake) => {
  const dye = dyed(awake)
  const rock = mix(P.clay, P.ochre, 0.4)
  const red = dye(P.crimson)
  // Nothing in the frame but sky, until the wheel is whole again.
  b.form([[-31, 30], [-30, 37], [-15, 37], [-14, 30]], rock, { side: 3, under: 0, hatch: 0, sharp: true })
  b.form(oval(-22.6, 46, 12, 12), mix(P.cream, P.rose, 0.25), { side: 4, under: 0, hatch: 2.4 })
  const inner = oval(-22.6, 46, 8.2, 8.2)
  if (awake) {
    b.form(inner, red, { side: 0, under: 0, hatch: 0, line: 0.8 }, () => {
      for (const a of [30, 150, 270]) { const r = (a * Math.PI) / 180; b.line([[-22.6, 46], [-22.6 + Math.cos(r) * 9, 46 + Math.sin(r) * 9]], 1.1, P.bone) }
    })
    b.form(oval(-22.6, 46, 2, 2), P.gold, { side: 0, under: 0, hatch: 0, line: 0.7 })
  } else {
    b.cut(inner)
    b.line([...inner, ...inner.slice(0, 2)], 0.8)
  }
  // A crooked house at the other end, a room on each ledge.
  b.line([[30, 42], [31, 50]], 2.2, P.terracotta)
  for (const [x, y, wide, color] of [[27, 31, 11, P.gold], [28.6, 19.5, 11, P.turquoise], [26.6, 8, 11.6, P.rose]] as const) {
    b.form([[x - wide / 2, y], [x - wide / 2 + 0.8, y + 11.6], [x + wide / 2 + 0.6, y + 11], [x + wide / 2, y]], dye(color), { side: 2.6, under: 0, hatch: 2.4, sharp: true }, () => hole(b, x - 1, y + 2.4, 3, 4))
  }
  // Each ledge steps back from the one below it, and none of them is straight.
  const ledges: ReadonlyArray<readonly [y: number, points: readonly Point[]]> = [
    [22, [[-33, 20], [-31, 33], [-14, 34], [2, 32.6], [21, 33], [22, 20]]],
    [11, [[-37, 9], [-35, 21], [-20, 22.4], [-6, 21], [8, 22], [22, 21.4], [23, 9]]],
    [0, [[-39, 0], [-37, 10], [-24, 11], [-8, 9.6], [10, 10.8], [24, 9.8], [36, 8], [38, 0]]],
  ]
  for (const [y, points] of ledges) {
    b.form(points, rock, { side: 4, under: 0, hatch: 2.7, slant: 80, sharp: true }, () => {
      b.flat([[-40, y + 8], [40, y + 8], [40, y + 14], [-40, y + 14]], mix(rock, P.bone, 0.5), true)
      for (const x of y === 22 ? [-22, -7, 8] : [-27, -12, 4]) b.flat(oval(x, y + 3.4, 2.3, 2.7), mix(P.night, P.plum, 0.4))
    })
    // The gutter, and what lies in it.
    b.line([[-34 + y * 0.12, y + 9], [-12, y + 9.6], [6, y + 8.8], [20, y + 9.2]], awake ? 2.3 : 0.8, awake ? WATER : INK)
    // Each family leans its third beside the pot.
    if (!awake) b.form([[12, y + 10], [12, y + 10], [11.4, y + 16], [16, y + 19.6], [20.4, y + 17.6], [20.4, y + 17.6], [16.4, y + 10]], red, { side: 1.4, under: 0, hatch: 0, line: 0.75 })
  }
  if (awake) {
    for (const [x, y] of [[18.6, 20], [-33, 9]] as const) b.form([[x - 1.8, y + 11.4], [x - 1.8, y - 1], [x + 1.8, y - 1], [x + 1.8, y + 11.4]], WATER, { side: 0, under: 0, hatch: 0, line: 0.7, sharp: true })
    b.line([[-12, 40], [4, 35], [22, 41]], 0.7)
    for (const [x, y, color] of [[-7, 38.2, P.gold], [2, 35.6, P.bone], [11, 36.8, P.azure]] as const) b.form([[x - 2.4, y], [x - 2.6, y - 7], [x + 2.4, y - 7], [x + 2.4, y]], color, { side: 0, under: 0, hatch: 0, line: 0.6, sharp: true })
    moss(b, [[-22, 11.4], [9, 11], [-10, 22.6], [27, 9]], 3.4)
  }
}
