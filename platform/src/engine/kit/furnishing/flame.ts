import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { paint } from '@/engine/render/palette'
import { surfaceOf } from './craft'

interface Tongue {
  /** Where it stands across the picture, and its layer: red behind, lemon in front. */
  x: number
  z: number
  height: number
  half: number
  phase: number
}

/** The tongues of each colour, from the back to the front: place across, height and half width in parts of the whole fire. */
const LAYERS = [
  { color: PAINT.coral, tongues: [[-0.94, 0.44, 0.36], [-0.5, 0.74, 0.48], [0.05, 1, 0.58], [0.56, 0.66, 0.46], [0.95, 0.4, 0.34]] },
  { color: PAINT.gold, tongues: [[-0.6, 0.33, 0.33], [-0.1, 0.62, 0.45], [0.46, 0.42, 0.37]] },
  { color: PAINT.lemon, tongues: [[-0.28, 0.24, 0.26], [0.12, 0.35, 0.31]] },
] as const

const ROWS = 9
const VERTICES = ROWS * 2 + 1

const eye = new THREE.Vector3()
const foot = new THREE.Vector3()
const stretch = new THREE.Vector3()

/**
 * A drawn fire: three flat shapes, lemon within gold within red, whose tongues lick upwards.
 * The drawing turns to whoever looks at it, so it keeps one clean outline from every side.
 */
export class Flame {
  readonly mesh: THREE.Mesh
  private readonly tongues: Tongue[] = []
  private readonly position: THREE.BufferAttribute

  constructor(radius: number, height: number, seed = 1) {
    const rng = createRng(seed)
    const color: number[] = []
    const part: number[] = []
    const index: number[] = []
    LAYERS.forEach((layer, k) => {
      const c = paint(layer.color)
      for (const [x, tall, wide] of layer.tongues) {
        const base = this.tongues.length * VERTICES
        this.tongues.push({ x: x * radius, z: k * 0.02, height: tall * height * rng.range(0.92, 1.08), half: wide * radius, phase: rng.range(0, 6.28) })
        for (let i = 0; i < VERTICES; i++) {
          color.push(c.r, c.g, c.b)
          part.push(k + 1)
        }
        for (let r = 0; r < ROWS - 1; r++) {
          const a = base + r * 2
          index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
        index.push(base + VERTICES - 3, base + VERTICES - 2, base + VERTICES - 1)
      }
    })
    const count = this.tongues.length * VERTICES
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', this.position)
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [0, 1, 0]).flat(), 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
    g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1))
    g.setIndex(index)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), height * 1.2)
    this.mesh = new THREE.Mesh(g, surfaceOf({ glow: 1, line: 0.5 }))
    this.mesh.onBeforeRender = (_renderer, _scene, camera) => this.face(camera)
    this.update(0)
  }

  update(time: number): void {
    let k = 0
    for (const t of this.tongues) {
      const h = t.height * (1 + 0.13 * Math.sin(time * 7.3 + t.phase) + 0.08 * Math.sin(time * 12.7 + t.phase * 2.3))
      for (let r = 0; r < ROWS; r++) {
        const u = r / ROWS
        const half = t.half * Math.sin(Math.PI * Math.pow(u * 0.86 + 0.14, 0.62)) * Math.pow(1 - u, 0.3)
        const x = this.spine(t, u, time)
        this.position.setXYZ(k++, x - half, u * h, t.z)
        this.position.setXYZ(k++, x + half, u * h, t.z)
      }
      this.position.setXYZ(k++, this.spine(t, 1, time), h, t.z)
    }
    this.position.needsUpdate = true
  }

  /** The middle of a tongue at height u: it leans to the middle of the fire, and an S runs up it. */
  private spine(t: Tongue, u: number, time: number): number {
    const lick = Math.sin(time * 6.1 - u * 4.4 + t.phase) * u * u * 0.95 + Math.sin(time * 3.3 + t.phase * 1.7) * u * 0.3
    return t.x * (1 + 0.3 * u - 0.6 * u * u) + lick * t.half
  }

  private face(camera: THREE.Camera): void {
    const world = this.mesh.matrixWorld
    stretch.setScalar(world.getMaxScaleOnAxis())
    foot.setFromMatrixPosition(world)
    eye.setFromMatrixPosition(camera.matrixWorld)
    world.makeRotationY(Math.atan2(eye.x - foot.x, eye.z - foot.z)).scale(stretch).setPosition(foot)
  }
}
