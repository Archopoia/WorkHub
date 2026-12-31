import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { curve, INK, oval, type Brush } from '../brush'
import { PAINT, REGIONS, WHITE, type Region } from '../palette'

/**
 * The eight landmarks as they look from far away, drawn after the rocks of the world
 * (src/engine/nature/landmarks.ts). They stand on the line y = 0, a unit is one pixel on a ball of
 * four hundred.
 */
export type Drawing = (b: Brush) => void

const at = (i: number): Region => REGIONS[i] ?? { rock: PAINT.clay, second: PAINT.rose, pale: PAINT.bone, grass: PAINT.leaf, deep: PAINT.jade, crown: PAINT.leaf, palm: PAINT.jade, flower: PAINT.rose }

/** Stones that lie about at the foot of something big. */
function rubble(b: Brush, places: ReadonlyArray<readonly [x: number, y: number, size: number]>, color: string): void {
  for (const [x, y, r] of places) b.form([[x - r, y], [x - r * 0.8, y + r * 0.8], [x + r * 0.1, y + r * 1.05], [x + r * 0.9, y + r * 0.6], [x + r, y]], color, { side: r * 0.7, under: 0, hatch: 0, line: 0.8 })
}

/** Two horns of stone that seem to hold the great moon. */
const cradle: Drawing = (b) => {
  const { rock, pale } = at(0)
  const band = mix(rock, PAINT.plum, 0.28)
  const horn = (line: readonly Point[], width: (t: number) => number, rings: ReadonlyArray<readonly [number, number]>, tip: number): void =>
    b.bar(line, width, rock, { side: 6, hatch: 3.2, slant: 20, deep: 0.4 }, (across) => {
      if (tip < 1) b.flat([...across(tip, 0.3), ...[...across(1, 0)].reverse()], pale)
      for (const [from, to] of rings) b.flat([...across(from), ...[...across(to)].reverse()], band, true)
      b.hairs([0.08, 0.2, 0.33, 0.47, 0.58, 0.71, 0.83].filter((t) => t < tip).map((t) => curve(across(t), false)), 0.6)
    })
  horn([[-37, -4], [-38, 4], [-54, 20], [-56, 46], [-48, 67]], (t) => 25 - 10 * t, [[0.24, 0.32], [0.66, 0.72]], 1)
  b.line([[-55, 63], [-51, 67], [-47, 65], [-43, 70]], 0.8)
  horn([[37, -4], [39, 6], [62, 28], [62, 72], [38, 106]], (t) => 27 * (1 - t) ** 0.62 + 1.2, [[0.18, 0.25], [0.42, 0.47], [0.62, 0.66]], 0.8)
  rubble(b, [[-17, -1, 4], [-8, -1, 2.4], [6, -1, 5], [13, -2, 2.6], [-66, -1, 3], [66, -1, 4]], rock)
}

/** Six giant stones, one on top of the other. */
const cairn: Drawing = (b) => {
  const { rock, second } = at(1)
  const stones: ReadonlyArray<readonly [x: number, y: number, rx: number, ry: number, tilt: number, color: string]> = [
    [0, 8, 23, 8.5, 0.02, second],
    [2, 21.5, 15, 6.4, -0.06, rock],
    [-1.5, 33, 20, 6.2, 0.05, PAINT.cream],
    [2, 44, 12.5, 5.8, -0.05, second],
    [0, 54.5, 16, 5.4, 0.07, rock],
  ]
  for (const [x, y, rx, ry, tilt, color] of stones) {
    const edge = oval(x, y, rx, ry, 0, 360, 14).map(([px, py], i): Point => [px + (i % 3 ? 0 : 1.2), py + (px - x) * tilt + (i % 4 ? 0 : -0.7)])
    b.form(edge, color, { side: rx * 0.36, under: 2.2, hatch: 2.6, slant: 8 }, () => b.hairs([[[x - rx * 0.7, y + ry * 0.2], [x - rx * 0.1, y + ry * 0.34], [x + rx * 0.3, y + ry * 0.26]], [[x - rx * 0.5, y - ry * 0.25], [x, y - ry * 0.16]]], 0.5))
  }
  b.form(oval(-1, 64, 6.5, 5), PAINT.coral, { side: 3.5, under: 1, hatch: 0 })
  b.line([[-1, 68], [-0.6, 84]], 0.8)
  b.form([[-0.6, 84], [-0.6, 84], [8, 82.4], [13, 80], [13, 80], [6, 78.6], [-0.6, 78], [-0.6, 78]], PAINT.crimson, { side: 0, under: 0, hatch: 0, line: 0.8 })
  rubble(b, [[-28, -1, 3.4], [27, -1, 4.4], [33, -2, 2.2]], rock)
}

/** A wall of rock with a perfectly round hole full of sky. */
const window: Drawing = (b) => {
  const { rock, second, pale } = at(2)
  b.form([[-72, 0], [-70, 11], [-64, 13], [-62, 20], [-46, 21], [-42, 9], [-42, 0]], second, { side: 8, under: 2, hatch: 3, slant: 8, sharp: true })
  b.form([[46, 0], [47, 13], [53, 16], [66, 15], [68, 8], [73, 6], [73, 0]], second, { side: 9, under: 2, hatch: 3, slant: 8, sharp: true })
  const wall: Point[] = [[-56, 0], [-54, 17], [-47, 21], [-45, 33], [-34, 36], [-30, 46], [-19, 49], [-15, 56], [6, 58.5], [18, 55], [22, 48], [35, 44], [38, 32], [47, 29], [50, 15], [56, 11], [57, 0]]
  b.form(wall, rock, { side: 11, under: 2.5, hatch: 3, slant: 8, sharp: true }, () => {
    b.flat([[-58, 0], [-58, 9], [-20, 7], [20, 10], [60, 6], [60, 0]], mix(rock, PAINT.lavender, 0.3))
    b.hairs([
      [[-46, 26], [-38, 27.5], [-30, 26.5]], [[-52, 13], [-40, 14], [-34, 13]], [[-33, 40], [-25, 41.5], [-16, 40.5]], [[24, 38], [32, 39]],
      [[27, 22], [36, 23.5], [46, 22]], [[-12, 52.5], [0, 54], [10, 53]], [[-30, 8], [-22, 9]], [[26, 11], [38, 12.5]], [[-40, 6], [-30, 6.6]],
    ], 0.6)
    b.dots([[-26, 32], [-22, 31], [30, 30], [33, 29], [-44, 8], [40, 17], [-8, 49]], 0.5)
  })
  b.form(oval(0, 27, 20.5, 20.5, 0, 360, 26), pale, { side: 3, under: 0, hatch: 0, line: 0.7 }, () => b.hairs(Array.from({ length: 13 }, (_, i): Point[] => { const a = (i * Math.PI * 2) / 13 + 0.2; return [[Math.cos(a) * 14, 27 + Math.sin(a) * 14], [Math.cos(a) * 21, 27 + Math.sin(a) * 21]] }), 0.45))
  b.form(oval(0, 27, 15, 15, 0, 360, 24), mix(rock, PAINT.plum, 0.5), { side: 0, under: 0, hatch: 0 })
  b.cut(oval(2, 25.8, 13, 13, 0, 360, 24))
  b.line([...oval(2, 25.8, 13, 13, 60, 250, 16)], 0.5)
}

/** The bones of a sea creature, from when there was a sea. */
const swimmer: Drawing = (b) => {
  const bone = mix(PAINT.bone, '#ffffff', 0.35)
  const far = mix(PAINT.bone, PAINT.mauve, 0.25)
  const spine = (t: number): Point => [-30 + 92 * t, 10 + 34 * Math.sin(Math.PI * (0.2 + 0.8 * t)) ** 0.8 * (1 - 0.12 * t) - 9 * t]
  const ribs = Array.from({ length: 9 }, (_, i) => 0.06 + i * 0.094)
  // The ribs of the far side first.
  for (const t of ribs) {
    const [x, y] = spine(t)
    b.bar([[x + 2, y], [x + 7, y * 0.9], [x + 9, y * 0.45], [x + 6, 1]], (s) => 2.4 - 1.2 * s, far, { side: 0, line: 0.6 })
  }
  b.bar(Array.from({ length: 12 }, (_, i) => spine(i / 11)), (t) => 5.6 - 4 * t, bone, { side: 0, under: 2, line: 0.9 })
  for (const t of ribs) {
    const [x, y] = spine(t)
    b.form([[x - 1.8, y + 2], [x - 1.8, y + 2], [x + 1.4, y + 9.5 - 3 * t], [x + 1.4, y + 9.5 - 3 * t], [x + 2.4, y + 1.6], [x + 2.4, y + 1.6]], bone, { side: 1.4, under: 0, hatch: 0, line: 0.7 })
    b.bar([[x, y], [x - 8, y * 0.86], [x - 10, y * 0.42], [x - 5, 0]], (s) => 3.6 - 1.8 * s, bone, { side: 1.4, line: 0.8 })
  }
  // Skull with a beak, resting on the sand.
  b.form([[-76, 3], [-76, 3], [-60, 13], [-47, 24], [-34, 24], [-27, 15], [-30, 5], [-42, 2], [-58, 3.5]], bone, { side: 3, under: 4, hatch: 2.6, slant: 20 }, () => {
    b.hairs([[[-72, 4.6], [-58, 8.5], [-46, 9.5]], [[-37, 22], [-35, 14], [-38, 6]]], 0.6)
  })
  b.form([[-68, 0.6], [-68, 0.6], [-52, 4], [-38, 4], [-32, 1], [-40, -1.5], [-56, -1]], far, { side: 0, under: 1.4, hatch: 0, line: 0.8 })
  b.form(oval(-43, 15.6, 3.8, 3.8), INK, { side: 0, under: 0, hatch: 0 })
  b.bar([[60, 6], [68, 4], [74, 0]], (s) => 2.6 - 1.6 * s, bone, { side: 0, line: 0.7 })
  b.dots([[-20, -1], [30, -1.4], [44, -0.8], [-64, -3]], 0.6)
}

/** Tall pillars with tilted hats, all listening the same way. */
const choir: Drawing = (b) => {
  const { rock, second, pale } = at(4)
  const pillar = (x: number, foot: number, high: number, thick: number, hat: number, color: string): void => {
    const top: Point = [x + high * 0.045, foot + high]
    b.bar([[x, foot], [x - 0.6, foot + high * 0.5], top], (t) => thick * (1.25 - 0.45 * t), color, { side: thick * 0.45, hatch: 2.6, slant: 10 }, (across) => {
      for (const [from, to] of [[0.22, 0.3], [0.56, 0.61], [0.82, 0.86]] as const) b.flat([...across(from), ...[...across(to)].reverse()], pale, true)
      b.hairs([0.14, 0.42, 0.7].map((t) => across(t)), 0.5)
    })
    const tilt = 0.17
    const brim = oval(top[0], top[1] + thick * 0.18, hat, hat * 0.27, 0, 360, 18).map(([px, py]): Point => [px, py + (px - top[0]) * tilt + (py > top[1] ? hat * 0.13 : 0)])
    b.form(brim, mix(color, PAINT.cream, 0.18), { side: hat * 0.25, under: hat * 0.2, hatch: 2.4, slant: 12 })
  }
  pillar(-31, 5, 34, 6, 12, second)
  pillar(17, 6, 46, 7, 13, second)
  pillar(-13, 4, 68, 9, 17, rock)
  pillar(33, 3, 30, 6, 12, rock)
  pillar(3, 1, 52, 8, 15, rock)
  pillar(-41, 0, 24, 5.4, 11, rock)
  pillar(24, -1, 36, 7, 13, second)
  pillar(-22, -1, 42, 7, 14, second)
  rubble(b, [[-8, -2, 3], [11, -2, 2.2], [42, -1, 3.2]], rock)
}

/** A wave that turned to stone the moment before it fell. */
const breaker: Drawing = (b) => {
  const { rock, second } = at(5)
  const pale = mix(rock, PAINT.bone, 0.75)
  // The hollow under the lip: the far wall of the wave, its beds running up and over like the wave itself.
  const hollow: Point[] = [[10, 0], [10, 0], [9, 16], [20, 38], [38, 47], [53, 41], [60, 30], [57, 16], [47, 6], [44, 0], [44, 0]]
  b.form(hollow, mix(rock, PAINT.jade, 0.62), { side: 0, under: 0, hatch: 0 }, () => {
    for (const [i, color] of [mix(second, PAINT.lemon, 0.2), mix(second, PAINT.lemon, 0.6), pale].entries()) {
      const s = 1 - i * 0.27
      b.flat([[47 - 30 * s, -2], [46 - 30 * s, 8 + 6 * s], [44 - 17 * s, 16 + 16 * s], [44, 20 + 17 * s], [48 + 5 * s, 18 + 12 * s], [49 + 4 * s, 8 + 8 * s], [46, -2]], color)
    }
    b.hairs(Array.from({ length: 9 }, (_, i) => { const s = 1.12 - i * 0.12; return curve([[47 - 30 * s, -2], [46 - 30 * s, 8 + 6 * s], [44 - 17 * s, 16 + 16 * s], [44, 20 + 17 * s], [48 + 5 * s, 18 + 12 * s], [49 + 4 * s, 8 + 8 * s], [47, 2]], false) }), 0.5)
  })
  const back: Point[] = [[-66, 0], [-66, 0], [-44, 7], [-24, 22], [-8, 44], [10, 59], [32, 64], [52, 58], [64, 44], [67, 30], [62, 24], [60, 33], [52, 42], [38, 47], [22, 42], [11, 28], [8, 12], [14, 0], [14, 0]]
  b.form(back, rock, { side: 5, under: -3, hatch: 3, slant: 60 }, () => {
    const stripes = [PAINT.jade, pale, second, PAINT.turquoise, pale]
    for (const [i, color] of stripes.entries()) {
      const s = 0.1 + i * 0.18
      const e = s + 0.09
      const flow = (t: number): Point[] => [[-60 + 72 * t, -2], [-38 + 48 * t, 8], [-20 + 30 * t, 24 - 4 * t], [-5 + 18 * t, 44 - 12 * t], [12 + 14 * t, 58 - 15 * t], [33 + 4 * t, 62.5 - 14 * t], [50 + 2 * t, 57 - 13 * t], [62 - 2 * t, 44 - 9 * t], [66 - 4 * t, 30 - 3 * t]]
      b.flat([...curve(flow(s), false), ...curve(flow(e), false).reverse()], color, true)
      b.hairs([curve(flow(s), false), curve(flow(e), false)], 0.5)
    }
  })
  // Fingers of foam at the lip.
  for (const [x, y, dx, dy] of [[66, 31, 3, -9], [62.5, 26, -1, -10], [66.5, 38, 6, -7], [64, 45, 7, -4], [58, 37, -3, -9]] as const) b.form([[x - 2.4, y + 1.5], [x + dx * 0.4 - 2, y + dy * 0.6], [x + dx, y + dy], [x + dx, y + dy], [x + dx * 0.6 + 1.6, y + dy * 0.5], [x + 2.4, y + 2]], WHITE, { side: 0, under: 0, hatch: 0, line: 0.7 })
  rubble(b, [[46, -1, 6], [57, -2, 4], [66, -1, 5], [-52, -2, 3], [74, -2, 2.4]], rock)
}

/** Seven steps up to a gate that opens on nothing. */
const stairs: Drawing = (b) => {
  const { rock, second, pale } = at(6)
  const n = 7
  for (let i = n - 1; i >= 0; i--) {
    const [x0, x1] = [-58 + i * 14.5, 60 - i * 1.6]
    const [y0, y1] = [i * 7, (i + 1) * 7]
    const color = i % 2 ? second : rock
    b.form([[x0, y0], [x0 + 0.6, y1 - 0.4], [x0 + 18, y1 + 0.3], [x1 - 1, y1], [x1, y0]], color, { side: 7, under: 1.8, hatch: 2.8, slant: 12, sharp: true }, () => {
      b.flat([[x0, y1 + 1], [x0, y1 - 1.7], [x1, y1 - 1.9], [x1, y1 + 1]], pale, true)
      b.hairs([[[x0 + 9, y0 + 2.4], [x0 + 15, y0 + 2.7]], [[x0 + 24 + i * 3, y0 + 3.6], [x0 + 34 + i * 3, y0 + 3.2]], [[x1 - 20, y0 + 2.2], [x1 - 13, y0 + 2.5]]], 0.5)
    })
  }
  const post = (x: number, high: number): void => b.bar([[x, 48], [x, 48 + high]], 5, rock, { side: 2.4, hatch: 2.4, slant: 8 }, (across) => b.hairs([0.3, 0.66].map((t) => across(t)), 0.5))
  post(35, 19)
  post(49, 17)
  b.form([[28.5, 66], [28, 71.6], [54, 69], [55, 63.6]], PAINT.coral, { side: 5, under: 1.4, hatch: 2.4, slant: 12, sharp: true })
  rubble(b, [[-66, -1, 3], [66, -1, 4], [73, -2, 2.2]], rock)
}

/** A spire twisted like a screw, as if somebody had meant to drill the sky. */
const auger: Drawing = (b) => {
  const { rock, second, pale } = at(7)
  const high = 98
  const half = (y: number): number => 17 * (1 - y / high) ** 0.72 * (1 + 0.11 * Math.sin((y / high) * 27 + 0.6)) + 0.6
  const edge = Array.from({ length: 26 }, (_, i) => (i * high) / 25)
  const outline: Point[] = [...edge.map((y): Point => [-half(y), y]), ...[...edge].reverse().map((y): Point => [half(y), y])]
  b.form(outline, rock, { side: 7, under: 0, hatch: 3, slant: 35 }, () => {
    for (let i = 0; i < 9; i++) {
      const y0 = -16 + i * 14.6
      const swing = (dy: number): Point[] => Array.from({ length: 9 }, (_, k): Point => { const s = k / 8; const y = y0 + dy + 24 * s * (1 - (y0 + 16) / 190); return [(-1 + 2 * s) * (half(Math.max(0, Math.min(high, y))) + 1), y + 2.4 * Math.sin(Math.PI * s)] })
      b.flat([...swing(0), ...swing(6.2 - i * 0.42).reverse()], i % 3 === 1 ? mix(second, PAINT.turquoise, 0.35) : second, true)
      b.hairs([swing(0), swing(6.2 - i * 0.42)], 0.7)
    }
    b.flat([[-6, 88], [6, 90], [4, 104], [-4, 104]], pale)
  })
  rubble(b, [[-22, -1, 4.4], [-13, -3, 3], [15, -2, 3.6], [23, 0, 4.6], [3, -3, 2.4]], rock)
}

/** In the order of the compass, clockwise from north. */
export const LANDMARK_DRAWINGS: readonly Drawing[] = [cradle, cairn, window, swimmer, choir, breaker, stairs, auger]
