import { PAINT } from '@/engine/kit/paint'
import { turned } from '@/engine/kit/shapes'
import { dropDoor, dropLamp, dropWindow } from './fittings'
import { blend, boat, boatPoint, limb, loaf, Skin, stretchOf, type Point } from './forms'
import { FINISH, underside, type Mason } from './Mason'
import type { StyleColors } from './motifs'

/** Middle of the hall. */
const Z = -6.2
/** Height of the deck people live on. */
const DECK = 0.32

/** A House of sailors without a sea: a great hull lies keel up on bent ribs, a sail is set, a skiff hangs ready. */
export function dockHouse(m: Mason, colors: StyleColors, seed: number): Point {
  const { main, second, accent } = colors
  const pale = blend(second, PAINT.bone, 0.32)
  const timber = blend(main, PAINT.bone, 0.3)
  const dark = blend(main, PAINT.bark, 0.6)
  const eave = 5.3
  const shape = { length: 25, beam: 10.4, depth: 5, sheer: 2.1 }
  m.set(boat({ ...shape, strakes: 6, tints: [second, pale], lining: blend(main, PAINT.bone, 0.5), thickness: 0.24 }), '#ffffff', FINISH.plain, { at: [0, eave, Z], pitch: Math.PI })
  const keel = Array.from({ length: 19 }, (_, k): Point => {
    const [x, y] = boatPoint(shape, k / 9 - 1, 0)
    return [x * 1.005, eave - y + 0.06, Z]
  })
  const stem = (s: number): Point[] => [[s * 13.6, eave - 1.7, Z], [s * 14.9, eave - 0.4, Z], [s * 15.5, eave + 1.9, Z], [s * 15.1, eave + 4.3, Z]]
  m.set(limb([...stem(-1).reverse(), ...keel, ...stem(1)], [0.16, 0.42, 0.44, 0.27, 0.24, 0.27, 0.44, 0.42, 0.16], { sides: 8, steps: 64, side: [0, 0, 1], flat: 1.25 }), accent)

  // Bent ribs, a wide bay in the middle of the front.
  const bays = [-9.6, -6.6, -3.6, 3.6, 6.6, 9.6]
  for (const x of bays) {
    for (const s of [1, -1]) {
      const t = x / (shape.length / 2)
      const on = (f: number, off: number): Point => {
        const [, y, z] = boatPoint(shape, t, f)
        return [x, eave - y + off * 0.5, Z + s * (z + off)]
      }
      const [, low, wide] = on(1, 0)
      const foot = Math.abs(wide - Z) + 0.55
      const path = [[x, -1.2, Z + s * foot], [x, low * 0.45, Z + s * (foot + 0.42)], on(1, 0.16), on(0.74, 0.12), on(0.5, 0.05)] as const
      m.set(limb(path, [0.4, 0.33, 0.26, 0.15], { sides: 8, steps: 16, side: [1, 0, 0], flat: 1.15 }), main)
      if (s === 1) m.set(limb(stretchOf(path, 0.27, 0.32), [0.45], { sides: 8, steps: 2, side: [1, 0, 0], flat: 1.15 }), accent)
      m.post(x, Z + s * (foot + 0.3), 0.42, eave)
    }
  }
  m.crate(0, Z, [8.6, 3.6], eave + 3.6, { bottom: eave + 0.2 })

  // Deck and cabin under the hull.
  m.set(loaf(11.4, 5.2, 1.4, [[0.1, -1.2], [0, DECK - 0.14], [0, DECK]]), blend(main, PAINT.sand, 0.3), { ...FINISH.planks, hatch: 0.6 }, { at: [0, 0, Z + 0.4], flat: true })
  m.crate(0, Z + 0.4, [11.4, 5.1], DECK, { walkable: true })
  const front = Z - 0.6
  m.set(loaf(8.4, 2, 0.9, [[0, -0.5], [0, eave + 1.2]]), timber, { ...FINISH.planks, scale: 0.5, hatch: 0.45 }, { at: [0, 0, front - 2] })
  m.crate(0, front - 2, [8.4, 2], eave)
  dropDoor(m, [0, DECK, front], 0, { width: 1.6, height: 2.8, trim: accent, leaf: PAINT.navy, depth: 0.4 })
  for (const x of [-6, -3.3, 3.3, 6]) dropWindow(m, [x, DECK + 1.0, front], 0, { width: 0.95, height: 1.9, trim: pale, lit: (Math.round(x) + seed) % 2 === 0 })
  for (const x of [-3.6, 3.6]) dropLamp(m, [x * 0.55, eave - 0.05, Z + 4.35], 0.62, accent, true)

  // The mast carries a slanting yard and its sail.
  const foot: Point = [9.6, 0, Z + 7.6]
  const head: Point = [10.6, 22, Z + 6.6]
  m.set(limb([[foot[0], -1.5, foot[2]], [(foot[0] + head[0]) / 2, 11, (foot[2] + head[2]) / 2], head], [0.46, 0.34, 0.16], { sides: 12, steps: 14 }), main)
  m.set(turned([[0.7, -0.6], [0.66, 0.5], [0.5, 0.7], [0, 0.72]], 16), accent, FINISH.plain, { at: foot })
  m.set(turned([[0.18, 0], [0.34, 0.2], [0.2, 0.5], [0, 0.95]], 12), accent, FINISH.plain, { at: [head[0], head[1] - 0.1, head[2]] })
  m.post(foot[0], foot[2], 0.6, 20)
  const low: Point = [1.6, 7.6, Z + 8.2]
  const high: Point = [16.4, 23.4, Z + 6.7]
  m.set(limb([low, [8.9, 15.7, Z + 7.75], high], [0.12, 0.22, 0.09], { sides: 8, steps: 12 }), dark)
  const sheet: Point = [15.4, 6.2, Z + 9.6]
  const panels = 7
  const cloth = new Skin()
  const rows = 7
  const at = (i: number, j: number): Point => {
    const u = i / (panels * 2)
    const v = j / rows
    const edge: Point = [low[0] + (high[0] - low[0]) * u, low[1] + (high[1] - low[1]) * u, low[2] + (high[2] - low[2]) * u + 0.2]
    const belly = 1.9 * Math.sin(Math.PI * Math.min(1, v * 1.02)) * Math.sin(Math.PI * (0.08 + 0.84 * u))
    return [sheet[0] + (edge[0] - sheet[0]) * v - 0.25 * belly, sheet[1] + (edge[1] - sheet[1]) * v, sheet[2] + (edge[2] - sheet[2]) * v + belly]
  }
  cloth.loft(Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: panels * 2 + 1 }, (_, i) => at(i, j))), { partOf: (i) => Math.floor(i / 2), tints: [blend(accent, PAINT.bone, 0.62), accent] })
  m.set(cloth.build(0.9), '#ffffff', FINISH.cloth)
  /** A taut rope, too thin for a shadow. */
  const rope = (from: Point, to: Point): void => m.set(limb([from, to], [0.04, 0.04], { sides: 5, steps: 2 }), PAINT.bark, FINISH.inlay, { flat: true })
  rope(sheet, [13.2, DECK, Z + 5])
  rope(head, [13.4, DECK, Z - 1])

  // A skiff hangs from a bent davit, high enough to walk under.
  const davit: Point = [-13.4, 0, Z + 7.4]
  const arm: Point[] = [[davit[0], -1.2, davit[2]], [davit[0] - 0.35, 3.4, davit[2]], [davit[0] + 0.6, 5.7, davit[2]], [davit[0] + 2.8, 6.3, davit[2]], [davit[0] + 4.2, 5.7, davit[2]]]
  m.set(limb(arm, [0.42, 0.33, 0.27, 0.2, 0.13], { sides: 10, steps: 22, side: [0, 0, 1], flat: 1.1 }), main)
  m.set(limb(stretchOf(arm, 0.2, 0.24), [0.5], { sides: 10, steps: 2, side: [0, 0, 1], flat: 1.1 }), accent)
  m.post(davit[0] - 0.1, davit[2], 0.5, 5.4)
  const skiff: Point = [davit[0] + 4.1, 3.2, davit[2]]
  const swing = 0.32
  m.set(boat({ length: 5.4, beam: 1.7, depth: 0.85, sheer: 0.6, strakes: 3, tints: [accent, blend(accent, PAINT.bone, 0.45)], lining: main, thickness: 0.09 }), '#ffffff', FINISH.plain, { at: skiff, yaw: swing, roll: 0.04 })
  for (const s of [1, -1]) rope([davit[0] + 4.15, 5.72, davit[2]], [skiff[0] + Math.cos(swing) * s * 1.8, skiff[1] + 0.2, skiff[2] - Math.sin(swing) * s * 1.8])
  m.crate(skiff[0], skiff[2], [2.6, 0.8], skiff[1] + 0.55, { bottom: underside(skiff[1] - 0.85), yaw: swing })
  return [0, DECK, front + 1.1]
}
