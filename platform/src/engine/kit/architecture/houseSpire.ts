import { PAINT } from '@/engine/kit/paint'
import { turned } from '@/engine/kit/shapes'
import { arcade, round, surround, type Opening } from './arches'
import { collar, dropDoor, dropLamp, eyeWindow } from './fittings'
import { blend, limb, polar, revolve, ring, sepal, smoothProfile, TAU, type Point } from './forms'
import { FINISH, Mason } from './Mason'
import { needle, type StyleColors } from './motifs'
import { YARD } from './yard'

/** Middle of the hall. */
const Z = -6.6

/** A House of needles: they grow out of a bud of stone leaves, and the tallest carries a star in its eye. */
export function spireHouse(m: Mason, colors: StyleColors, seed: number): Point {
  const { main, second, accent } = colors
  const pale = blend(main, PAINT.bone, 0.5)
  const deep = blend(second, main, 0.18)

  // The hall is a bud: three rows of leaves around a round room.
  const wall = 4.2
  m.set(revolve([[wall, -1.4], [wall, 4.4], [wall - 0.6, 6.2]], { sides: 32 }), deep, FINISH.plain, { at: [0, 0, Z] })
  const outer = smoothProfile([[4.75, -1.2], [5.35, 0.6], [5.75, 2.4], [5.5, 4.4], [4.9, 6.1]], 9)
  const middle = smoothProfile([[4.2, 1], [4.8, 3], [4.9, 5], [4.35, 7], [3.35, 9]], 8)
  const inner = smoothProfile([[3.4, 4], [3.6, 6], [3.3, 8.4], [2.6, 10.4], [1.7, 12.2]], 8)
  const leaves = 9
  for (let k = 0; k < leaves; k++) {
    const a = (k / leaves) * TAU
    if (k > 0) m.set(sepal(outer, { spread: 0.4, thickness: 0.26 }), k % 2 ? main : pale, FINISH.plain, { at: [0, 0, Z], yaw: a })
    m.set(sepal(middle, { spread: 0.39, thickness: 0.24 }), k % 2 ? second : deep, FINISH.plain, { at: [0, 0, Z], yaw: a + TAU / leaves / 2 })
    if (k < 7) m.set(sepal(inner, { spread: 0.5, thickness: 0.22 }), k % 2 ? pale : main, FINISH.plain, { at: [0, 0, Z], yaw: (k / 7) * TAU })
  }
  const door: Point = [0, YARD.level, Z + wall + 0.7]
  const porch: Opening = { at: 0, width: 2.5, spring: 2.1, rise: 2.4 }
  m.set(surround(porch, { border: 0.5, depth: 1.7, off: -1.3, detail: 14, tints: [accent, blend(accent, PAINT.bone, 0.4)] }), '#ffffff', FINISH.plain, { at: [0, 0, Z + wall + 1.1] })
  dropDoor(m, door, 0, { width: 1.4, height: 2.7, trim: pale, leaf: PAINT.crimson, depth: 0.3 })
  m.post(0, Z, wall + 0.3, 9)
  m.curb(5.4, 0.8, 0.3, TAU - 0.3, 5, { at: [0, Z] })

  // The great needle: a gallery at half height, an eye near the top.
  const top = 31
  const eye = { low: 19.6, high: 26.4, half: 1.55 }
  const shaft = smoothProfile([[2.6, 6], [1.75, 10], [1.3, 14], [1.02, 17], [0.95, eye.low + 0.3]], 14)
  m.set(revolve(shaft, { sides: 24, gores: 8, shape: (a, t) => 1 - 0.07 * (1 - t) * Math.pow(Math.abs(Math.cos(a * 4)), 3), tints: [main, pale], angle: 0.7 }), '#ffffff', FINISH.plain, { at: [0, 0, Z] })
  for (const s of [1, -1]) {
    const y = (t: number): number => eye.low + (eye.high - eye.low) * t
    m.set(limb([[s * 0.42, y(-0.03), Z], [s * eye.half * 0.86, y(0.24), Z], [s * eye.half, y(0.5), Z], [s * eye.half * 0.7, y(0.8), Z], [s * 0.16, y(1.03), Z]], [0.58, 0.42, 0.36, 0.3], { sides: 10, steps: 18, side: [0, 0, 1], flat: 1.35 }), s === 1 ? main : pale)
  }
  m.set(revolve([[0.5, eye.high - 0.35], [0.36, eye.high + 1.2], [0.1, top - 0.4], [0, top]], { sides: 14, angle: 0.9 }), main, FINISH.plain, { at: [0, 0, Z] })
  m.set(collar(0.95, 0.22, 0.6, 22), second, FINISH.plain, { at: [0, eye.low + 0.05, Z] })
  m.set(collar(0.44, 0.14, 0.42, 16), second, FINISH.plain, { at: [0, eye.high + 0.1, Z] })
  const middleOfEye = eye.low + (eye.high - eye.low) * 0.47
  m.set(turned([[0.001, -0.42], [0.6, -0.3], [0.94, 0], [0.6, 0.3], [0.001, 0.42]], 24, 0.9), PAINT.lemon, FINISH.lamp, { at: [0, middleOfEye, Z], pitch: Math.PI / 2, flat: true })
  m.set(revolve([[0.9, -0.14], [1.1, -0.12], [1.1, 0.12], [0.9, 0.14]], { sides: 28 }), accent, FINISH.plain, { at: [0, middleOfEye, Z], pitch: Math.PI / 2 })
  for (const s of [1, -1]) m.set(limb([[s * 1.05, middleOfEye, Z], [s * eye.half, middleOfEye, Z]], [0.07, 0.07], { sides: 6, steps: 2 }), accent)
  const gallery = 14.6
  m.set(revolve([[1.1, gallery - 1.4], [1.7, gallery - 0.5], [2.35, gallery], [2.45, gallery + 0.2], [1, gallery + 0.2]], { sides: 28 }), second, FINISH.plain, { at: [0, 0, Z] })
  const arches = 8
  const cage = 2.05
  m.set(
    arcade({ length: TAU * cage, height: gallery + 2.5, foot: gallery + 0.15, thickness: 0.22, course: round(cage), closed: true, step: 1, detail: 6, openings: Array.from({ length: arches }, (_, k) => ({ at: ((k + 0.5) / arches - 0.5) * TAU * cage, width: 1.05, spring: gallery + 1.1, rise: 1, sill: gallery + 0.75 })) }),
    pale,
    FINISH.plain,
    { at: [0, 0, Z] },
  )
  m.set(revolve([[0.9, gallery + 2.4], [2.62, gallery + 2.5], [2.6, gallery + 2.72], [1.6, gallery + 2.95], [0.95, gallery + 3.5]], { sides: 28 }), second, FINISH.plain, { at: [0, 0, Z] })

  // Its companions lean outwards like reeds.
  const reeds = [
    { a: 0.95, r: 6.3, h: 17.5, w: 1.0 },
    { a: -1.05, r: 6.6, h: 22.5, w: 1.15 },
    { a: 1.85, r: 7.6, h: 12.5, w: 0.85 },
    { a: -1.95, r: 7.4, h: 14.5, w: 0.9 },
    { a: 2.75, r: 6.6, h: 20, w: 1.05 },
    { a: -2.8, r: 7.8, h: 10.5, w: 0.8 },
  ]
  const crowns: Point[] = []
  for (const [i, { a, r, h, w }] of reeds.entries()) {
    const reed = new Mason()
    needle(reed, [0, 0, 0], h, w, i % 2 ? { main: pale, second, accent } : { main: blend(main, second, 0.25), second: pale, accent }, [0.34, 0.66])
    if (i % 2 === 0) eyeWindow(reed, [0, h * 0.5, w * 0.78], 0, { radius: 0.3, trim: accent, lit: true })
    reed.post(0, 0, w * 1.35, h * 0.7)
    const [x, , z] = polar(r, a)
    const lean = 0.045 + 0.02 * ((i + seed) % 3)
    m.annex(reed, [x, 0, Z + z], a, [lean, 0])
    crowns.push([x + Math.sin(a) * Math.sin(lean) * h * 0.45, h * 0.45, Z + z + Math.cos(a) * Math.sin(lean) * h * 0.45])
  }
  // Threads of stone run from the gallery to them.
  for (const i of [0, 1, 4]) {
    const [x, y, z] = crowns[i] as Point
    const from: Point = [Math.sin((reeds[i] as (typeof reeds)[number]).a) * 1.3, gallery - 0.9, Z + Math.cos((reeds[i] as (typeof reeds)[number]).a) * 1.3]
    m.set(limb([from, [(from[0] + x) / 2, (from[1] + y) / 2 + 0.7, (from[2] + z) / 2], [x, y, z]], [0.24, 0.15, 0.22], { sides: 8, steps: 12 }), accent)
  }
  // Two rings keep the feet together, and low lights stand between the leaves.
  m.set(ring({ inner: 5.0, outer: 6.7, bottom: -1.2, top: 0.42, sides: 48, from: 0.42, to: TAU - 0.42 }), blend(main, second, 0.4), FINISH.plain, { at: [0, 0, Z] })
  m.curb(5.85, 1.7, 0.42, TAU - 0.42, 0.42, { at: [0, Z], walkable: true })
  for (const s of [1, -1]) dropLamp(m, [s * 2.35, 0.42, Z + 5.95], 0.7, accent)
  return [0, YARD.level, Z + wall + 1.2]
}
