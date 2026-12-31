import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { paint } from '@/engine/render/palette'
import { LIGHT, surfaceOf } from './craft'

interface Tongue {
  x: number
  z: number
  height: number
  radius: number
  phase: number
  /** Which way the tip bends, radians. */
  lean: number
}

const SIDES = 6
const RINGS = 8

/**
 * A drawn fire: flat tongues, pale at the foot and red at the tips, that lick upwards.
 * Low tongues stand outside and tall ones inside, so it reads the same from every side.
 */
export class Flame {
  readonly mesh: THREE.Mesh
  private readonly tongues: Tongue[] = []
  private readonly position: THREE.BufferAttribute

  constructor(radius: number, height: number, seed = 1) {
    const rng = createRng(seed)
    const colors: string[] = []
    const ring = (count: number, at: number, tall: number, wide: number, color: string): void => {
      for (let i = 0; i < count; i++) {
        const t = ((i + rng.range(-0.18, 0.18)) / count) * Math.PI * 2
        this.tongues.push({ x: Math.sin(t) * at * radius, z: Math.cos(t) * at * radius, height: tall * height * rng.range(0.86, 1.14), radius: wide * radius, phase: rng.range(0, 6.28), lean: t + rng.range(-0.6, 0.6) })
        colors.push(color)
      }
    }
    ring(1, 0, 1, 0.66, PAINT.coral)
    ring(3, 0.5, 0.74, 0.46, PAINT.coral)
    ring(5, 0.66, 0.52, 0.38, PAINT.gold)
    ring(6, 0.86, 0.32, 0.29, PAINT.lemon)

    const vertices = SIDES * RINGS + 1
    const count = this.tongues.length * vertices
    const g = new THREE.BufferGeometry()
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    const color = new Float32Array(count * 3)
    const part = new Float32Array(count)
    const normal = new Float32Array(count * 3)
    const index: number[] = []
    this.tongues.forEach((_, k) => {
      const base = k * vertices
      const c = paint(colors[k] as string)
      for (let i = 0; i < vertices; i++) {
        color.set([c.r, c.g, c.b], (base + i) * 3)
        normal[(base + i) * 3 + 1] = 1
        part[base + i] = k + 1
      }
      for (let r = 0; r < RINGS; r++) {
        for (let s = 0; s < SIDES; s++) {
          const a = base + r * SIDES + s
          const b = base + r * SIDES + ((s + 1) % SIDES)
          if (r === RINGS - 1) index.push(a, base + vertices - 1, b)
          else index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES)
        }
      }
    })
    g.setAttribute('position', this.position)
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
    g.setAttribute('color', new THREE.BufferAttribute(color, 3))
    g.setAttribute('part', new THREE.BufferAttribute(part, 1))
    g.setIndex(index)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), height * 1.2)
    this.mesh = new THREE.Mesh(g, surfaceOf(LIGHT))
    this.update(0)
  }

  update(time: number): void {
    let k = 0
    for (const t of this.tongues) {
      const beat = 1 + 0.16 * Math.sin(time * 7.3 + t.phase) + 0.1 * Math.sin(time * 12.7 + t.phase * 2.3)
      const h = t.height * beat
      const dx = Math.sin(t.lean)
      const dz = Math.cos(t.lean)
      for (let r = 0; r < RINGS; r++) {
        const u = r / RINGS
        const fat = t.radius * Math.sin(Math.PI * Math.pow(u * 0.86 + 0.14, 0.62)) * Math.pow(1 - u, 0.3)
        const [cx, cz] = this.spine(t, u, time, dx, dz)
        for (let s = 0; s < SIDES; s++) {
          const a = (s / SIDES) * Math.PI * 2
          this.position.setXYZ(k++, cx + Math.cos(a) * fat, u * h, cz + Math.sin(a) * fat)
        }
      }
      const [tx, tz] = this.spine(t, 1, time, dx, dz)
      this.position.setXYZ(k++, tx, h, tz)
    }
    this.position.needsUpdate = true
  }

  /** The middle of a tongue at height u: an S that runs upwards. */
  private spine(t: Tongue, u: number, time: number, dx: number, dz: number): [number, number] {
    const wave = Math.sin(time * 6.1 - u * 4.6 + t.phase) * u * u * 1.15 + Math.sin(time * 3.3 + t.phase * 1.7) * u * 0.35
    const w = wave * t.radius * 1.25
    const inward = 1 - 0.55 * u
    return [t.x * inward + dx * w, t.z * inward + dz * w]
  }
}
