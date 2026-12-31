import type * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { blend, polar, Skin, type Point } from './forms'

/** Everything that has eight arms points the same way: arm k lies k * 45 degrees clockwise from north (-z), east is +x. */

/** Eight colours to fall back on. */
export const COMPASS_COLORS: readonly string[] = [PAINT.crimson, PAINT.coral, PAINT.gold, PAINT.moss, PAINT.turquoise, PAINT.azure, PAINT.lavender, PAINT.plum]

/** Angle of an arm as `polar` understands it. */
export const bearing = (k: number): number => Math.PI - (k * Math.PI) / 4

/** A point on arm `k`: this far out, this far to its clockwise side, at this height. */
export function onArm(k: number, out: number, aside: number, y: number): Point {
  const a = bearing(k)
  const [x, , z] = polar(out, a)
  const [sx, , sz] = polar(aside, a - Math.PI / 2)
  return [x + sx, y, z + sz]
}

/** Colour of a compass arm; a list shorter than eight starts again. */
export const armColor = (colors: readonly string[], k: number): string => colors[k % Math.max(1, colors.length)] ?? (COMPASS_COLORS[k % 8] as string)

/** A compass needle laid on arm `k` from one radius to another: a low ridge with a light and a dark flank. */
export function pointer(k: number, from: number, to: number, half: number, y: number, height: number, color: string): THREE.BufferGeometry {
  const middle = from + (to - from) * 0.38
  const [inner, outer, left, right] = [onArm(k, from, 0, y), onArm(k, to, 0, y), onArm(k, middle, -half, y), onArm(k, middle, half, y)]
  const ridge = onArm(k, middle, 0, y + height)
  const skin = new Skin()
  skin.tint(blend(color, PAINT.bone, 0.28))
  skin.triangle(left, inner, ridge)
  skin.triangle(outer, left, ridge)
  skin.part = 1
  skin.tint(blend(color, PAINT.navy, 0.12))
  skin.triangle(inner, right, ridge)
  skin.triangle(right, outer, ridge)
  return skin.build(0.05)
}
