import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createRng } from '@/core/rng'
import { noise2 } from '@/world/noise'

/**
 * Procedural rock, shaped the way a comic artist would draw it: stacked strata with
 * ledges, narrow waists, flat heads. Every formation is one closed mesh.
 */

export type RockStyle = 'mesa' | 'needle' | 'mushroom' | 'boulder' | 'slab' | 'fin'

interface RockShape {
  /** Radius multiplier along the normalised height 0..1. */
  profile: (t: number) => number
  layers: number
  ledge: number
  roughness: number
  /** Elongation of the footprint. */
  stretch: number
}

const SHAPES: Record<RockStyle, RockShape> = {
  mesa: { profile: (t) => 1.12 - 0.22 * t - 0.1 * Math.sin(t * 9), layers: 11, ledge: 0.09, roughness: 0.2, stretch: 1.35 },
  needle: { profile: (t) => 1.25 - 0.8 * Math.pow(t, 0.7) + 0.12 * Math.sin(t * 14), layers: 15, ledge: 0.14, roughness: 0.22, stretch: 1.1 },
  mushroom: { profile: (t) => (t < 0.62 ? 0.9 - 0.62 * Math.pow(t / 0.62, 0.8) : 0.34 + 0.9 * Math.sin(((t - 0.62) / 0.38) * Math.PI * 0.62)), layers: 13, ledge: 0.08, roughness: 0.14, stretch: 1.15 },
  boulder: { profile: (t) => Math.sqrt(Math.max(0.03, 1 - Math.pow(t * 1.55 - 0.55, 2))), layers: 6, ledge: 0.03, roughness: 0.16, stretch: 1.25 },
  slab: { profile: (t) => 1.02 - 0.14 * t, layers: 4, ledge: 0.06, roughness: 0.12, stretch: 1.7 },
  fin: { profile: (t) => 1.1 - 0.55 * t * t + 0.08 * Math.sin(t * 11), layers: 12, ledge: 0.1, roughness: 0.18, stretch: 3.1 },
}

export interface RockOptions {
  seed: number
  radius: number
  height: number
  style: RockStyle
  segments?: number
}

/** Builds one formation standing on y = 0 (it continues below ground so dunes can cover its foot). */
export function rockGeometry({ seed, radius, height, style, segments = 26 }: RockOptions): THREE.BufferGeometry {
  const shape = SHAPES[style]
  const rng = createRng(seed)
  const rows: Array<{ y: number; r: number; sx: number; sz: number }> = []
  const layers = shape.layers
  const sink = Math.min(6, height * 0.3 + 1.5)
  let lx = 0
  let lz = 0
  rows.push({ y: -sink, r: shape.profile(0) * 1.18, sx: 0, sz: 0 })
  for (let k = 0; k <= layers; k++) {
    const t = k / layers
    const base = shape.profile(t)
    lx += rng.range(-0.05, 0.05)
    lz += rng.range(-0.05, 0.05)
    const jut = 1 + rng.range(-shape.ledge, shape.ledge)
    const y = t * height
    rows.push({ y, r: base * jut, sx: lx, sz: lz })
    if (k < layers) {
      const gap = (height / layers) * rng.range(0.55, 0.86)
      rows.push({ y: y + gap, r: base * jut * rng.range(0.97, 1.03), sx: lx, sz: lz })
    }
  }
  const positions: number[] = []
  const index: number[] = []
  const twist = rng.range(0, 100)
  const ring = (row: { y: number; r: number; sx: number; sz: number }): void => {
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const lobe = noise2(ca * 1.6 + twist, sa * 1.6 + row.y / (height * 1.4), seed & 0xffff) * shape.roughness * 1.9
      const chip = noise2(ca * 5 + twist, sa * 5 + row.y / 5, (seed + 9) & 0xffff) * shape.roughness * 0.55
      const rr = radius * row.r * (1 + lobe + chip)
      positions.push((ca * shape.stretch * rr) / Math.sqrt(shape.stretch) + row.sx * radius, row.y, (sa * rr) / Math.sqrt(shape.stretch) + row.sz * radius)
    }
  }
  for (const row of rows) ring(row)
  for (let k = 0; k < rows.length - 1; k++) {
    for (let i = 0; i < segments; i++) {
      const a = k * segments + i
      const b = k * segments + ((i + 1) % segments)
      const c = a + segments
      const d = b + segments
      index.push(a, c, b, b, c, d)
    }
  }
  const top = rows[rows.length - 1] as { y: number; r: number; sx: number; sz: number }
  const centre = positions.length / 3
  positions.push(top.sx * radius, top.y + height * 0.015, top.sz * radius)
  const last = (rows.length - 1) * segments
  for (let i = 0; i < segments; i++) index.push(last + i, centre, last + ((i + 1) % segments))
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  return creased(geometry, 0.62)
}

/** Splits vertices whose faces meet at more than the given angle, so ledges get clean inked edges. */
export function creased(geometry: THREE.BufferGeometry, angle: number): THREE.BufferGeometry {
  const source = geometry.index ? geometry.toNonIndexed() : geometry
  const pos = source.getAttribute('position') as THREE.BufferAttribute
  const faces = pos.count / 3
  const faceNormals = new Float32Array(faces * 3)
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  const byPoint = new Map<string, number[]>()
  const keys: string[] = []
  for (let f = 0; f < faces; f++) {
    a.fromBufferAttribute(pos, f * 3)
    b.fromBufferAttribute(pos, f * 3 + 1)
    c.fromBufferAttribute(pos, f * 3 + 2)
    const n = c.clone().sub(b).cross(a.clone().sub(b))
    const area = n.length()
    n.multiplyScalar(1 / (area || 1))
    faceNormals.set([n.x, n.y, n.z], f * 3)
    for (const v of [a, b, c]) {
      const key = `${Math.round(v.x * 1000)},${Math.round(v.y * 1000)},${Math.round(v.z * 1000)}`
      keys.push(key)
      const list = byPoint.get(key)
      if (list) list.push(f)
      else byPoint.set(key, [f])
    }
  }
  const normals = new Float32Array(pos.count * 3)
  const limit = Math.cos(angle)
  for (let i = 0; i < pos.count; i++) {
    const f = Math.floor(i / 3)
    const nx = faceNormals[f * 3] as number
    const ny = faceNormals[f * 3 + 1] as number
    const nz = faceNormals[f * 3 + 2] as number
    let sx = 0
    let sy = 0
    let sz = 0
    for (const g of byPoint.get(keys[i] as string) as number[]) {
      const gx = faceNormals[g * 3] as number
      const gy = faceNormals[g * 3 + 1] as number
      const gz = faceNormals[g * 3 + 2] as number
      if (nx * gx + ny * gy + nz * gz >= limit) {
        sx += gx
        sy += gy
        sz += gz
      }
    }
    const l = Math.hypot(sx, sy, sz) || 1
    normals.set([sx / l, sy / l, sz / l], i * 3)
  }
  source.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  return source
}

/** A natural arch: two feet and a sagging span with strata bands. */
export function archGeometry(seed: number, span: number, height: number, thickness: number): THREE.BufferGeometry {
  const rng = createRng(seed)
  const steps = 30
  const sides = 12
  const positions: number[] = []
  const index: number[] = []
  const lean = rng.range(-0.12, 0.12)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = Math.PI * t
    const cx = -Math.cos(a) * span * 0.5
    const cy = Math.pow(Math.sin(a), 0.72) * height - 3.5
    const cz = Math.sin(a * 2) * span * lean
    const next = Math.PI * Math.min(1, t + 0.01)
    const prev = Math.PI * Math.max(0, t - 0.01)
    const tx = -Math.cos(next) + Math.cos(prev)
    const ty = (Math.pow(Math.sin(next), 0.72) - Math.pow(Math.sin(prev), 0.72)) * (height / (span * 0.5))
    const tl = Math.hypot(tx, ty) || 1
    const nx = -ty / tl
    const ny = tx / tl
    const foot = 1 + 1.15 * Math.pow(Math.abs(t - 0.5) * 2, 3)
    for (let s = 0; s < sides; s++) {
      const b = (s / sides) * Math.PI * 2
      const wob = 1 + 0.26 * noise2(Math.cos(b) * 1.4 + i * 0.35, Math.sin(b) * 1.4 + seed * 0.01, seed & 0xffff) + 0.08 * noise2(i * 1.1, s * 0.9, (seed + 3) & 0xffff)
      const rr = thickness * foot * wob
      const u = Math.cos(b) * rr
      const v = Math.sin(b) * rr * 0.86
      positions.push(cx + nx * u, cy + ny * u, cz + v)
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let s = 0; s < sides; s++) {
      const a = i * sides + s
      const b = i * sides + ((s + 1) % sides)
      index.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  return creased(geometry, 0.7)
}

/** Tapered curved tube: ribs, horns, roots, dead trunks. */
export function hornGeometry(points: readonly THREE.Vector3[], r0: number, r1: number, sides = 9, steps = 22): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.slice())
  const frames = curve.computeFrenetFrames(steps, false)
  const positions: number[] = []
  const index: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = curve.getPointAt(t)
    const n = frames.normals[i] as THREE.Vector3
    const b = frames.binormals[i] as THREE.Vector3
    const r = r0 + (r1 - r0) * Math.pow(t, 0.85)
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2
      const c = Math.cos(a) * r
      const d = Math.sin(a) * r
      positions.push(p.x + n.x * c + b.x * d, p.y + n.y * c + b.y * d, p.z + n.z * c + b.z * d)
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let s = 0; s < sides; s++) {
      const a = i * sides + s
      const b = i * sides + ((s + 1) % sides)
      index.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  const tip = positions.length / 3
  const end = curve.getPointAt(1)
  positions.push(end.x, end.y, end.z)
  for (let s = 0; s < sides; s++) index.push(steps * sides + s, steps * sides + ((s + 1) % sides), tip)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** Half-buried rib cage of something very large and very old. */
export function ribcageGeometry(length: number, height: number, count: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const spine: THREE.Vector3[] = []
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    spine.push(new THREE.Vector3((t - 0.5) * length * 1.15, height * (0.55 + 0.45 * Math.sin(t * Math.PI)), 0))
  }
  parts.push(hornGeometry(spine, height * 0.06, height * 0.03, 8, 30).toNonIndexed())
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    const x = (t - 0.5) * length
    const h = height * (0.55 + 0.45 * Math.sin(t * Math.PI))
    const w = h * 0.62
    for (const side of [-1, 1]) {
      parts.push(
        hornGeometry(
          [new THREE.Vector3(x, h, 0), new THREE.Vector3(x + 0.4, h * 1.02, side * w * 0.62), new THREE.Vector3(x + 0.2, h * 0.62, side * w), new THREE.Vector3(x - 0.4, h * 0.12, side * w * 0.82), new THREE.Vector3(x - 0.8, -1.4, side * w * 0.6)],
          height * 0.045,
          height * 0.014,
          7,
          16,
        ).toNonIndexed(),
      )
    }
  }
  const merged = mergeGeometries(parts, false)
  if (!merged) throw new Error('ribcage: parts could not be merged')
  return merged
}
