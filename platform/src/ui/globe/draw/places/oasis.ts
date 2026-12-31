import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { oval } from '../../brush'
import { PAINT as P, SHINE, WATER } from '../../palette'
import { DUST, dyed, moss, type PlaceDrawing } from './kit'

/** Four rows of melons in a ring round an old tree, each a moon older than the next, and a plait on which hangs what was left over. */
export const oasis: PlaceDrawing = (b, awake) => {
  const dye = dyed(awake)
  const stone = mix(P.cream, P.sand, 0.3)
  const melon = mix(P.gold, P.leaf, 0.3)
  b.form(oval(0, 5, 39, 14.6, 0, 360, 26), stone, { side: 7, under: 0, hatch: 2.6 })
  b.form(oval(0, 10, 39, 14.6, 0, 360, 26), mix(stone, P.terracotta, 0.22), { side: 0, under: 0, hatch: 0 })
  // Inside the ring one stands lower, among the stools.
  b.form(oval(0, 10.6, 23.6, 8, 0, 360, 22), mix(stone, P.terracotta, 0.45), { side: 0, under: 0, hatch: 0, line: 0.85 }, () => b.flat(oval(0, 7.8, 23.6, 8), mix(P.cream, P.bone, 0.4)))
  const row = (from: number, age: number): void => {
    for (let k = 0; k < 5; k++) {
      const a = ((from + k * 16) * Math.PI) / 180
      const [x, y] = [Math.cos(a) * 31.4, 10.4 + Math.sin(a) * 11.4]
      if (!awake || age === 0) b.hairs([oval(x, y + 0.6, 2.2, 1.2, 180, 360, 5)], 0.7)
      else if (age === 3) b.form(oval(x, y + 1.6, 2.9, 2.5, 0, 360, 10), melon, { side: 1.1, under: 0, hatch: 0, line: 0.7 })
      else b.form(oval(x, y + 1, 3, 2.1, 0, 360, 9).map(([px, py], i): Point => [px, py + (i % 2 ? 0.9 : -0.3)]), age === 2 ? P.moss : P.leaf, { side: 1, under: 0, hatch: 0, line: 0.65 })
      if (awake && age === 2) b.dots([[x - 0.6, y + 1.8]], 1, P.lemon)
    }
  }
  row(13, 1)
  row(103, 2)
  // An umbrella as wide as the court, and one long bough to the middle.
  b.bar([[-9, 13], [-6, 24], [-9, 33], [-6, 42]], (t) => 6 - 2.4 * t, P.bark, { side: 2 }, (across) => b.hairs([across(0.3), across(0.55)], 0.5))
  b.line([[-7, 34], [2, 39], [11, 40]], 2.4, P.bark)
  b.form([[-29, 40], [-26, 47], [-14, 54], [4, 55], [19, 50], [25, 42], [16, 43], [8, 40], [-2, 43], [-12, 39], [-20, 42]], dye(P.moss), { side: 7, under: 3, hatch: 2.6, slant: 20 })
  // Short, nobody reaches it. Long enough, everybody does.
  const n = awake ? 6 : 3
  b.line([[11, 40], [11, 38 - n * 3.7]], 1, P.bark)
  if (awake) {
    b.form([[7.6, 6], [14.4, 6], [16, -1], [18, -11], [9, -11], [8.6, -1]], WATER, { side: 0, under: 0, hatch: 0, line: 0.7 }, () => b.hairs([[[11, 3], [11.4, -4]], [[13.6, -2], [14.4, -9]]], 0.8, SHINE))
    b.pool(11, 8.4, 7.6, 3.2, true)
  } else for (const [i, [x, lean]] of ([[10, 0], [12, 0.8], [10.6, -0.6]] as const).entries()) b.form([[x - 3, 5.4 + i * 4.4], [x - 2.4 + lean, 9.4 + i * 4.4], [x + 2.8 + lean, 9.4 + i * 4.4], [x + 3, 5.4 + i * 4.4]], mix(P.wood, DUST, 0.3), { side: 1.4, under: 0, hatch: 0, line: 0.75, sharp: true })
  for (let k = 0; k < n; k++) b.form(oval(11 + (k % 2 ? 1.1 : -1.1), 37 - k * 3.7, 2.7, 2.4, 0, 360, 10), awake ? melon : mix(melon, DUST, 0.3), { side: 1, under: 0, hatch: 0, line: 0.75 })
  row(193, 3)
  row(290, 0)
  if (awake) moss(b, [[-33, 0.6], [-22, -5.6], [30, -1.6]], 3.4)
}
