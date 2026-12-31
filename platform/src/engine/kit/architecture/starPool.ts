import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { tintedInk } from '@/engine/nature/instancing'
import { clamp } from '@/world/noise'
import { dropSlab } from './arches'
import { armColor, bearing, COMPASS_COLORS, onArm } from './compass'
import { blend, boat, limb, polar, revolve, Skin, TAU, type Point } from './forms'
import { dyed, FINISH, finishMaterial, Mason, settled } from './Mason'

/** Size and colours of the star pool. */
export interface StarPoolOptions {
  radius?: number
  /** Colours of the eight arms, clockwise from north. */
  colors?: readonly string[]
  body?: string
}

/** A pool that draws eight values as water. */
export interface StarPool extends Prop {
  /** Length of the water in the eight arms, 0..1, clockwise from north. The water takes its time. */
  setValues(values: readonly number[]): void
}

const TOP = 0.17
const BED = 0.03
const WATER = 0.115
/** Points of one bank of an arm, more of them where the water ends. */
const BANK = [0, 0.18, 0.36, 0.54, 0.7, 0.82, 0.9, 0.95, 0.98, 1] as const

/** A pool like a star chart: eight channels run out of one spring, and a lantern floats where each water ends. */
export function starPool(options: StarPoolOptions = {}): StarPool {
  const { radius = 5, colors = COMPASS_COLORS, body = PAINT.cream } = options
  const m = new Mason()
  const reach = radius - 0.55
  const wide = radius * 0.086
  const narrow = radius * 0.062
  const start = wide / Math.sin(Math.PI / 8)
  const pale = blend(body, PAINT.bone, 0.6)
  const bed = blend(body, PAINT.terracotta, 0.6)
  const half = (r: number): number => wide + ((narrow - wide) * (r - start)) / (reach - start)

  // A low disc with the star cut out of it.
  const star: Point[] = []
  for (let k = 7; k >= 0; k--) {
    star.push(polar(start, bearing(k) - Math.PI / 8))
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6 - 0.5) * Math.PI
      star.push(onArm(k, reach - narrow + Math.cos(a) * narrow, -Math.sin(a) * narrow, 0))
    }
  }
  const lift = (points: readonly Point[], y: number): Point[] => points.map(([x, , z]) => [x, y, z] as Point)
  const flat = (points: readonly Point[]): THREE.Vector2[] => points.map(([x, , z]) => new THREE.Vector2(x, -z))
  const circle = Array.from({ length: 64 }, (_, i) => polar(radius + 0.3, (i / 64) * TAU))
  const face = (outline: readonly Point[], holes: ReadonlyArray<readonly Point[]>, y: number): THREE.BufferGeometry => {
    const all = lift([...outline, ...holes.flat()], y)
    const skin = new Skin()
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat(outline), holes.map(flat)) as Array<[number, number, number]>) {
      const [p, q, r] = [all[a] as Point, all[b] as Point, all[c] as Point]
      const up = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) > 0
      if (up) skin.triangle(p, q, r)
      else skin.triangle(p, r, q)
    }
    return skin.build(0.3)
  }
  m.set(face(circle, [star], TOP), body, FINISH.inlay, { flat: true })
  m.set(face(star, [], BED), bed, FINISH.inlay, { flat: true })
  const bank = new Skin()
  const inward = star.slice().reverse()
  bank.loft([lift(inward, BED - 0.05), lift(inward, TOP)], { closed: true })
  m.set(bank.build(0.5), pale, FINISH.inlay, { flat: true })
  m.set(revolve([[radius + 0.72, -1.2], [radius + 0.66, TOP - 0.04], [radius + 0.6, TOP + 0.015], [radius + 0.26, TOP + 0.015], [radius + 0.26, TOP - 0.03]], { sides: 64 }), blend(body, PAINT.terracotta, 0.4), FINISH.inlay, { flat: true })
  m.post(0, 0, radius + 0.68, TOP, { walkable: true })

  // Threads from arm to arm mark the half and the whole, as on a chart. More of them would be a tangle at eye level.
  for (const share of [0.5, 1]) {
    const r = start + (reach - start) * share
    for (let k = 0; k < 8; k++) {
      const gap = half(r) + 0.1
      const thick = share === 1 ? 0.06 : 0.045
      const [a, b] = [onArm(k, r, gap, 0), onArm(k + 1, r, -gap, 0)]
      const dx = b[0] - a[0]
      const dz = b[2] - a[2]
      const l = Math.hypot(dx, dz)
      const [nx, nz] = [(-dz / l) * thick, (dx / l) * thick]
      const plan = (y: number): Point[] => [[a[0] - nx, y, a[2] - nz], [a[0] + nx, y, a[2] + nz], [b[0] + nx, y, b[2] + nz], [b[0] - nx, y, b[2] - nz]]
      const skin = new Skin()
      skin.loft([plan(TOP - 0.02), plan(TOP + 0.02)], { closed: true })
      skin.fan(plan(TOP + 0.02))
      m.set(skin.build(0.3), share === 1 ? PAINT.gold : blend(body, PAINT.terracotta, 0.55), FINISH.inlay, { flat: true })
    }
  }
  for (let k = 0; k < 8; k++) {
    const at = onArm(k, radius + 0.34, 0, TOP - 0.03)
    m.set(dropSlab(0.62, 0.95, 0.24, 8), armColor(colors, k), FINISH.plain, { at, yaw: bearing(k), pitch: 0.12 })
    m.crate(at[0], at[2], [0.3, 0.17], TOP + 0.9, { yaw: bearing(k) })
  }

  // Water: one sheet whose arms grow and shrink.
  const rows = BANK.length
  const count = 8 * rows * 2 + 9
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const tints = new Float32Array(count * 3)
  const parts = new Float32Array(count)
  const index: number[] = []
  for (let i = 0; i < count; i++) normals[i * 3 + 1] = 1
  for (let k = 0; k < 8; k++) {
    const c = settled(blend(PAINT.turquoise, armColor(colors, k), 0.22))
    for (let i = 0; i < rows * 2; i++) c.toArray(tints, (k * rows * 2 + i) * 3)
    for (let j = 0; j + 1 < rows; j++) {
      const p = k * rows * 2 + j * 2
      index.push(p, p + 1, p + 3, p, p + 3, p + 2)
    }
  }
  const spring = 8 * rows * 2
  const hub = settled(PAINT.turquoise)
  for (let i = 0; i < 9; i++) {
    const p = i < 8 ? polar(start, bearing(i) - Math.PI / 8, WATER) : ([0, WATER, 0] as const)
    positions.set(p, (spring + i) * 3)
    hub.toArray(tints, (spring + i) * 3)
    if (i < 8) index.push(spring + i, spring + 8, spring + ((i + 1) % 8))
  }
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(tints, 3))
  geometry.setAttribute('part', new THREE.BufferAttribute(parts, 1))
  geometry.setIndex(index)
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius + 1)
  const sheet = new THREE.Mesh(geometry, finishMaterial(FINISH.water))
  sheet.receiveShadow = true

  // A lantern boat on every arm, in its colour, and a cord from boat to boat that draws the figure of the eight values.
  const painted = tintedInk({ vertexColors: true, local: true })
  const float = new THREE.InstancedMesh(dyed(boat({ length: 0.72, beam: 0.4, depth: 0.16, sheer: 0.14, strakes: 1, thickness: 0.035 }), '#ffffff'), painted, 8)
  const flame = new THREE.InstancedMesh(dyed(revolve([[0.03, 0], [0.1, 0.07], [0.115, 0.17], [0.055, 0.31], [0, 0.42]], { sides: 10, angle: 1 }), PAINT.lemon), finishMaterial(FINISH.lamp), 8)
  const cord = new THREE.InstancedMesh(dyed(limb([[0, 0, 0], [0, 0, 0.5], [0, 0, 1]], [0.022], { sides: 4, steps: 1, side: [1, 0, 0] }), PAINT.gold), finishMaterial(FINISH.inlay), 8)
  for (let k = 0; k < 8; k++) float.setColorAt(k, settled(armColor(colors, k)))
  float.castShadow = true
  for (const mesh of [float, flame, cord]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
  }

  const now = Array.from({ length: 8 }, () => 0)
  const goal = Array.from({ length: 8 }, () => 0)
  const matrix = new THREE.Matrix4()
  const turn = new THREE.Quaternion()
  const euler = new THREE.Euler()
  const one = new THREE.Vector3(1, 1, 1)
  const stretch = new THREE.Vector3(1, 1, 1)
  const moored = Array.from({ length: 8 }, () => new THREE.Vector3())
  const forward = new THREE.Vector3(0, 0, 1)
  const pour = (): void => {
    for (let k = 0; k < 8; k++) {
      const end = start * 0.92 + (reach - start * 0.92) * (now[k] as number)
      const round = Math.min(narrow * 1.2, end - start * 0.92)
      BANK.forEach((t, j) => {
        const r = start * 0.92 + (end - start * 0.92) * t
        const past = round > 1e-4 ? Math.max(0, (r - (end - round)) / round) : 0
        const w = (half(r) + 0.015) * Math.sqrt(Math.max(0, 1 - past * past))
        position.setXYZ((k * rows + j) * 2, ...onArm(k, r, -w, WATER))
        position.setXYZ((k * rows + j) * 2 + 1, ...onArm(k, r, w, WATER))
      })
    }
    position.needsUpdate = true
  }
  const drift = (time: number): void => {
    moored.forEach((spot, k) => {
      const end = start * 0.92 + (reach - start * 0.92) * (now[k] as number)
      spot.set(...onArm(k, Math.max(start * 0.55, end - 0.44), 0.03 * Math.sin(time * 0.9 + k), WATER + 0.08 + 0.012 * Math.sin(time * 1.6 + k * 1.3)))
      euler.set(0.04 * Math.sin(time * 1.3 + k), bearing(k) - Math.PI / 2 + 0.12 * Math.sin(time * 0.5 + k * 2), 0)
      matrix.compose(spot, turn.setFromEuler(euler), one)
      float.setMatrixAt(k, matrix)
      flame.setMatrixAt(k, matrix)
    })
    moored.forEach((from, k) => {
      const line = stretch.copy(moored[(k + 1) % 8] as THREE.Vector3).sub(from)
      const length = line.length()
      turn.setFromUnitVectors(forward, line.divideScalar(Math.max(1e-6, length)))
      matrix.compose(from, turn, stretch.set(1, 1, length))
      matrix.elements[13] += 0.13
      cord.setMatrixAt(k, matrix)
    })
    for (const mesh of [float, flame, cord]) mesh.instanceMatrix.needsUpdate = true
  }
  pour()
  drift(0)

  const object = m.raise('starPool')
  object.add(sheet, float, flame, cord)
  return {
    object,
    solids: m.solids,
    setValues(values) {
      for (let k = 0; k < 8; k++) goal[k] = clamp(values[k] ?? 0, 0, 1)
    },
    update(dt, time) {
      let moving = false
      for (let k = 0; k < 8; k++) {
        const gap = (goal[k] as number) - (now[k] as number)
        if (Math.abs(gap) < 1e-4) continue
        now[k] = (now[k] as number) + gap * (1 - Math.exp(-1.9 * dt))
        moving = true
      }
      if (moving) pour()
      drift(time)
    },
  }
}
