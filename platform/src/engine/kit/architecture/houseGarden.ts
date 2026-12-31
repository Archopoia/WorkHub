import { PAINT } from '@/engine/kit/paint'
import { basin, dropDoor, dropLamp, eyeWindow, pool } from './fittings'
import { blend, limb, polar, revolve, type Point } from './forms'
import { FINISH, type Mason } from './Mason'
import { lily, type StyleColors } from './motifs'
import { green, shrub, vine } from './planting'
import { YARD } from './yard'

/** Middle of the hall. */
const Z = -5.6

/** A House under leaves: planted bowls on stems grow through a round hall with a meadow for a roof, and water steps down from bowl to bowl. */
export function gardenHouse(m: Mason, colors: StyleColors, seed: number, water: Mason): Point {
  const { main, second, accent } = colors
  const pale = blend(main, PAINT.bone, 0.45)
  const wall = 5.1
  const at: Point = [0, 0, Z]
  const lobed = (a: number): number => 1 - 0.03 * Math.cos(a * 7)
  m.set(revolve([[wall + 0.3, -1.4], [wall + 0.2, 0.1], [wall, 1.4], [wall - 0.1, 3.5]], { sides: 44, shape: lobed }), main, FINISH.earth, { at })
  m.set(revolve([[wall - 0.3, 2.9], [wall + 1.0, 3.25], [wall + 1.15, 3.55], [wall + 0.7, 3.85]], { sides: 44, shape: lobed, gores: 22, tints: [second, blend(second, main, 0.35)] }), '#ffffff', FINISH.plain, { at })
  m.set(revolve([[wall + 0.8, 3.75], [wall * 0.8, 4.75], [wall * 0.4, 5.35], [0, 5.5]], { sides: 32, shape: lobed, angle: 1 }), PAINT.leaf, FINISH.plain, { at })
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + 0.5
    const [x, , z] = polar(wall * (0.62 + 0.2 * Math.sin(k * 2.2)), a)
    shrub(m, [x, 4.5, Z + z], 0.75 + 0.3 * Math.abs(Math.sin(k * 1.7)), k % 3 === 1 ? accent : green(k), k + seed)
  }
  for (let k = 0; k < 8; k++) {
    const a = (k < 4 ? 0.42 : -0.42) + (k < 4 ? 1 : -1) * (k % 4) * 0.42
    const [x, , z] = polar(wall + 1.08, a)
    vine(m, [x, 3.6, Z + z], 0.7 + 0.5 * Math.abs(Math.sin(k * 2.3)), green(k), k + 1)
  }
  for (const a of [0.55, -0.55, 1.15, -1.15]) {
    const [x, , z] = polar(wall + 0.12, a)
    eyeWindow(m, [x, 1.9, Z + z], a, { radius: 0.46, trim: pale, lit: Math.abs(a) < 1, pitch: -0.05 })
  }
  dropDoor(m, [0, YARD.level, Z + wall], 0, { width: 1.5, height: 2.7, trim: pale, leaf: PAINT.jade, depth: 0.7 })
  for (const s of [1, -1]) dropLamp(m, [s * 1.55, 2.75, Z + wall + 0.75], 0.36, accent, true)
  m.post(0, Z, wall + 0.1, 5)

  // Bowls at every height; the tallest stems come up through the meadow.
  const bowls = [
    { x: 1.3, z: Z - 1.6, h: 15.5, r: 4.7, tree: 6 },
    { x: -5.8, z: Z + 0.5, h: 10.4, r: 3.9, tree: 0 },
    { x: -9.0, z: Z + 4.6, h: 5.9, r: 2.7, tree: 0 },
    { x: 7.0, z: Z - 0.6, h: 8.2, r: 3.6, tree: 4.4 },
    { x: 10.4, z: Z + 3.6, h: 4.6, r: 2.2, tree: 0 },
    { x: -4.4, z: Z - 6.4, h: 12.4, r: 3.0, tree: 4 },
  ]
  for (const [i, b] of bowls.entries()) lily(m, [b.x, 0, b.z], b.h, b.r, i % 2 ? { main: pale, second, accent } : colors, { seed: seed + i * 3, tree: b.tree, vines: 2 + (i % 2) })

  // The cascade: over three lips into a pond beside the forecourt.
  const pond: Point = [-7.7, 0, 1.6]
  const leaps = [
    { from: [-2.85, 15.75, Z - 0.35], to: [-3.9, 10.9, Z - 0.1] },
    { from: [-7.95, 10.65, Z + 3.75], to: [-8.35, 6.4, Z + 4.4] },
    { from: [-8.1, 6.15, Z + 7.1], to: [pond[0], 0.4, pond[2] + 0.1] },
  ] as const
  for (const { from, to } of leaps) {
    const [dx, dz] = [to[0] - from[0], to[2] - from[2]]
    const l = Math.hypot(dx, dz)
    const [ux, uz] = [dx / l, dz / l]
    const side: Point = [-uz, 0, ux]
    const inward: Point = [from[0] - ux * 0.8, from[1] - 0.06, from[2] - uz * 0.8]
    m.set(limb([inward, [from[0], from[1] - 0.12, from[2]], [from[0] + ux * 0.35, from[1] - 0.24, from[2] + uz * 0.35]], [0.2, 0.17], { sides: 8, steps: 4, side, flat: 3.1 }), second)
    water.set(limb([[inward[0], from[1] + 0.06, inward[2]], [from[0] + ux * 0.3, from[1] + 0.02, from[2] + uz * 0.3], [from[0] + dx * 0.75, from[1] - 1.1, from[2] + dz * 0.75], [to[0], (from[1] + to[1]) / 2, to[2]], [to[0], to[1], to[2]]], [0.12, 0.13, 0.17, 0.2], { sides: 10, steps: 14, side, flat: 2.8 }), PAINT.turquoise, FINISH.fall, { flat: true })
  }
  basin(m, pond, { radius: 1.25, height: 0.42, body: pale, trim: PAINT.jade, lobes: 5, sides: 30 })
  water.set(pool(1.22, 5, 30), PAINT.turquoise, FINISH.water, { at: [pond[0], 0.32, pond[2]], flat: true })
  for (let k = 0; k < 6; k++) {
    const p = polar(wall + 1.7 + 0.5 * Math.sin(k * 2), 1.2 + k * 0.62)
    const size = 0.62 + 0.25 * Math.abs(Math.sin(k * 1.3))
    shrub(m, [p[0], 0, Z + p[2]], size, k % 4 === 2 ? accent : green(k + 2), k)
    m.post(p[0], Z + p[2], size * 0.8, size)
  }
  return [0, YARD.level, Z + wall + 1]
}
