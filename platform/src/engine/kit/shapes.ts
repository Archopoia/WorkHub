import * as THREE from 'three'
import { creased } from './rocks'

/** Small geometry helpers shared by everything that is built rather than grown. */

export interface Section {
  z: number
  /** Half width. */
  w: number
  /** Top and bottom of the section. */
  top: number
  bottom: number
  x?: number
}

/** A hull: rounded sections strung along z, closed at both ends. */
export function hull(sections: readonly Section[], sides = 12, angle = 0.8): THREE.BufferGeometry {
  const positions: number[] = []
  const index: number[] = []
  for (const s of sections) {
    const cy = (s.top + s.bottom) / 2
    const hy = (s.top - s.bottom) / 2
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2
      const c = Math.cos(a)
      const n = Math.sin(a)
      const sx = Math.sign(c) * Math.pow(Math.abs(c), 0.72)
      const sy = Math.sign(n) * Math.pow(Math.abs(n), n > 0 ? 0.35 : 0.8)
      positions.push((s.x ?? 0) + sx * s.w, cy + sy * hy, s.z)
    }
  }
  for (let k = 0; k < sections.length - 1; k++) {
    for (let i = 0; i < sides; i++) {
      const a = k * sides + i
      const b = k * sides + ((i + 1) % sides)
      index.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  const cap = (k: number, flip: boolean): void => {
    const s = sections[k] as Section
    const centre = positions.length / 3
    positions.push(s.x ?? 0, (s.top + s.bottom) / 2, s.z)
    for (let i = 0; i < sides; i++) {
      const a = k * sides + i
      const b = k * sides + ((i + 1) % sides)
      if (flip) index.push(b, a, centre)
      else index.push(a, b, centre)
    }
  }
  cap(0, true)
  cap(sections.length - 1, false)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(index)
  return creased(g, angle)
}

/** Round tube through points. */
export function pipe(points: ReadonlyArray<readonly [number, number, number]>, radius: number, sides = 10, tension = 0.5): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', tension)
  return new THREE.TubeGeometry(curve, Math.max(4, points.length * 8), radius, sides, false)
}

/** A sheet of cloth between four corners, bellied along its normal and optionally tapered to a point. */
export function sheet(corners: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], belly: number, segments = 10): THREE.BufferGeometry {
  const [a, b, c, d] = corners
  const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a)).normalize()
  const positions: number[] = []
  const index: number[] = []
  const p = new THREE.Vector3()
  const q = new THREE.Vector3()
  for (let j = 0; j <= segments; j++) {
    const v = j / segments
    for (let i = 0; i <= segments; i++) {
      const u = i / segments
      p.lerpVectors(a, b, u)
      q.lerpVectors(d, c, u)
      p.lerp(q, v)
      p.addScaledVector(normal, belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.05)))
      positions.push(p.x, p.y, p.z)
    }
  }
  const w = segments + 1
  for (let j = 0; j < segments; j++) for (let i = 0; i < segments; i++) index.push(j * w + i, j * w + i + 1, (j + 1) * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Turned shape from a profile of [radius, height] pairs, bottom to top, with crisp edges where it bends sharply. */
export function turned(profile: ReadonlyArray<readonly [number, number]>, sides = 24, angle = 0.6): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), sides)
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  return creased(g, angle)
}
