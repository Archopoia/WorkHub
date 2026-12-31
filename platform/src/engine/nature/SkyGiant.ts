import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { lerp, smoothstep } from '@/world/noise'
import { Sculpt, blend } from './Sculpt'
import { swing, Troupe } from './Troupe'

/** Metres from its brow to the end of its body, and across its widest pair of sails. */
const LENGTH = 168
const SAILS = 7
/** Ink identities: the body, then its loose streamers. */
const STREAMER = 24

/** Half the width of the creature at a share of its length: seven pairs of sails, each smaller than the last. */
function halfWidth(t: number): number {
  const envelope = 50 * Math.pow(Math.sin(Math.PI * Math.pow(0.1 + 0.88 * t, 0.62)), 1.1)
  const lobe = Math.abs(Math.sin(Math.PI * t * SAILS))
  return 3.4 + envelope * (0.3 + 0.7 * Math.pow(lobe, 0.6))
}

/** A creature like a chain of kites; its belly is what people on the ground know of it. */
function giant(): THREE.BufferGeometry {
  const s = new Sculpt()
  const back = blend(PAINT.lavender, PAINT.azure, 0.35)
  const belly = [blend(PAINT.bone, PAINT.rose, 0.25), blend(PAINT.lavender, PAINT.rose, 0.4)]
  const rows = SAILS * 6
  const across = [0, 0.34, 0.7, 1]
  for (const side of [-1, 1]) {
    for (const face of [1, -1]) {
      for (let sail = 0; sail < SAILS; sail++) {
        for (let band = 0; band < across.length - 1; band++) {
          const position: number[] = []
          const normal: number[] = []
          const index: number[] = []
          for (let r = 0; r <= 6; r++) {
            const t = (sail * 6 + r) / rows
            const w = halfWidth(t)
            for (const share of [across[band] as number, across[band + 1] as number]) {
              // The front edge of every sail is swept back towards its tip.
              const z = LENGTH * (0.5 - t) - share * share * 9
              const thick = (1 - share) * lerp(5.5, 1.6, t)
              position.push(side * share * w, face * thick * 0.5 - share * share * 2.4, z)
              normal.push(side * 0.12 * share, face, 0)
            }
            if (r === 0) continue
            const o = (r - 1) * 2
            if (side * face > 0) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2)
            else index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3)
          }
          const g = new THREE.BufferGeometry()
          g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
          g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
          g.setIndex(index)
          // Pale along the spine, a dark band, a pale hem: the pattern each of them is told apart by.
          const color = face > 0 ? back : band === 1 ? (belly[1] as string) : band === 2 && sail % 2 === 0 ? PAINT.coral : (belly[0] as string)
          s.add(g, color, sail * 3 + (face > 0 ? 0 : 1 + (band % 2)))
        }
      }
    }
    // Long feelers in front, streamers behind.
    s.leaf({ at: [side * 5, 0.5, LENGTH / 2 - 4], yaw: side * 0.42, length: 46, width: 1.7, rise: 0.16, bend: 0.5, steps: 8, color: back, part: STREAMER + (side > 0 ? 0 : 1), flat: true })
    s.leaf({ at: [side * 2, 0, -LENGTH / 2 + 3], yaw: Math.PI - side * 0.1, length: 104, width: 3, rise: 0, bend: 0, steps: 14, outline: (t) => (t < 0.8 ? 0.45 : 1.4 * Math.sin(Math.PI * Math.min(1, (t - 0.75) / 0.25))), color: side > 0 ? PAINT.coral : back, part: STREAMER + (side > 0 ? 2 : 3), flat: true })
  }
  s.ball([0, -0.4, LENGTH / 2 - 1], 6.4, back, 21, { squash: [1.15, 0.62, 1.5], sides: 14, rows: 8 })
  for (const side of [-1, 1]) s.ball([side * 5.6, -2.2, LENGTH / 2 + 3], 1.35, PAINT.night, 22, { sides: 10, rows: 6 })
  return s.build()
}

export interface SkyGiantOptions {
  seed: number
  /** Metres above the viewer. */
  height?: number
  /** Seconds between two visits. */
  pause?: number
}

/**
 * One enormous, slow creature that crosses the sky far above now and then. It comes out of
 * the haze on one side of the horizon and leaves into it on the other.
 */
export class SkyGiant {
  readonly object: THREE.Object3D
  private readonly troupe = new Troupe(giant(), 1, ink({ vertexColors: true, glow: 0.62, hatch: 0, line: 0.8 }))
  private readonly rng: Rng
  private readonly height: number
  private readonly pause: number
  private wait: number
  private flown = Number.POSITIVE_INFINITY
  private heading = 0
  private time = 0
  private readonly start = new THREE.Vector3()
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly at = new THREE.Vector3()
  private readonly size = new THREE.Vector3(1.4, 1.4, 1.4)

  constructor({ seed, height = 330, pause = 240 }: SkyGiantOptions) {
    this.rng = createRng(`sky giant ${seed}`)
    this.height = height
    this.pause = pause
    this.wait = pause * this.rng.range(0.15, 0.5)
    this.object = this.troupe.mesh
    this.object.name = 'sky giant'
  }

  /** Whether it can be seen now. */
  get crossing(): boolean {
    return this.flown < JOURNEY
  }

  /** Sends it on its way at once, towards `heading` (0 = north), passing `aside` metres to the right of x, z. */
  call(x: number, y: number, z: number, heading: number, aside: number): void {
    this.heading = heading
    const half = JOURNEY / 2
    this.start.set(x + Math.cos(heading) * aside - Math.sin(heading) * half, y + this.height, z + Math.sin(heading) * aside + Math.cos(heading) * half)
    this.flown = 0
  }

  /** `x, y, z` is where the viewer stands; it only matters when the next visit begins. */
  update(dt: number, x: number, y: number, z: number): void {
    this.time += dt
    if (!this.crossing) {
      this.wait -= dt
      if (this.wait > 0) return
      this.call(x, y, z, this.rng.range(0, Math.PI * 2), this.rng.range(180, 420) * (this.rng.chance(0.5) ? 1 : -1))
      this.wait = this.pause * this.rng.range(0.8, 1.3)
    }
    this.flown += SPEED * dt
    if (!this.crossing) {
      this.troupe.hide(0)
      this.troupe.commit()
      return
    }
    // A long shallow bow, so that it is seen from the side before it is seen from below.
    const share = this.flown / JOURNEY
    const drift = Math.sin(share * Math.PI) * 90
    const heading = this.heading + Math.cos(share * Math.PI) * 0.11
    this.at.set(this.start.x + Math.sin(this.heading) * this.flown + Math.cos(this.heading) * drift, this.start.y + 14 * Math.sin(this.time * 0.11), this.start.z - Math.cos(this.heading) * this.flown + Math.sin(this.heading) * drift)
    this.euler.set(0.04 * Math.sin(this.time * 0.17), Math.PI - heading, 0.12 * Math.sin(share * Math.PI * 2 + 0.6))
    this.matrix.compose(this.at, this.turn.setFromEuler(this.euler), this.size)
    this.troupe.pose(0, this.matrix, this.bend)
    this.troupe.commit()
  }

  dispose(): void {
    this.object.removeFromParent()
    this.troupe.dispose()
  }

  /** One slow wave runs through all of it, from the brow to the ends of the streamers. */
  private readonly bend = (p: THREE.Vector3, n: THREE.Vector3, part: number): void => {
    const back = LENGTH / 2 - p.z
    const wave = this.time * 0.75 - back * 0.026
    if (part < STREAMER) {
      const side = p.x < 0 ? -1 : 1
      const out = Math.abs(p.x)
      // Sails beat a moment after the spine below them has risen.
      swing(p, n, 0, 0, side * (0.1 + 0.3 * Math.sin(wave - 0.7 - out * 0.018)) * smoothstep(0, 14, out))
    }
    const loose = smoothstep(0.1, 1.6, back / LENGTH)
    p.y += Math.sin(wave) * (2.5 + 9 * loose)
    p.x += Math.sin(wave * 0.6 + 1) * 10 * loose
  }
}

/** Metres per second, and metres of one visit. */
const SPEED = 15
const JOURNEY = 3300
