import type { FrontId } from '@/hiring/model'
import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { curve, INK, oval, type Brush } from '../brush'
import { PAINT as P, SHINE, WHITE } from '../palette'

/**
 * The twelve fronts a House can have, each with its spring in front and its flag above, both in the
 * colour of the House. What the work is about hangs, stands or lies outside.
 */
type FrontDrawing = (b: Brush, color: string) => void

const WALL = mix(P.cream, P.bone, 0.35)
const LAMP = '#ffe692'

/** The spring: a round basin the water comes up in and runs over. */
function spring(b: Brush, x: number, y: number, rx: number): void {
  b.pool(x, y, rx, rx * 0.36, true, mix(P.clay, P.cream, 0.5))
  b.line([[x, y + 0.4], [x - 0.5, y + 6], [x - 2.6, y + 7.4], [x - 4, y + 4.4]], 0.9, SHINE)
  b.line([[x, y + 0.4], [x + 0.5, y + 6.6], [x + 2.8, y + 8], [x + 4.4, y + 4.6]], 0.9, SHINE)
}

/** A flag on its pole. It says whose House this is before one can read the name. */
function flag(b: Brush, x: number, foot: number, top: number, color: string): void {
  b.line([[x, foot], [x, top + 1.4]], 0.9)
  b.form([[x, top], [x, top], [x + 7, top + 0.6], [x + 14, top - 2.2], [x + 19, top - 1.4], [x + 19, top - 1.4], [x + 16, top - 5], [x + 18.6, top - 8.6], [x + 18.6, top - 8.6], [x + 12, top - 9], [x + 6, top - 7], [x, top - 7.6], [x, top - 7.6]], color, { side: 0, under: 2.4, hatch: 0, line: 0.85 })
}

/** The door of the desert, shaped like a drop of water. */
function door(b: Brush, x: number, y: number, wide: number, high: number, color = INK): void {
  b.flat([[x - wide / 2, y], [x - wide / 2, y], [x - wide / 2, y + high * 0.66], [x, y + high * 1.14], [x + wide / 2, y + high * 0.66], [x + wide / 2, y], [x + wide / 2, y]], color)
}

const house = (b: Brush, x0: number, x1: number, high: number, color: string, inside?: () => void, foot = 0): void =>
  b.form([[x0, foot], [x0 + 0.7, foot + high], [x1 - 0.7, foot + high], [x1, foot]], color, { side: (x1 - x0) * 0.24, under: 0, hatch: 2.5, sharp: true }, inside)

const dome = (b: Brush, x: number, y: number, r: number, high: number, color: string, seams = true): void =>
  b.form([[x - r, y], [x - r, y], ...oval(x, y, r, high, 172, 8, 8), [x + r, y], [x + r, y]], color, { side: r * 0.5, under: 0, hatch: 2.4, slant: 62 }, () => { if (seams) b.hairs([curve([[x - r * 0.45, y], [x - r * 0.4, y + high * 0.6], [x, y + high]], false), curve([[x + r * 0.35, y], [x + r * 0.3, y + high * 0.6], [x, y + high]], false)], 0.5) })

/** Cloth stretched over a stall, striped, with a scalloped edge. */
function awning(b: Brush, x0: number, x1: number, y: number, deep: number, color: string): void {
  const n = Math.max(3, Math.round((x1 - x0) / 4))
  const w = (x1 - x0) / n
  b.form([[x0 + 1.4, y + deep], [x0, y], ...Array.from({ length: n }, (_, i): Point[] => [[x0 + w * (i + 0.5), y - 1.6], [x0 + w * (i + 1), y]]).flat(), [x1 - 1.4, y + deep]], color, { side: 0, under: 0, hatch: 0, line: 0.85, sharp: true }, () => {
    for (let i = 1; i < n; i += 2) b.flat([[x0 + 1.4 + ((x1 - x0 - 2.8) * i) / n, y + deep], [x0 + w * i, y - 2], [x0 + w * (i + 1), y - 2], [x0 + 1.4 + ((x1 - x0 - 2.8) * (i + 1)) / n, y + deep]], P.bone, true)
  })
}

/** Looms under the open sky, punched pattern boards, skeins that dry. */
const loom: FrontDrawing = (b, color) => {
  house(b, -25, -3, 17, WALL, () => door(b, -17, 0, 5.4, 8, P.navy))
  dome(b, -14, 17, 9.6, 10, P.turquoise)
  flag(b, -14, 26, 47, color)
  for (const x of [1, 21]) b.bar([[x, 0], [x, 30]], 2.4, P.wood, { side: 1, line: 0.85 })
  b.form([[2.4, 5], [2.4, 27], [19.6, 27], [19.6, 5]], P.bone, { side: 0, under: 0, hatch: 0, line: 0.7, sharp: true }, () => {
    b.flat([[2, 4], [2, 15], [20, 15], [20, 4]], color, true)
    b.flat([[2, 7], [2, 9.4], [20, 9.4], [20, 7]], P.gold, true)
    b.flat([[2, 11.4], [2, 12.8], [20, 12.8], [20, 11.4]], P.navy, true)
    b.hairs(Array.from({ length: 6 }, (_, i): Point[] => [[4.6 + i * 2.7, 15], [4.6 + i * 2.7, 27]]), 0.45)
  })
  b.bar([[-0.6, 28.6], [22.6, 28.6]], 2.2, P.wood, { side: 0, line: 0.85 })
  b.line([[22, 27], [27, 25.4], [32, 26.6]], 0.6)
  for (const [x, c] of [[25, P.coral], [29.4, P.gold]] as const) b.form(oval(x, 20.6, 1.7, 5), c, { side: 1, under: 0, hatch: 0, line: 0.7 })
  b.line([[32, 0], [32, 27]], 0.9)
  spring(b, -4, -3, 9)
}

/** Instruments that float in bowls, and a shutter open in the roof. */
const observatory: FrontDrawing = (b, color) => {
  house(b, -20, 14, 15, WALL, () => {
    door(b, -3, 0, 6, 9, P.navy)
    for (const x of [-14, 8]) b.flat(oval(x, 8.6, 2.2, 2.2), LAMP)
  })
  dome(b, -3, 15, 16, 17, P.azure, false)
  b.form([[-9, 15], [-9, 15], [-8.4, 26], [-4, 32.6], [-4, 32.6], [1, 32], [1, 32], [-1, 25], [-0.6, 15], [-0.6, 15]], P.night, { side: 0, under: 0, hatch: 0, line: 0.8 })
  b.bar([[-4, 21], [6, 40]], 4, P.gold, { side: 1.4 }, (across) => b.hairs([0.25, 0.62].map((t) => across(t)), 0.7))
  flag(b, -17, 15, 44, color)
  // A ring that keeps still because it floats.
  b.form([[17, 6], [17, 6], [19, 1], [30, 1], [32, 6], [32, 6]], P.terracotta, { side: 3.4, under: 0, hatch: 0 })
  b.flat([[18, 6.6], [18, 5], [31, 5], [31, 6.6]], P.turquoise, true)
  b.line(oval(24.5, 13.4, 6, 6, -80, 262, 18), 0.9, mix(P.gold, P.bark, 0.35))
  b.line(oval(24.5, 13.4, 2.4, 6, -80, 262, 14), 0.7, mix(P.gold, P.bark, 0.35))
  b.line([[18.4, 11], [30.6, 15.8]], 0.7, P.crimson)
  spring(b, -4, -4, 8.6)
}

/** White awnings, copper basins, linen on the line. */
const infirmary: FrontDrawing = (b, color) => {
  house(b, -21, 11, 18, WHITE, () => {
    for (const x of [-15, 5]) b.flat(oval(x, 12, 2, 2.4), P.navy)
    door(b, -5, 0, 6, 9, mix(P.sky, P.azure, 0.4))
  })
  dome(b, -5, 18, 9, 9, WHITE)
  b.form([[-24, 18], [-24, 21], [14, 21], [14, 18]], mix(P.clay, P.rose, 0.3), { side: 4, under: 0, hatch: 0, sharp: true })
  awning(b, -20, 10, 10, 4.4, color)
  flag(b, -5, 27, 48, color)
  b.line([[12, 17], [22, 15.4], [32, 17.4]], 0.6)
  b.line([[32, 0], [32, 18]], 0.9)
  for (const [x, w] of [[15.4, 5.4], [22.6, 6.4]] as const) b.form([[x, 16.2], [x + 0.3, 5.4], [x + w * 0.5, 6.6], [x + w, 5], [x + w - 0.2, 16]], '#ffffff', { side: 1.4, under: 0, deep: 0.24, hatch: 0, line: 0.75 })
  for (const x of [15, 24]) b.form([[x - 3.4, 3], [x - 3.4, 3], [x - 2, -0.4], [x + 2, -0.4], [x + 3.4, 3], [x + 3.4, 3]], mix(P.terracotta, P.gold, 0.35), { side: 1.8, under: 0, hatch: 0, line: 0.8 })
  spring(b, -6, -4, 9)
}

/** Crates, a crane, and a skiff at the quay. */
const depot: FrontDrawing = (b, color) => {
  const crate = (x: number, y: number, s: number, c: string): void => b.form([[x, y], [x, y + s], [x + s, y + s], [x + s, y]], c, { side: s * 0.26, under: 0, hatch: 0, line: 0.85, sharp: true }, () => b.hairs([[[x, y + s * 0.5], [x + s, y + s * 0.5]], [[x + s * 0.5, y], [x + s * 0.5, y + s]]], 0.5))
  b.form([[-27, 0], [-27, 0], [-27, 13], [-20, 21], [-10, 21], [-3, 13], [-3, 0], [-3, 0]], WALL, { side: 6, under: 0, hatch: 2.5 }, () => door(b, -15, 0, 10, 10, P.navy))
  b.hairs([curve([[-24, 13], [-18, 18], [-12, 18], [-6, 13]], false)], 0.5)
  flag(b, -15, 21, 44, color)
  crate(1, 0, 9, P.ochre)
  crate(10.4, 0, 9, P.terracotta)
  crate(4.6, 9, 8.4, color)
  crate(20, 0, 7, P.wood)
  b.bar([[26, 7], [23.4, 37]], 2.4, P.wood, { side: 1 })
  b.bar([[25, 27], [22, 39], [4, 36]], 2, P.wood, { side: 0.8, line: 0.85 })
  b.line([[5, 36], [5, 26]], 0.6)
  crate(1.8, 20, 6.4, P.gold)
  b.line([[24, 37], [31, 20], [30, 7]], 0.55)
  spring(b, -14, -4, 9)
}

/** An oven, copper pots, a lamp in every window. */
const inn: FrontDrawing = (b, color) => {
  house(b, -20, 0, 34, mix(P.coral, P.cream, 0.45), () => {
    for (const y of [15, 25]) for (const x of [-15, -6]) door(b, x, y, 3.6, 5, LAMP)
    door(b, -10, 0, 6, 9, P.navy)
  })
  b.form([[-23, 34], [-23, 34], [-17, 43], [-3, 43], [3, 34], [3, 34]], P.turquoise, { side: 6, under: 0, hatch: 2.5 }, () => b.hairs([[[-13, 34], [-13, 43]], [[-6, 34], [-6, 43]]], 0.5))
  b.form([[-22, 21.6], [-22, 23.4], [2, 23.4], [2, 21.6]], P.wood, { side: 3, under: 0, hatch: 0, line: 0.8, sharp: true })
  awning(b, -20, 0, 10.6, 3.6, color)
  flag(b, -10, 43, 60, color)
  dome(b, 14, 0, 11, 14, P.terracotta, false)
  b.form([[17, 12], [17, 21], [21, 21], [21, 10]], P.terracotta, { side: 1.6, under: 0, hatch: 0, sharp: true })
  b.flat([[8, 0], [8, 0], [8, 4], [13, 8], [18, 4], [18, 0], [18, 0]], INK)
  b.flat([[10, 0], [10, 0], [11, 3], [13, 5.6], [15, 3], [16, 0], [16, 0]], P.gold)
  b.line([[19, 21], [22, 27], [18, 32], [21, 39]], 0.7, P.iron)
  b.line([[25, 12], [33, 12]], 0.7)
  for (const x of [26.6, 31.4]) b.form(oval(x, 8, 2, 2.6), mix(P.terracotta, P.gold, 0.4), { side: 1, under: 0, hatch: 0, line: 0.75 })
  spring(b, 0, -4.4, 8.6)
}

/** Scaffolds round an arch that is half built, and a plumb line. */
const yard: FrontDrawing = (b, color) => {
  const stone = mix(P.cream, P.rose, 0.2)
  b.form([[-22, 0], [-22, 16], [-20, 26], [-13, 33.6], [-4, 36], [-4, 36], [-3.6, 28], [-3.6, 28], [-10, 25], [-13.6, 19], [-14, 14], [-14, 0]], stone, { side: 3.4, under: 0, hatch: 2.5 }, () => b.hairs([[[-23, 6], [-13, 6]], [[-23, 12], [-13, 12]], [[-22, 18.6], [-13, 17]], [[-19, 27.4], [-11.6, 22]], [[-11, 35], [-8.6, 26]]], 0.5))
  b.form([[12, 0], [12, 17], [20, 17], [20, 0]], stone, { side: 3, under: 0, hatch: 2.5, sharp: true }, () => b.hairs([[[11, 6], [21, 6]], [[11, 12], [21, 12]]], 0.5))
  b.line([[-26, 13], [3, 27]], 0.75)
  b.line([[24, 13], [3, 27]], 0.75)
  for (const x of [-26, 3, 24]) b.bar([[x, 0], [x + 0.4, 41]], 1.8, P.wood, { side: 0, line: 0.7 })
  for (const y of [13, 27]) b.bar([[-29, y], [27, y + 0.8]], 2, P.wood, { side: 0, line: 0.7 })
  b.line([[-1, 36], [-1, 8]], 0.5)
  b.form([[-2.6, 8], [-1, 9.6], [0.6, 8], [-1, 3], [-1, 3]], P.gold, { side: 1, under: 0, hatch: 0, line: 0.8 })
  flag(b, 3.4, 41, 53, color)
  b.form([[22, 28], [23, 33], [29, 33], [28, 28]], color, { side: 1.6, under: 0, hatch: 0, line: 0.8, sharp: true })
  spring(b, 0, -3.6, 8.4)
}

/** Bellows, a chimney, and a hammer that a water wheel lifts. */
const forge: FrontDrawing = (b, color) => {
  b.form([[-3, 14], [-1.4, 42], [6, 42], [7.6, 14]], P.terracotta, { side: 3, under: 0, hatch: 2.4, sharp: true }, () => b.hairs([[[-2, 22], [7, 22]], [[-2, 30], [6, 30]], [[-1, 37], [6, 37]]], 0.5))
  b.form([[-3, 41], [-3, 44.4], [7.6, 44.4], [7.6, 41]], P.bark, { side: 2, under: 0, hatch: 0, sharp: true })
  b.line([[2, 46], [6, 51], [1, 56], [5, 62]], 0.8, P.iron)
  house(b, -25, 9, 17, mix(P.clay, P.cream, 0.4), () => {
    b.flat([[-20, 0], [-20, 0], [-20, 7], [-13.4, 12.6], [-7, 7], [-7, 0], [-7, 0]], INK)
    b.flat([[-17.4, 0], [-17.4, 0], [-16.4, 4.6], [-13.4, 8.4], [-10.4, 4.6], [-9.6, 0], [-9.6, 0]], P.coral)
    b.flat([[-15.6, 0], [-15.6, 0], [-13.4, 5], [-11.4, 0], [-11.4, 0]], LAMP)
  })
  b.form([[-28, 16], [-22, 26], [5, 26], [12, 16]], P.slate, { side: 7, under: 0, hatch: 2.5, sharp: true }, () => b.hairs([[[-16, 16], [-13, 26]], [[-6, 16], [-5, 26]], [[4, 16], [2, 26]]], 0.5))
  flag(b, -18, 25, 47, color)
  const [cx, cy] = [21, 9]
  b.form(oval(cx, cy, 10.6, 10.6, 0, 360, 24), P.wood, { side: 3, under: 0, hatch: 0 })
  b.form(oval(cx, cy, 7, 7), mix(P.wood, P.bark, 0.5), { side: 0, under: 0, hatch: 0, line: 0.7 }, () => b.hairs([0, 45, 90, 135].map((a): Point[] => { const r = (a * Math.PI) / 180; return [[cx - Math.cos(r) * 7, cy - Math.sin(r) * 7], [cx + Math.cos(r) * 7, cy + Math.sin(r) * 7]] }), 0.8, P.sand))
  b.form(oval(cx, cy, 2, 2), color, { side: 0, under: 0, hatch: 0, line: 0.7 })
  spring(b, -2, -4.4, 8.6)
}

/** Benches in the shade, a slate, a clock that runs on water. */
const school: FrontDrawing = (b, color) => {
  b.bar([[-18, 0], [-17, 14], [-13, 24]], (t) => 4 - 1.6 * t, P.bark, { side: 1.4 })
  b.line([[-17, 13], [-23, 22]], 1.2, P.bark)
  for (const [x, y, rx, ry] of [[-22, 25, 11, 5], [-7, 28, 12, 5.6], [-15, 33, 11, 5]] as const) b.form(oval(x, y, rx, ry, 0, 360, 15).map(([px, py], i): Point => [px, py + (i % 2 ? 0.9 : -0.4)]), mix(P.leaf, P.moss, 0.3), { side: 3, under: 2.6, hatch: 2.4, slant: 0 })
  for (const [x, y] of [[-26, 3], [-13, 1]] as const) b.form([[x, y], [x, y + 1.8], [x + 10, y + 1.8], [x + 10, y]], P.wood, { side: 0, under: 0, hatch: 0, line: 0.8, sharp: true })
  b.form([[-4, 6], [-3.4, 15], [6.6, 15], [6, 6]], P.slate, { side: 0, under: 0, hatch: 0, sharp: true }, () => b.hairs([[[-1.6, 12.4], [3.6, 12.4]], [[-1.6, 10], [2, 10]]], 0.7, P.bone))
  b.line([[-2.6, 6], [-4, 0]], 0.9)
  b.line([[4.6, 6], [6, 0]], 0.9)
  b.form([[12, 0], [13, 34], [25, 34], [26, 0]], WALL, { side: 3.4, under: 0, hatch: 2.5, sharp: true }, () => door(b, 19, 0, 5, 8, P.navy))
  b.form(oval(19, 26, 5, 5), WHITE, { side: 0, under: 0, hatch: 0, line: 0.85 }, () => b.flat([[13, 20], [13, 25], [25, 25], [25, 20]], P.turquoise, true))
  b.line([[19, 26], [21.6, 28.6]], 0.8)
  b.form([[10.6, 34], [10.6, 34], [14, 38.6], [19, 45], [19, 45], [24, 38.6], [27.4, 34], [27.4, 34]], color, { side: 4, under: 0, hatch: 0 })
  flag(b, 19, 45, 58, color)
  spring(b, 3, -5, 8.4)
}

/** Shelves up to the roof, ladders on rails, and a cool draught. */
const archive: FrontDrawing = (b, color) => {
  house(b, -22, 16, 38, mix(P.lavender, P.bone, 0.5), () => {
    for (let k = 0; k < 4; k++) {
      const y = 9.6 + k * 7
      b.flat([[-18, y], [-18, y + 5.4], [12, y + 5.4], [12, y]], P.night, true)
      for (let i = 0; i < 11; i++) {
        const x = -17.4 + i * 2.7
        if ((i * 7 + k * 5) % 6 === 0) continue
        b.flat([[x, y], [x, y + 3.4 + ((i * 3 + k) % 3) * 0.7], [x + 2, y + 3.4 + ((i * 3 + k) % 3) * 0.7], [x + 2, y]], [P.coral, P.bone, P.gold, P.turquoise, P.rose][(i + k * 2) % 5] ?? P.bone, true)
      }
    }
    door(b, -3, 0, 6, 7.4, INK)
  })
  b.form([[-25, 38], [-25, 41], [19, 41], [19, 38]], P.mauve, { side: 4, under: 0, hatch: 0, sharp: true })
  b.form([[-20, 41], [-20, 41], [-3, 49], [14, 41], [14, 41]], mix(P.lavender, P.bone, 0.3), { side: 6, under: 0, hatch: 2.4 })
  flag(b, -3, 47, 62, color)
  b.line([[21, 0], [13, 34]], 0.9)
  b.line([[25, 0], [16.4, 35]], 0.9)
  b.hairs(Array.from({ length: 7 }, (_, i): Point[] => { const t = (i + 0.6) / 7.6; return [[21 - 8 * t, 34 * t], [25 - 8.6 * t, 35 * t]] }), 0.7)
  spring(b, -5, -4, 8.6)
}

/** Awnings, a pair of scales, and stools on both sides of the counter. */
const market: FrontDrawing = (b, color) => {
  const stall = (x: number, wide: number, high: number, c: string, goods: readonly string[]): void => {
    for (const s of [0.6, wide - 0.6]) b.bar([[x + s, 0], [x + s, high]], 1.7, P.wood, { side: 0, line: 0.6 })
    b.form([[x + 0.6, 0], [x + 0.6, 7], [x + wide - 0.6, 7], [x + wide - 0.6, 0]], P.wood, { side: 3, under: 0, hatch: 0, sharp: true }, () => b.hairs([[[x, 3.6], [x + wide, 3.6]]], 0.5))
    for (const [i, g] of goods.entries()) b.form(oval(x + 3.4 + i * 4.3, 8.4, 2.3, 2), g, { side: 1, under: 0, hatch: 0, line: 0.7 })
    awning(b, x - 2, x + wide + 2, high - 2, 6, c)
  }
  stall(-7, 20, 27, P.gold, [P.leaf, P.lemon, P.crimson, P.leaf])
  stall(-29, 20, 20, color, [P.coral, P.gold, P.plum, P.coral])
  stall(12, 17, 18, P.jade, [P.azure, P.rose, P.azure])
  flag(b, 3, 31, 48, color)
  b.line([[-19, 23], [-19, 33]], 1)
  b.line([[-27.4, 30], [-19, 32], [-10.6, 34]], 1)
  for (const [x, y] of [[-27.4, 30], [-10.6, 34]] as const) {
    b.line([[x - 3.4, y - 6], [x, y], [x + 3.4, y - 6]], 0.45, INK, true)
    b.form([[x - 4, y - 5.6], [x - 4, y - 5.6], [x - 2, y - 8.4], [x + 2, y - 8.4], [x + 4, y - 5.6], [x + 4, y - 5.6]], P.gold, { side: 1.4, under: 0, hatch: 0, line: 0.7 })
  }
  spring(b, 2, -4.4, 8.8)
}

/** A press shaped like a clam, ink stones, and sheets on their lines. */
const press: FrontDrawing = (b, color) => {
  const shell = (points: Point[], c: string, ribs: Point[][]): void => b.form(points, c, { side: 5, under: 1.6, hatch: 2.5, slant: 70 }, () => b.hairs(ribs.map((r) => curve(r, false)), 0.55))
  shell([[-28, 20], [-28, 20], [-25, 33], [-14, 41], [0, 40], [9, 31], [10, 20], [10, 20], [-4, 23], [-18, 22]], P.coral, [-24, -16, -8, 0, 6].map((x): Point[] => [[-9, 20], [(x * 1.1 - 9) / 2, 32], [x * 1.05 - 1, 42]]))
  b.flat([[-26, 19.6], [-10, 22.4], [9, 19.6], [8, 9], [-25, 9]], INK, true)
  b.form([[-22, 9], [-22, 15], [6, 15], [6, 9]], WHITE, { side: 0, under: 0, hatch: 0, line: 0.7, sharp: true }, () => b.hairs([[[-18, 13], [-4, 13]], [[-18, 11.4], [2, 11.4]]], 0.6))
  shell([[-30, 11], [-30, 11], [-27, 2], [-20, 0], [2, 0], [9, 2], [12, 11], [12, 11], [-9, 8.6]], P.rose, [-24, -14, -4, 5].map((x): Point[] => [[x * 1.1, 10], [x, 5], [x * 0.92, 0]]))
  flag(b, -9, 40, 57, color)
  b.line([[14, 0], [14, 24]], 1)
  b.line([[33, 0], [33, 22]], 1)
  b.line([[14, 23], [23, 20.6], [33, 21.4]], 0.6)
  for (const x of [16, 22, 27.6]) b.form([[x, 21], [x + 0.4, 12], [x + 4.4, 12.4], [x + 4, 20.6]], WHITE, { side: 0, under: 0, hatch: 0, line: 0.7, sharp: true }, () => b.hairs([[[x + 1, 18.4], [x + 3.4, 18.4]], [[x + 1, 16.4], [x + 3, 16.4]], [[x + 1, 14.4], [x + 3.6, 14.4]]], 0.5))
  spring(b, 14, -4, 8.4)
}

/** A round hall with a door to every side. */
const hall: FrontDrawing = (b, color) => {
  b.form([[-26, 0], [-26, 15], [22, 15], [22, 0]], WALL, { side: 9, under: 0, hatch: 2.5, sharp: true }, () => { for (const [x, w] of [[-22, 4], [-13, 6], [-2, 7], [9, 6], [18, 4]] as const) door(b, x, 0, w, 9.4, x === -2 ? P.navy : INK) })
  b.form([[-30, 14], [-30, 14], [-20, 21], [-8, 31], [-2, 42], [-2, 42], [4, 31], [16, 21], [26, 14], [26, 14], [10, 12.4], [-14, 12.4]], color, { side: 8, under: 0, hatch: 2.5, slant: 62 }, () => {
    for (const [x, w] of [[-18, 7], [-3, 9], [12, 7]] as const) b.flat([[-2.4, 42], [x - w / 2, 12], [x + w / 2, 12], [-1.6, 42]], P.bone, true)
  })
  b.form(oval(-2, 43, 2, 2.4), P.gold, { side: 0, under: 0, hatch: 0, line: 0.8 })
  flag(b, -2, 45, 60, color)
  for (const x of [-32, 28]) b.form([[x - 3.6, 0], [x - 3.6, 3], [x + 3.6, 3], [x + 3.6, 0]], P.wood, { side: 1.6, under: 0, hatch: 0, line: 0.8, sharp: true })
  spring(b, -2, -5, 10)
}

/** One drawing for each front a House can choose. */
export const FRONT_DRAWINGS: Readonly<Record<FrontId, FrontDrawing>> = { loom, observatory, infirmary, depot, inn, yard, forge, school, archive, market, press, hall }
