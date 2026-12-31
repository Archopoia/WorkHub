import * as THREE from 'three'
import { ink, type InkOptions } from '@/engine/render/InkMaterial'
import { isSceneLeft } from '@/game/Clockwork'
import type { Haul } from '@/game/hands/Haul'
import type { SceneContext } from '@/game/stage'
import type { Text } from '@/i18n/text'

/** Small things several landscapes are built with. */

/** One painted piece. */
export function piece(geometry: THREE.BufferGeometry, color: string, more: InkOptions = {}): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, ink({ hatch: 0.5, ...more, color }))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

/** Several objects in one group. */
export function group(...parts: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group()
  if (parts.length > 0) g.add(...parts)
  return g
}

/** Moves an object there and returns it. */
export function put<T extends THREE.Object3D>(object: T, x: number, y: number, z: number, yaw = 0): T {
  object.position.set(x, y, z)
  object.rotation.y = yaw
  return object
}

/** A cloth that hangs `drop` metres down from its upper edge, its face along z. */
export function drape(width: number, drop: number, color: string): THREE.Mesh {
  const g = new THREE.PlaneGeometry(width, drop, 10, 4).translate(0, -drop / 2, 0)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * 0.045)
  g.computeVertexNormals()
  return piece(g, color, { pattern: 'cloth', scale: 0.5, side: THREE.DoubleSide, local: true })
}

/** A straight cord between two points that may move. Call it again whenever they have. */
export function cordBetween(color: string, radius = 0.022): { object: THREE.Mesh; span(from: THREE.Vector3, to: THREE.Vector3): void } {
  const object = piece(new THREE.CylinderGeometry(radius, radius, 1, 6).translate(0, 0.5, 0).rotateX(Math.PI / 2), color)
  object.frustumCulled = false
  return {
    object,
    span(from, to) {
      object.position.copy(from)
      object.scale.set(1, 1, Math.max(0.01, from.distanceTo(to)))
      object.lookAt(to)
    },
  }
}

/** A piece of a place seen from its own middle: `out` metres away from the centre along a bearing, `side` metres to the right of whoever looks inwards. */
export interface Frame {
  x: number
  z: number
  /** Bearing from +z towards +x. */
  a: number
}
export function spotOf({ x, z, a }: Frame, out: number, side = 0): [number, number] {
  return [x + Math.sin(a) * out + Math.cos(a) * side, z + Math.cos(a) * out - Math.sin(a) * side]
}

/** Lets something go on beside the story; it ends quietly with the scene. */
export function lets(work: () => Promise<void>): void {
  void work().catch((e: unknown) => {
    if (!isSceneLeft(e)) throw e
  })
}

export interface PullRopeSpec {
  id: string
  says: Text
  /** Where the handle hangs when nothing has been pulled, and the way it comes along. */
  at: readonly [number, number]
  yaw: number
  length: number
  /** The other end of the rope, metres above the ground. */
  from: readonly [number, number, number]
  notches?: readonly number[]
  enabled?(): boolean
  moved?(share: number): void
  /** It has come to rest: 0 slack, 1 hauled in, or a notch in between. */
  arrived?(share: number, mine: boolean): void
}

/** A rope with a wooden handle, hauled by walking backwards: the one way every landscape moves something heavy. */
export function pullRope(ctx: SceneContext, spec: PullRopeSpec): Haul {
  const { at, yaw, length } = spec
  const [bx, bz] = [Math.sin(yaw), Math.cos(yaw)]
  const right = put(new THREE.Object3D(), 0.2, 0, 0)
  const left = put(new THREE.Object3D(), -0.2, 0, 0)
  const handle = group(piece(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8).rotateZ(Math.PI / 2), '#8c6350'), right, left)
  handle.rotation.y = ctx.turn(yaw)
  ctx.add(handle, at[0], at[1], 1.02)
  const cord = cordBetween('#e9c79c')
  ctx.add(cord.object, spec.from[0], spec.from[1], spec.from[2])
  const from = ctx.at(spec.from[0], spec.from[1], spec.from[2])
  return ctx.grip({
    id: spec.id, says: spec.says, right, left, effort: 'pull', value: 0, min: 0, max: length, speed: 1.1, stuff: 'rope', weight: 0.5,
    notches: spec.notches ?? [0, length],
    stance: (v) => ({ x: at[0] + bx * (0.6 + v), z: at[1] + bz * (0.6 + v), yaw }),
    ...(spec.enabled ? { enabled: spec.enabled } : {}),
    moved: (v) => {
      handle.position.copy(ctx.at(at[0] + bx * v, at[1] + bz * v, 1.02))
      cord.span(from, handle.position)
      spec.moved?.(v / length)
    },
    arrived: (v, by) => spec.arrived?.(v / length, by === ctx.player),
  })
}
