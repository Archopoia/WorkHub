import { PAINT } from '@/engine/kit/paint'
import { dropDoor, dropLamp } from './fittings'
import { blend, limb, type Point } from './forms'
import type { Mason } from './Mason'
import { pod, type StyleColors } from './motifs'
import { YARD } from './yard'

/** Where the rooms stand: x, y, z, radius, height, direction of the window, chimney. */
const ROOMS: ReadonlyArray<readonly [number, number, number, number, number, number | undefined, boolean]> = [
  [0, 0, -4.6, 3.5, 5.6, undefined, false],
  [-5.4, 0, -5.4, 3.0, 5.2, -0.25, false],
  [5.3, 0, -5.2, 3.2, 6.4, 0.3, false],
  [-9.8, 0, -3.2, 2.2, 3.7, -0.5, true],
  [9.7, 0, -3.0, 2.0, 3.2, 0.45, false],
  [-8.8, 0, -8.8, 2.7, 5.4, -1.2, false],
  [8.8, 0, -8.6, 2.8, 5.2, 1.2, true],
  [-3.0, 0, -11.2, 3.4, 7.0, -2.7, false],
  [3.4, 0, -11.4, 3.5, 7.2, 2.8, false],
  [-2.9, 4.3, -6.9, 2.6, 4.5, -0.2, false],
  [2.7, 4.8, -7.2, 2.8, 4.9, 0.15, true],
  [-6.7, 4.0, -7.3, 2.1, 3.9, -0.6, true],
  [7.0, 4.6, -7.4, 2.0, 3.7, 0.7, false],
  [-0.7, 8.4, -8.6, 2.3, 4.4, 0, true],
  [3.6, 8.9, -9.2, 1.5, 2.8, 0.8, false],
  [3.1, 0, -0.7, 1.15, 1.9, 0.35, true],
  [-7.6, 0, -0.9, 1.35, 2.2, 0.1, false],
  [5.1, 0, -0.6, 0.8, 1.2, undefined, false],
]

/** A House that never stops growing: rooms of raised earth heaped on one another, chimneys smoking on top, one long horn holding a lamp over the court. */
export function clusterHouse(m: Mason, colors: StyleColors, seed: number): Point {
  const { main, second, accent } = colors
  const earths = [main, blend(main, PAINT.bone, 0.42), blend(main, PAINT.gold, 0.38), blend(main, PAINT.rose, 0.5)]
  for (const [i, [x, y, z, r, tall, window, chimney]] of ROOMS.entries()) {
    const wobble = 1 + 0.05 * Math.sin(seed * 1.7 + i * 2.3)
    pod(m, [x, y, z], r, tall * wobble, { body: earths[(i * 3 + seed) % 4] as string, cap: i % 5 === 2 ? second : accent, trim: second, window, lit: i % 3 !== 1, chimney, seed: i + seed })
    if (y === 0) m.post(x, z, r * 1.02, tall)
  }
  m.crate(0, -8.4, [6.4, 3.4], 8)

  const face = -4.6 + 3.5
  dropDoor(m, [0, YARD.level, face - 0.02], 0, { width: 1.6, height: 2.7, trim: second, leaf: accent, depth: 0.75 })
  for (const s of [1, -1]) dropLamp(m, [s * 1.5, 2.5, face + 0.05], 0.4, second, true)

  // The horn grows out of the heap and bends over the basin.
  const horn: Point[] = [[-6.0, 2, -9.8], [-7.6, 8.6, -9], [-7.0, 13.4, -5.6], [-4.2, 15.6, -0.4], [-0.6, 14.4, 5.2]]
  m.set(limb(horn, [1.6, 1.2, 0.78, 0.4, 0.09], { sides: 14, steps: 28, joints: 7, tints: [second, blend(second, main, 0.22)] }), '#ffffff')
  const tip = horn[4] as Point
  m.set(limb([[tip[0], tip[1] + 0.05, tip[2]], [tip[0], tip[1] - 2.6, tip[2]]], [0.04, 0.04], { sides: 5, steps: 2 }), PAINT.bark)
  dropLamp(m, [tip[0], tip[1] - 2.55, tip[2]], 1.15, accent, true)
  return [0, YARD.level, face + 1.2]
}
