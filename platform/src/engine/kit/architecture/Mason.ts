import * as THREE from 'three'
import { bake } from '@/engine/kit/bake'
import type { LocalSolid } from '@/engine/kit/prop'
import { ink, type InkOptions } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import type { Point } from './forms'

/** How a surface is drawn. Colour is kept apart, so pieces of any colour share one draw call. */
export type Finish = Pick<InkOptions, 'pattern' | 'scale' | 'hatch' | 'line' | 'glow' | 'side' | 'flow'>

/** Where a piece goes: position, turn around y, then tilt around x and z. */
interface Spot {
  at?: Point
  yaw?: number
  pitch?: number
  roll?: number
  scale?: number | Point
  /** Pieces that lie flat or shine cast no shadow. */
  flat?: boolean
}

/** Surfaces the whole kit is made of. */
export const FINISH = {
  plain: {},
  earth: { pattern: 'plaster', scale: 1, hatch: 0.8 },
  /** Undersides and interiors: calm in the shade. */
  vault: { hatch: 0.28 },
  ashlar: { pattern: 'stone', scale: 0.62, hatch: 0.85 },
  blocks: { pattern: 'stone', scale: 0.95, hatch: 0.85 },
  bricks: { pattern: 'brick', scale: 0.42, hatch: 0.85 },
  paving: { pattern: 'stone', scale: 0.8, hatch: 0.6, line: 0.85 },
  /** Wide floors with much let into them: light contours, or the far side would close up to black. */
  floor: { pattern: 'stone', scale: 0.8, hatch: 0.6, line: 0.4 },
  /** Great dark slabs: hardly any hatching, or the shade would turn black. */
  monolith: { hatch: 0.35 },
  /** Pale stone let into a floor. */
  inlay: { hatch: 0.6, line: 0.4 },
  /** Small relief seen from close by. */
  carving: { hatch: 0.35, line: 0.3 },
  bone: { pattern: 'bone', scale: 0.7, hatch: 0.8 },
  /** Steps and other forms with many edges close together: thin contours within, or they would close up to black from afar. Towards the ground and the neighbours the contour stays full. */
  fine: { hatch: 0.6, line: 0.55 },
  planks: { pattern: 'plank', scale: 0.26 },
  cloth: { pattern: 'cloth', scale: 0.4, side: THREE.DoubleSide },
  lamp: { glow: 1 },
  water: { pattern: 'water', scale: 0.55, line: 0.9 },
  fall: { pattern: 'fall', scale: 0.5, line: 0.9 },
} as const satisfies Record<string, Finish>

/** The ink material behind a finish; colours come from the pieces themselves. */
export function finishMaterial(finish: Finish): THREE.ShaderMaterial {
  return ink({ ...finish, vertexColors: true, local: true })
}

/**
 * The ink tells colours apart in ninths. A channel that lies exactly on such a step would
 * flicker between two contours once it is interpolated, so it is moved a hair aside.
 */
function settle(channel: number): number {
  const step = Math.round(channel * 9)
  return Math.abs(channel * 9 - step) < 0.02 ? (step - 0.02) / 9 : channel
}

/** A colour for vertices or instances, safe from that flicker. */
export function settled(color: string): THREE.Color {
  const c = paint(color)
  return c.setRGB(settle(c.r), settle(c.g), settle(c.b), THREE.LinearSRGBColorSpace)
}

/** Gives a geometry a colour of its own without touching the original. */
export function dyed(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'part']) {
    const attribute = geometry.getAttribute(name)
    if (attribute) out.setAttribute(name, attribute)
  }
  out.setIndex(geometry.getIndex())
  const c = paint(color)
  const count = geometry.getAttribute('position').count
  const own = geometry.getAttribute('color') as THREE.BufferAttribute | undefined
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    colors[i * 3] = settle(c.r * (own ? own.getX(i) : 1))
    colors[i * 3 + 1] = settle(c.g * (own ? own.getY(i) : 1))
    colors[i * 3 + 2] = settle(c.b * (own ? own.getZ(i) : 1))
  }
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return out
}

/**
 * Where a solid begins that people can get under. A head that meets an underside pushes the
 * whole body aside, so a low one counts as a wall and a higher one leaves room for a jump.
 */
export function underside(y: number): number {
  return y < 2.3 ? -2 : Math.max(y, 2.95)
}

/**
 * Sets pieces one after another and remembers what they block. `raise` then collapses
 * them into one drawing per finish.
 */
export class Mason {
  readonly solids: LocalSolid[] = []
  private readonly yard = new THREE.Group()

  /** Sets a piece. */
  set(geometry: THREE.BufferGeometry, color: string, finish: Finish = FINISH.plain, spot: Spot = {}): void {
    const mesh = new THREE.Mesh(dyed(geometry, color), finishMaterial(finish))
    const { at, yaw = 0, pitch = 0, roll = 0, scale = 1, flat = false } = spot
    if (at) mesh.position.set(...at)
    mesh.rotation.set(pitch, yaw, roll, 'YXZ')
    if (typeof scale === 'number') mesh.scale.setScalar(scale)
    else mesh.scale.set(...scale)
    if (flat) mesh.userData['noShadow'] = true
    this.yard.add(mesh)
  }

  /** Sets everything another mason has prepared: moved, turned and, for ruins, leaning by [pitch, roll]. */
  annex(other: Mason, at: Point = [0, 0, 0], yaw = 0, [pitch, roll]: readonly [number, number] = [0, 0]): void {
    other.yard.position.set(...at)
    other.yard.rotation.set(pitch, yaw, roll, 'YXZ')
    this.yard.add(other.yard)
    const c = Math.cos(yaw)
    const s = Math.sin(yaw)
    for (const solid of other.solids) {
      // A leaning solid has to be right where people meet it: on its top, or at the height of their chest.
      const bottom = Math.max(0, solid.bottom ?? 0)
      const middle = (bottom + solid.top) / 2
      const met = solid.walkable ? solid.top : bottom < 1 ? Math.min(1.1, middle) : middle
      const x = solid.x - Math.sin(roll) * met
      const z = solid.z + Math.sin(pitch) * met
      this.solids.push({
        ...solid,
        x: at[0] + x * c + z * s,
        z: at[2] - x * s + z * c,
        yaw: (solid.yaw ?? 0) + yaw,
        top: solid.top + at[1],
        ...(solid.bottom !== undefined ? { bottom: solid.bottom + at[1] } : {}),
        ...(solid.relief ? { relief: (u: number, v: number) => at[1] + (solid.relief?.(u, v) ?? 0) } : {}),
      })
    }
  }

  /** Blocks an upright cylinder; `relief` gives a top that is not level its shape. */
  post(x: number, z: number, radius: number, top: number, extra: Pick<LocalSolid, 'bottom' | 'walkable' | 'relief'> = {}): void {
    this.solids.push({ x, z, radius, top, ...extra })
  }

  /** Blocks an upright box, given by half extents. */
  crate(x: number, z: number, half: readonly [number, number], top: number, extra: Pick<LocalSolid, 'bottom' | 'walkable' | 'yaw' | 'relief'> = {}): void {
    this.solids.push({ x, z, half, top, ...extra })
  }

  /** Blocks a box with rounded corners without leaving air to bump into. */
  mass(x: number, z: number, halfX: number, halfZ: number, corner: number, top: number, extra: Pick<LocalSolid, 'bottom' | 'walkable'> = {}): void {
    const r = Math.min(corner, halfX, halfZ)
    if (halfX - r > 0.05) this.crate(x, z, [halfX - r, halfZ], top, extra)
    if (halfZ - r > 0.05) this.crate(x, z, [halfX, halfZ - r], top, extra)
    for (const sx of [1, -1]) for (const sz of [1, -1]) this.post(x + sx * (halfX - r), z + sz * (halfZ - r), r, top, extra)
  }

  /** Blocks part of a ring wall with a row of boxes. */
  curb(radius: number, thickness: number, from: number, to: number, top: number, extra: Pick<LocalSolid, 'bottom' | 'walkable'> & { count?: number; at?: readonly [number, number] } = {}): void {
    const { count = Math.max(1, Math.ceil(((to - from) * radius) / 1.9)), at = [0, 0], ...rest } = extra
    const sector = (to - from) / count
    const halfLength = Math.tan(sector / 2) * (radius + thickness / 2)
    for (let i = 0; i < count; i++) {
      const a = from + sector * (i + 0.5)
      this.solids.push({ x: at[0] + Math.sin(a) * radius, z: at[1] + Math.cos(a) * radius, half: [halfLength, thickness / 2], yaw: a, top, ...rest })
    }
  }

  /** One mesh per finish, ready to be placed. */
  raise(name: string): THREE.Group {
    this.yard.name = name
    return bake(this.yard, { name })
  }
}
