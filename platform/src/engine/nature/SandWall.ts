import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { instanced, tintedInk } from './instancing'
import { Sculpt, blend } from './Sculpt'

/** Metres from end to end, and from the ground to the crest at full strength. */
const WIDTH = 1900
const HEIGHT = 250
const COLUMNS = 30
const ROWS = 8

/**
 * The way every billow takes, bottom to top: metres towards the viewer, share of the height,
 * radius, and the angle its face looks up (radians). It climbs the wall, topples over the
 * crest and dissolves in the air.
 */
const WAY: ReadonlyArray<readonly [out: number, up: number, radius: number, tilt: number]> = [
  [96, -0.14, 26, 0.1],
  [58, 0.06, 40, 0.12],
  [22, 0.22, 50, 0.16],
  [4, 0.4, 56, 0.2],
  [8, 0.6, 60, 0.16],
  [34, 0.79, 58, 0.02],
  [82, 0.92, 48, -0.25],
  [134, 0.9, 32, -0.6],
  [158, 0.78, 6, -0.9],
]

/** A dome that faces +z with one spiral drawn into it, like a rolled-up scroll of cloud. */
function billow(): THREE.BufferGeometry {
  const turn = 20
  const turns = 4
  const s = new Sculpt()
  const position: number[] = []
  const normal: number[] = []
  const at = (k: number, arm: number): void => {
    // One arm of the spiral after the other, from the eye to the rim.
    const share = clamp((k / turn + arm - 1) / (turns - 1), 0, 1)
    const a = (k / turn) * Math.PI * 2
    const lump = 1 + 0.07 * Math.sin(a * 3 + 0.6) * share
    const open = share * Math.PI * 0.56
    const r = Math.sin(open) * lump
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    const z = Math.cos(open) * 0.74
    position.push(x, y, z)
    const l = Math.hypot(x, y, z * 1.5)
    normal.push(x / l, y / l, (z * 1.5) / l)
  }
  for (const band of [0, 1]) {
    const index: number[] = []
    position.length = normal.length = 0
    for (let k = 0; k < turn * (turns - 1) + turn; k++) {
      if (Math.floor((k / turn) * 2) % 2 !== band) continue
      const o = position.length / 3
      at(k, 0)
      at(k + 1, 0)
      at(k, 1)
      at(k + 1, 1)
      index.push(o, o + 3, o + 1, o, o + 2, o + 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position.slice(), 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal.slice(), 3))
    g.setIndex(index)
    s.add(g, band ? '#e9dcd2' : '#ffffff', 0)
  }
  return s.build()
}

export interface SandWallOptions {
  seed: number
  /** Where it comes from, radians, 0 = north, clockwise. */
  bearing: number
}

/** A storm front: a towering wall of ochre cloud whose billows climb and topple towards the viewer. */
export class SandWall {
  readonly object = new THREE.Group()
  private readonly mesh: THREE.InstancedMesh
  private readonly dark: THREE.Mesh
  private readonly bearing: number
  private readonly billows: Array<{ column: number; start: number; size: number; spin: number; lift: number }>
  private distance = 1400
  private strength = 1
  private time = 0
  private readonly matrix = new THREE.Matrix4()
  private readonly at = new THREE.Vector3()
  private readonly turn = new THREE.Quaternion()
  private readonly roll = new THREE.Quaternion()
  private readonly euler = new THREE.Euler()
  private readonly size = new THREE.Vector3()
  private readonly axis = new THREE.Vector3(0, 0, 1)
  private readonly tint = new THREE.Color()
  private readonly low = paint(blend(PAINT.terracotta, PAINT.ochre, 0.45))
  private readonly mid = paint(PAINT.ochre)
  private readonly high = paint(blend(PAINT.cream, PAINT.gold, 0.18))

  constructor({ seed, bearing }: SandWallOptions) {
    this.bearing = bearing
    const rng = createRng(`sand wall ${seed}`)
    this.object.name = 'sand wall'
    this.billows = Array.from({ length: COLUMNS * ROWS }, (_, i) => {
      const column = i % COLUMNS
      const row = Math.floor(i / COLUMNS)
      return { column: column + (row % 2) * 0.5 + rng.range(-0.22, 0.22), start: (row + (column % 3) / 3 + rng.range(-0.12, 0.12)) / ROWS, size: rng.range(0.86, 1.28), spin: rng.range(0, 6), lift: rng.range(-0.05, 0.05) }
    })
    this.mesh = instanced(billow(), tintedInk({ vertexColors: true, glow: 0.18, hatch: 0.9, line: 0.9 }), this.billows.length, 'billows')
    this.mesh.receiveShadow = false
    this.dark = new THREE.Mesh(this.backdrop(), ink({ color: blend(PAINT.terracotta, PAINT.mauve, 0.4), glow: 0.3, line: 0.6 }))
    this.dark.frustumCulled = false
    this.object.add(this.dark, this.mesh)
  }

  /** Metres between its foot and the viewer. */
  setDistance(metres: number): void {
    this.distance = metres
  }

  /** 0 = nothing to see, 1 = a front as tall as a mountain. */
  setStrength(strength: number): void {
    this.strength = clamp(strength, 0, 1)
  }

  /** Keeps its distance from x, z and stands on ground at height y. */
  update(dt: number, x: number, y: number, z: number): void {
    const { object, strength } = this
    this.time += dt * (0.6 + 0.4 * strength)
    object.visible = strength > 0.02
    if (!object.visible) return
    object.position.set(x + Math.sin(this.bearing) * this.distance, y, z - Math.cos(this.bearing) * this.distance)
    object.rotation.y = Math.atan2(-Math.sin(this.bearing), Math.cos(this.bearing))
    const grown = strength * (0.35 + 0.65 * strength)
    this.dark.scale.set(1, Math.max(0.02, grown), 1)
    this.billows.forEach((b, i) => {
      const u = (b.start + this.time * 0.021) % 1
      const s = u * (WAY.length - 1)
      const k = Math.min(WAY.length - 2, Math.floor(s))
      const f = s - k
      const from = WAY[k] as (typeof WAY)[number]
      const to = WAY[k + 1] as (typeof WAY)[number]
      const mix = (c: 0 | 1 | 2 | 3): number => lerp(from[c], to[c], f)
      const across = (b.column + 0.25) / COLUMNS - 0.5
      const end = this.profile(across)
      const radius = mix(2) * b.size * lerp(0.55, 1, end) * (0.4 + 0.6 * grown) * (u < 0.06 ? u / 0.06 : 1)
      this.at.set(across * WIDTH, (mix(1) + b.lift) * HEIGHT * grown * end, mix(0) * (0.4 + 0.6 * grown) - this.bow(across))
      // The scrolls wind up as they climb.
      this.turn.setFromEuler(this.euler.set(-mix(3), across * -0.5, 0)).multiply(this.roll.setFromAxisAngle(this.axis, (b.column % 2 < 1 ? 1 : -1) * (b.spin + this.time * 0.09)))
      this.matrix.compose(this.at, this.turn, this.size.set(radius * 1.2, radius, radius))
      this.mesh.setMatrixAt(i, this.matrix)
      const t = clamp(mix(1), 0, 1)
      this.tint.copy(this.low).lerp(this.mid, smoothstep(0.02, 0.45, t)).lerp(this.high, smoothstep(0.42, 0.92, t))
      ;(this.mesh.instanceColor as THREE.InstancedBufferAttribute).setXYZ(i, this.tint.r, this.tint.g, this.tint.b)
    })
    this.mesh.count = this.billows.length
    this.mesh.visible = true
    this.mesh.instanceMatrix.needsUpdate = true
    ;(this.mesh.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true
  }

  dispose(): void {
    this.object.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.dispose()
    this.dark.geometry.dispose()
  }

  /** Height of the front along its width: ragged, and running out at both ends. */
  private profile(across: number): number {
    return smoothstep(0.5, 0.2, Math.abs(across)) * 0.68 + 0.32 + 0.09 * Math.sin(across * 23 + 1) * smoothstep(0.5, 0.35, Math.abs(across))
  }

  /** The ends hang back, so that the front bulges towards the viewer. */
  private bow(across: number): number {
    return across * across * 900
  }

  /** What shows between the billows. */
  private backdrop(): THREE.BufferGeometry {
    const position: number[] = []
    const index: number[] = []
    const rows = [[60, -0.2], [0, 0.2], [-18, 0.55], [10, 0.84], [70, 0.93]] as const
    for (let c = 0; c <= 48; c++) {
      const across = c / 48 - 0.5
      for (const [out, up] of rows) position.push(across * WIDTH * 1.02, up * HEIGHT * this.profile(across) * 0.97, out - 34 - this.bow(across))
      if (c === 0) continue
      const o = (c - 1) * rows.length
      for (let r = 0; r + 1 < rows.length; r++) index.push(o + r, o + r + rows.length, o + r + 1, o + r + 1, o + r + rows.length, o + r + rows.length + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
}
