import * as THREE from 'three'
import { campfire, bedroll, birdcage, bowl, crate, chair, jar, lantern, plantPot, rug, type Lamp } from '@/engine/kit/furnishing'
import { parasol } from '@/engine/kit/goods/canopy'
import { PAINT } from '@/engine/kit/paint'
import { boat } from '@/engine/kit/architecture/forms'
import { drape, group, piece, put } from '../shared/scenery'
import type { Thing } from './rules'

/** What people at the evening fire hold up, carry or leave lying beside a rope. */

const box = (w: number, h: number, d: number, color: string): THREE.Mesh => piece(new THREE.BoxGeometry(w, h, d), color)
const ball = (r: number, color: string): THREE.Mesh => piece(new THREE.SphereGeometry(r, 12, 9), color)
const pole = (r: number, h: number, color: string): THREE.Mesh => piece(new THREE.CylinderGeometry(r, r, h, 9), color)
const row = (n: number, gap: number, make: (i: number) => THREE.Object3D, y = 0): THREE.Object3D[] => Array.from({ length: n }, (_, i) => put(make(i), (i - (n - 1) / 2) * gap, y, 0))
const beam = (w = 1.9): THREE.Mesh => piece(new THREE.CylinderGeometry(0.05, 0.05, w, 8).rotateZ(Math.PI / 2), PAINT.wood)

/** Held overhead; the origin is where the hands close, two metres wide. */
const OVERHEAD: ReadonlyArray<() => THREE.Object3D> = [
  () => group(beam(), put(drape(0.16, 0.42, PAINT.crimson), 0.35, 0, 0)),
  () => group(put(piece(boat({ length: 2.3, beam: 0.9, depth: 0.45 }).rotateX(Math.PI), PAINT.turquoise, { pattern: 'plank', scale: 0.2, side: THREE.DoubleSide }), 0, 0.42, -0.4), beam()),
  () => group(beam(), ...row(7, 0.27, (i) => ball(0.12, i % 3 ? PAINT.coral : PAINT.gold), 0.13), ...row(5, 0.4, () => ball(0.2, PAINT.moss), 0.28)),
  () => group(put(box(1.9, 0.07, 1, PAINT.jade), 0, 0.05, -0.45), ...row(4, 0.24, () => ball(0.09, PAINT.bone), -0.9)),
  () => group(beam(), put(drape(1.9, 0.5, PAINT.plum), 0, 0, 0.02), put(piece(new THREE.ConeGeometry(1.1, 0.8, 4, 1, true).rotateY(Math.PI / 4), PAINT.plum, { side: THREE.DoubleSide }), 0, 0.42, -0.6)),
  () => group(put(box(1.5, 0.08, 0.7, PAINT.ochre), 0, 0.06, -0.2), put(ball(0.12, PAINT.azure), 0.3, 0.25, -0.2)),
  () => group(put(box(1.9, 0.07, 0.36, PAINT.wood), 0, 0.05, 0), ...row(6, 0.3, () => ball(0.13, PAINT.ochre), 0.17)),
  () => group(beam(), ...row(5, 0.36, (i) => pole(0.09 + 0.02 * (i % 3), 0.2, i % 2 ? PAINT.iron : PAINT.gold), -0.18)),
]

/** Carried before the face; the origin is between the hands. */
const BEFORE: ReadonlyArray<() => THREE.Object3D> = [
  () => group(...[0, 1, 2, 3].map((i) => put(pole(0.3 - 0.03 * i, 0.26, [PAINT.rose, PAINT.azure, PAINT.gold, PAINT.plum][i] as string), 0, i * 0.27 - 0.1, 0))),
  () => put(box(1, 1.5, 0.2, PAINT.azure), 0, 0.3, 0),
  () => group(...[0, 1, 2].map((i) => put(birdcage().object, 0, i * 0.5 - 0.35, 0))),
  () => group(put(box(0.9, 1.7, 0.08, PAINT.crimson), 0, 0.2, 0), put(ball(0.07, PAINT.gold), 0.25, 0.3, 0.08)),
  () => put(plantPot().object, 0, -0.2, 0),
  () => put(piece(new THREE.CylinderGeometry(0.52, 0.52, 0.5, 18).rotateX(Math.PI / 2), PAINT.coral), 0, 0.25, 0),
  () => put(pole(0.2, 1.8, PAINT.crimson), 0, 0.3, 0),
  () => {
    const c = chair().object
    c.rotation.x = Math.PI
    return group(put(c, 0, 1.1, 0))
  },
]

export const loadOf = (family: 0 | 1, what: number): THREE.Object3D => (family === 0 ? OVERHEAD : BEFORE)[what % 8]?.() ?? beam()

/** A forked stick as long as a person is tall, standing on its foot. */
export function forkedStick(): THREE.Group {
  const fork = (side: number): THREE.Object3D => {
    const f = piece(new THREE.CylinderGeometry(0.025, 0.03, 0.26, 6).translate(0, 0.13, 0), PAINT.gold)
    f.rotation.z = side * 0.6
    f.position.y = 1.68
    return f
  }
  return group(put(piece(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 8), PAINT.gold), 0, 0.85, 0), fork(1), fork(-1))
}

export interface Lying {
  object: THREE.Object3D
  /** 0 as it was found, 1 put right. */
  set(k: number): void
  frame(dt: number, time: number): void
}


/** The thing beside a rope: out of order, or only meant to look like that. */
export function lying({ kind, wrong }: Thing): Lying {
  if (kind === 0) {
    const pot = jar({ shape: 'round', height: 0.7 }).object
    const puddle = piece(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), PAINT.azure, { line: 0.4 })
    puddle.position.set(-0.8, 0.03, 0)
    const birds = [0, 1, 2].map((i) => put(group(put(ball(0.09, PAINT.sky), 0, 0.1, 0), put(ball(0.055, PAINT.navy), 0.08, 0.19, 0)), -0.95 - 0.1 * i, 0, i * 0.26 - 0.26))
    const wedges = [-0.34, 0.34].map((z) => put(box(0.5, 0.2, 0.14, PAINT.wood), -0.3, 0.1, z))
    const object = group(pot, ...(wrong ? [puddle] : [...wedges, ...birds]))
    let k = 0
    return {
      object,
      set: (v) => {
        k = v
        pot.rotation.z = (1 - v) * (Math.PI / 2 - 0.12)
        pot.position.set(0, (1 - v) * 0.3, 0)
      },
      frame: (dt, time) => {
        if (wrong && k < 0.5) puddle.scale.setScalar(Math.min(1.3, puddle.scale.x + dt * 0.02))
        birds.forEach((b, i) => (b.rotation.z = k < 0.5 ? Math.max(0, Math.sin(time * 5 + i * 2)) * 0.5 : 0))
      },
    }
  }
  if (kind === 1) {
    const lamp: Lamp = lantern({ on: true })
    const smoke = [0, 1, 2].map(() => piece(new THREE.SphereGeometry(0.16, 8, 6), PAINT.iron, { line: 0.4, hatch: 0 }))
    const feet = [-0.13, 0.13].map((z) => put(ball(0.1, PAINT.skinB), 1.05, 0.32, z))
    const sheet = put(bedroll().object, 1.9, 0, 0, Math.PI / 2)
    const hook = group(put(pole(0.05, 1.9, PAINT.bark), 0, 0.95, -0.7), put(box(0.07, 0.07, 0.75, PAINT.bark), 0, 1.86, -0.36))
    const straw = put(piece(new THREE.ConeGeometry(0.7, 0.24, 9), PAINT.lemon, { pattern: 'thatch', scale: 0.2 }), 0, 0.1, 0)
    const object = group(lamp.object, hook, ...(wrong ? [straw, ...smoke] : [put(pole(0.28, 0.04, PAINT.bone), 0, 0.03, 0), sheet, ...feet]))
    let k = 0
    return {
      object,
      set: (v) => {
        k = v
        lamp.object.rotation.z = wrong ? (1 - v) * 1.4 : 0
        lamp.object.position.set(0, 0.06 + (wrong ? 0.24 * (1 - v) : 0) + v * 1.2, 0)
      },
      frame: (_, time) =>
        smoke.forEach((s, i) => {
          const u = (time * 0.35 + i / 3) % 1
          s.visible = k < 0.5
          s.position.set(Math.sin(time + i) * 0.12, 0.3 + u * 1.5, 0.1)
          s.scale.setScalar(0.5 + u)
        }),
    }
  }
  if (kind === 2) {
    const shade = parasol({ shade: 'side' })
    shade.object.scale.setScalar(1.6)
    const bowls = [0, 1, 2].map((i) => put(bowl().object, 1.4 + i * 0.3, 0.55, 0.1))
    const candles = [0, 1, 2, 3].map((i) => put(group(put(pole(0.05, 0.24, PAINT.bone), 0, 0.12, 0), put(piece(new THREE.SphereGeometry(0.05, 7, 6), PAINT.lemon, { glow: 1 }), 0, 0.3, 0)), i * 0.24 - 0.36, 0, -0.75))
    const pegs = [-0.6, 0.6].map((x) => put(pole(0.04, 0.4, PAINT.bark), x, 0.2, 0.3))
    const object = group(shade.object, ...(wrong ? [put(box(1.1, 0.5, 0.5, PAINT.wood), 1.7, 0.25, 0.1), ...bowls] : [...candles, ...pegs]))
    let k = 0
    return {
      object,
      set: (v) => {
        k = v
        shade.open(1 - v)
      },
      frame: (_, time) => {
        if (!wrong) return
        const roll = k < 0.5 ? Math.sin(time * 1.4) * 0.5 : 0
        shade.object.position.x = roll
        shade.roll(roll)
        bowls.forEach((b, i) => (b.position.y = k < 0.5 && (time * 0.4 + i / 3) % 1 > 0.7 ? 0.12 : 0.55))
      },
    }
  }
  const mat = rug({ width: 1.8, depth: 1.1 }).object
  const fire = campfire({ lit: true })
  fire.object.scale.setScalar(0.6)
  fire.object.position.x = wrong ? -1.05 : 0
  const pegs = [[-0.95, -0.6], [0.95, -0.6], [-0.95, 0.6], [0.95, 0.6]].map(([x, z]) => put(pole(0.04, 1.2, PAINT.bark), x as number, 0.6, z as number))
  const moths = [0, 1, 2, 3].map(() => piece(new THREE.TetrahedronGeometry(0.06), PAINT.bone))
  const object = group(mat, fire.object, ...(wrong ? [] : [...pegs, ...moths]))
  let k = 0
  return {
    object,
    set: (v) => {
      k = v
      mat.position.set(v * 1.6, wrong ? 0.03 : 1.15 * (1 - v) + 0.03, 0)
      mat.rotation.z = wrong ? -0.06 * (1 - v) : 0
    },
    frame: (dt, time) => {
      fire.update(dt, time)
      moths.forEach((m, i) => {
        const u = (time * 0.25 + i / 4) % 1
        m.visible = k < 0.5
        m.position.set(Math.sin(i * 2 + u * 7) * 0.7, 1.2 + u * 1.3, Math.cos(i * 3 + u * 5) * 0.5)
      })
    },
  }
}

/** A trunk with a strap, a little over knee high. */
export function trunk(): THREE.Object3D {
  return group(put(crate({ size: 0.8, color: PAINT.ochre }).object, 0, 0, 0))
}

