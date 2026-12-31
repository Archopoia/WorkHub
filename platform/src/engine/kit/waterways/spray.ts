import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { instanced, tintedInk } from '@/engine/nature/instancing'
import { paint } from '@/engine/render/palette'
import { WATERS } from './material'

/** Heaps of foam and drops in the air at any time; together no more than are still left out when nobody sees them. */
const HEAPS = 28
const DROPS = 36
/** Edges and falls that get any, nearest first, and how far away from the eye they may be. */
const EDGES = 4
const FALLS = 3
const SEEN = 55
/** Heaps to an edge, and to the foot of a fall. */
const TO_EDGE = 5
const TO_FALL = 4
const GRAVITY = 9.8

/** Where water breaks, in the axes of its flow. */
export interface Break {
  readonly at: THREE.Vector3
  /** Level direction in which it runs. */
  readonly way: THREE.Vector3
  /** How broad it is, metres. */
  width: number
}

/** A round lump with few corners. */
const LUMP = new THREE.OctahedronGeometry(1, 1)

const X = new THREE.Vector3()
const Q = new THREE.Quaternion()
const UP = new THREE.Vector3(0, 1, 0)
const S = new THREE.Vector3()
const M = new THREE.Matrix4()

function chance(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** What water throws up where its edge rolls along and where it falls: white heaps, and drops that fly ahead. One draw call. */
export class Spray {
  readonly mesh: THREE.InstancedMesh
  private readonly rng = createRng('spray')
  private readonly flying = Array.from({ length: DROPS }, () => ({ at: new THREE.Vector3(), way: new THREE.Vector3(), size: 0, floor: 0 }))
  private readonly near: Break[] = []

  constructor() {
    this.mesh = instanced(LUMP, tintedInk({ hatch: 0.2, line: 0.8, glow: 0.25, local: true }), HEAPS + DROPS, 'spray')
    this.mesh.count = HEAPS + DROPS
    this.mesh.castShadow = false
    this.mesh.visible = false
    const tint = new THREE.Color()
    for (let i = 0; i < HEAPS + DROPS; i++) {
      this.mesh.setColorAt(i, tint.copy(paint(i < HEAPS ? WATERS.foam : WATERS.shallow)))
      this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0))
    }
  }

  /**
   * `run` is how many metres the water has come, `stir` how lively its edges are, `speed` how fast they run;
   * `eye` whoever looks, in the axes of the flow.
   */
  update(dt: number, time: number, run: number, stir: number, speed: number, edges: readonly Break[], falls: readonly Break[], eye: THREE.Vector3): void {
    const lively = stir > 0.03 && edges.length > 0
    if (!lively && falls.length === 0) {
      this.mesh.visible = false
      return
    }
    let slot = 0
    this.nearest(falls, FALLS, eye)
    const wet = this.near.length
    for (let f = 0; f < wet; f++) {
      const { at, way, width } = this.near[f] as Break
      for (let i = 0; i < TO_FALL; i++) {
        const u = ((i + 0.5) / TO_FALL - 0.5) * width
        const swell = 0.8 + 0.3 * Math.sin(time * 5.1 + i * 2.3 + f)
        this.heap(slot++, at.x - way.z * u + way.x * 0.12 * Math.sin(time * 3 + i), at.y, at.z + way.x * u + way.z * 0.12 * Math.cos(time * 3.4 + i), Math.min(0.34, 0.1 + width * 0.09) * swell)
      }
    }
    if (falls.length > 0) this.toss(dt, 0, DROPS / 3, this.near, 1.5, 0.5)
    else this.toss(dt, 0, DROPS / 3, [], 0, 0)
    this.nearest(lively ? edges : [], EDGES, eye)
    for (let e = 0; e < this.near.length; e++) {
      const { at, way, width } = this.near[e] as Break
      const size = Math.min(1.5, Math.max(0.16, width / 2.2))
      const long = size * 1.1
      for (let i = 0; i < TO_EDGE && slot < HEAPS; i++) {
        // Each heap is born at the edge, is left behind by it, sinks, and is born again.
        const turn = (run / long) * 0.55 + i / TO_EDGE + e * 0.37
        const life = Math.floor(turn)
        const age = turn - life
        const u = (chance(life, i + e * 7) - 0.5) * width * 0.78
        const back = age * long - 0.12 * size
        const r = (0.12 + 0.1 * chance(life + 9, i)) * size * Math.pow(Math.sin(Math.PI * age), 0.6) * stir
        this.heap(slot++, at.x - way.x * back - way.z * u, at.y, at.z - way.z * back + way.x * u, r)
      }
    }
    this.toss(dt, DROPS / 3, DROPS, stir > 0.35 ? this.near : [], 0.5 + speed * 0.12, 0.35 + speed * 0.16)
    while (slot < HEAPS) this.heap(slot++, 0, -9, 0, 0)
    this.mesh.visible = true
    this.mesh.instanceMatrix.needsUpdate = true
  }

  private nearest(from: readonly Break[], most: number, eye: THREE.Vector3): void {
    const { near } = this
    near.length = 0
    let past = -1
    while (near.length < most) {
      let best = SEEN * SEEN
      let next: Break | null = null
      for (const one of from) {
        const d = one.at.distanceToSquared(eye)
        if (d >= best || d < past || near.includes(one)) continue
        best = d
        next = one
      }
      if (!next) return
      near.push(next)
      past = best
    }
  }

  private heap(slot: number, x: number, y: number, z: number, r: number): void {
    this.mesh.setMatrixAt(slot, M.compose(X.set(x, y, z), Q.identity(), S.set(r * 1.2, r * 0.85, r * 1.2)))
  }

  /** Moves the drops of a range, and throws those that have landed up again at one of the breaks. */
  private toss(dt: number, from: number, to: number, at: readonly Break[], up: number, ahead: number): void {
    const { rng } = this
    for (let i = from; i < to; i++) {
      const drop = this.flying[i] as (typeof this.flying)[number]
      if (drop.size > 0) {
        drop.way.y -= GRAVITY * dt
        drop.at.addScaledVector(drop.way, dt)
        if (drop.at.y < drop.floor) drop.size = 0
      } else if (at.length > 0 && rng.chance(Math.min(1, dt * 5))) {
        const one = at[rng.int(0, at.length - 1)] as Break
        const u = rng.range(-0.45, 0.45) * one.width
        const strong = Math.min(1.3, 0.35 + one.width / 3)
        drop.at.set(one.at.x - one.way.z * u, one.at.y + 0.05, one.at.z + one.way.x * u)
        drop.way.set(one.way.x * ahead + rng.range(-0.5, 0.5), rng.range(0.9, 1.6) * up + 0.5, one.way.z * ahead + rng.range(-0.5, 0.5)).multiplyScalar(strong)
        drop.size = rng.range(0.022, 0.05) * Math.min(1.3, 0.5 + one.width / 3)
        drop.floor = one.at.y - 0.1
      }
      const fast = drop.way.length()
      if (drop.size > 0 && fast > 0.01) Q.setFromUnitVectors(UP, X.copy(drop.way).divideScalar(fast))
      else Q.identity()
      this.mesh.setMatrixAt(HEAPS + i, M.compose(drop.at, Q, S.set(drop.size, drop.size * (1 + Math.min(1, fast * 0.16)), drop.size)))
    }
  }
}
