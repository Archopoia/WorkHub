import { PAINT } from '@/engine/kit/paint'
import { blend, revolve, type Point, type Profile } from './forms'
import { FINISH, type Mason } from './Mason'
import { shrub } from './planting'

/** Water jars, the thing every household here owns: standing, lying about, or built into walls. */

/** Outlines of a jar one metre high: body up to the shoulder, then shoulder, neck and lip. */
const SHAPES: ReadonlyArray<{ belly: Profile; shoulder: Profile }> = [
  { belly: [[0, -0.02], [0.13, -0.02], [0.17, 0.02], [0.33, 0.26], [0.375, 0.48]], shoulder: [[0.34, 0.47], [0.385, 0.47], [0.33, 0.66], [0.17, 0.8], [0.14, 0.87], [0.22, 0.97], [0.17, 1]] },
  { belly: [[0, -0.02], [0.16, -0.02], [0.2, 0.02], [0.4, 0.3], [0.44, 0.5]], shoulder: [[0.4, 0.49], [0.45, 0.49], [0.4, 0.68], [0.25, 0.82], [0.23, 0.88], [0.31, 0.97], [0.26, 1]] },
  { belly: [[0, -0.02], [0.09, -0.02], [0.12, 0.02], [0.24, 0.32], [0.27, 0.56]], shoulder: [[0.24, 0.55], [0.28, 0.55], [0.22, 0.72], [0.1, 0.82], [0.09, 0.9], [0.17, 0.98], [0.13, 1]] },
]

interface JarLook {
  /** Which outline: 0 slender, 1 stout, 2 a bottle. */
  shape: number
  color: string
  /** Colour from the shoulder up. */
  glaze: string
  yaw?: number
  /** Leaning or lying: [pitch, roll]. */
  tilt?: readonly [number, number]
}

/** A jar of the given height on its foot. */
export function jar(m: Mason, at: Point, height: number, { shape, color, glaze, yaw = 0, tilt = [0, 0] }: JarLook): void {
  const { belly, shoulder } = SHAPES[shape % SHAPES.length] as { belly: Profile; shoulder: Profile }
  const spot = { at, yaw, pitch: tilt[0], roll: tilt[1], scale: height }
  m.set(revolve(belly, { sides: 14, angle: 0.8 }), color, FINISH.plain, spot)
  m.set(revolve(shoulder, { sides: 14, angle: 0.8 }), glaze, FINISH.plain, spot)
  const [lip] = shoulder[shoulder.length - 1] as readonly [number, number]
  m.set(revolve([[lip, 1], [0, 0.95]], { sides: 14 }), PAINT.bark, FINISH.monolith, { ...spot, flat: true })
}

/** What shows of a jar that is built into a wall. */
export type JarEnd = 'bottom' | 'mouth' | 'lid' | 'plant'

/** The end of a jar of radius `r` that lies in a wall and looks along `yaw`, leaning back by `slope`. */
export function jarEnd(m: Mason, at: Point, r: number, end: JarEnd, color: string, { yaw, slope }: { yaw: number; slope: number }): void {
  const spot = { at, yaw, pitch: Math.PI / 2 - slope, scale: r }
  if (end === 'bottom') {
    m.set(revolve([[1, -0.3], [1, 0.06], [0.82, 0.34], [0.5, 0.5], [0.44, 0.6], [0, 0.62]], { sides: 12, bands: [3], angle: 0.8 }), color, FINISH.plain, spot)
    return
  }
  m.set(revolve([[0.86, -0.3], [0.86, 0.1], [1, 0.3], [0.94, 0.42], [0.72, 0.36], [0.66, 0]], { sides: 12, angle: 0.8 }), color, FINISH.plain, spot)
  if (end === 'lid') m.set(revolve([[0.74, 0.3], [0.6, 0.48], [0.2, 0.56], [0.16, 0.7], [0, 0.74]], { sides: 12, angle: 0.8 }), PAINT.turquoise, FINISH.plain, spot)
  else m.set(revolve([[0.7, 0.06], [0, 0.02]], { sides: 12 }), blend(PAINT.bark, PAINT.night, 0.35), FINISH.monolith, { ...spot, flat: true })
  if (end !== 'plant') return
  const [x, y, z] = at
  for (const [side, low, out, size] of [[0.05, 0.35, 0.35, 0.72], [-0.4, 0.95, 0.5, 0.5], [0.45, 0.8, 0.5, 0.42]] as const) {
    shrub(m, [x + (Math.cos(yaw) * side + Math.sin(yaw) * out) * r, y - low * r, z + (Math.cos(yaw) * out - Math.sin(yaw) * side) * r], r * size, side < 0 ? PAINT.leaf : PAINT.moss, x * 3 + yaw + side)
  }
}
