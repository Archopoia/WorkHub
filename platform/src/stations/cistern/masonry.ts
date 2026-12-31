import * as THREE from 'three'
import { green } from '@/engine/kit/architecture/planting'
import { blend, limb, loaf, lump, revolve, type Point } from '@/engine/kit/architecture/forms'
import { FINISH, Mason } from '@/engine/kit/architecture/Mason'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { rockGeometry } from '@/engine/kit/rocks'
import { POOL } from '@/engine/kit/terraces/pool'
import { shaded } from '@/engine/kit/works/parts'
import { ink } from '@/engine/render/InkMaterial'
import { createRng } from '@/core/rng'
import { BAR, BEAM, COIL, CROWN, HALF, JAR, KERB, MASTHEAD, PULLEY, RIM_Z, TREE, type Lay } from './layout'

/** The gates of a terrace from left to right. None of them looks like water, and each is darker or lighter than the others. */
export const GATE_COLORS = [PAINT.crimson, PAINT.gold, PAINT.navy] as const

export function gateColor(lay: Lay, gate: number): string {
  return GATE_COLORS[lay.gates.length === 2 ? gate * 2 : gate] as string
}

/** A grate in the floor that swallows water: a pale lip around a dark slot. */
function gully(m: Mason, x: number, z: number, width: number): void {
  m.set(loaf(width / 2 + 0.24, 0.46, 0.2, [[0, 0], [0.02, 0.09], [0.08, 0.13]]), PAINT.bone, FINISH.plain, { at: [x, 0, z] })
  m.crate(x, z, [width / 2 + 0.2, 0.42], 0.13, { walkable: true })
  m.set(loaf(width / 2, 0.24, 0.16, [[0, 0], [0.02, 0.145]]), PAINT.night, { hatch: 0.1 }, { at: [x, 0, z], flat: true })
  const bars = Math.round(width / 0.32)
  for (let i = 0; i < bars; i++) m.set(new THREE.BoxGeometry(0.07, 0.05, 0.5), PAINT.gold, FINISH.plain, { at: [x + (i - (bars - 1) / 2) * 0.32, 0.15, z], flat: true })
}

/** Everything that stands still on a terrace: pulley posts, kerbs for the bars, grates under the frogs, posts for their beams, places on the copings. */
export function fittings(lay: Lay, { pours, marks }: { pours: readonly number[]; marks: boolean }): Prop {
  const m = new Mason()
  lay.gates.forEach((x, j) => {
    pulleyPost(m, x, PULLEY.z, PULLEY.high, gateColor(lay, j))
    kerbs(m, x, gateColor(lay, j))
    gully(m, x, COIL.z + 0.15, 1.5)
    paws(m, x)
  })
  for (const x of lay.pumps) pulleyPost(m, x, PULLEY.z, PULLEY.high, PAINT.turquoise)
  for (const x of pours) gully(m, x, -9.45, 2)
  if (marks) {
    for (const x of lay.pools) {
      // A collar with dark earth for the young tree, a glazed dish for the jar.
      m.set(revolve([[0.36, 0], [0.38, 0.1], [0.32, 0.15], [0.27, 0.09]], { sides: 16 }), PAINT.terracotta, FINISH.plain, { at: [x + TREE, 0.03, RIM_Z] })
      m.set(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 16), PAINT.bark, FINISH.plain, { at: [x + TREE, 0.1, RIM_Z], flat: true })
      m.set(revolve([[0.36, 0], [0.4, 0.05], [0.37, 0.12], [0.26, 0.08], [0, 0.07]], { sides: 18 }), PAINT.turquoise, FINISH.plain, { at: [x + JAR, 0.03, RIM_Z] })
    }
  }
  return { object: m.raise('fittings'), solids: m.solids }
}

/** Two low kerbs with three cradles in the colour of the gate. The bar lies across them, and where it lies tells how far its gate stands open. */
function kerbs(m: Mason, x: number, color: string): void {
  const [from, to] = [BAR.z - KERB.beyond, BAR.z + BAR.notch * 2 + KERB.beyond]
  const [z, half] = [(from + to) / 2, (to - from) / 2]
  for (const s of [-1, 1]) {
    m.set(loaf(0.14, half, 0.1, [[0, -0.05], [0, KERB.high - 0.05], [0.03, KERB.high]]), PAINT.sand, FINISH.plain, { at: [x + KERB.x * s, 0, z] })
    m.crate(x + KERB.x * s, z, [0.14, half], KERB.high, { walkable: true })
    for (const n of [0, 1, 2]) {
      const block = new THREE.Shape([[-0.17, 0], [-0.13, 0.19], [-0.07, 0.19], [-0.055, 0.115], [0, 0.09], [0.055, 0.115], [0.07, 0.19], [0.13, 0.19], [0.17, 0]].map(([a, b]) => new THREE.Vector2(a, b)))
      const cradle = new THREE.ExtrudeGeometry(block, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1).rotateY(Math.PI / 2)
      m.set(cradle, color, FINISH.plain, { at: [x + KERB.x * s, KERB.high - 0.01, BAR.z + BAR.notch * n] })
    }
  }
}

/** On the paws of a frog: a post with an axle for the beam that bars its mouth, and a forked one in which the beam comes to lie. */
function paws(m: Mason, x: number): void {
  const [foot, axle, fork] = [0.3, BEAM.z - 0.19, BEAM.z]
  const post = (at: number, z: number, top: number): void => {
    m.set(new THREE.CylinderGeometry(0.075, 0.1, top - foot, 10).translate(0, (top + foot) / 2, 0), PAINT.bark, FINISH.plain, { at: [at, 0, z] })
    m.post(at, z, 0.1, top)
  }
  post(x + BEAM.side, axle, BEAM.high + 0.12)
  m.set(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 10).rotateX(Math.PI / 2), PAINT.gold, FINISH.plain, { at: [x + BEAM.side, BEAM.high, axle + 0.14] })
  post(x - BEAM.side, fork, BEAM.high - 0.08)
  for (const s of [-1, 1]) m.set(limb([[0, -0.03, 0.03 * s], [0, 0.02, 0.12 * s], [0, 0.24, 0.13 * s]], [0.045, 0.045, 0.03], { sides: 7, steps: 6 }), PAINT.gold, FINISH.plain, { at: [x - BEAM.side, BEAM.high - 0.08, fork] })
}

/** A post with a wheel on top that leads a rope over the pools, striped so that one finds its gate. */
function pulleyPost(m: Mason, x: number, z: number, high: number, color: string, thick = 1): void {
  const parts = 6
  for (let i = 0; i < parts; i++) {
    const [r0, r1] = [(0.115 - i * 0.006) * thick, (0.115 - (i + 1) * 0.006) * thick]
    m.set(new THREE.CylinderGeometry(r1, r0, high / parts, 10).translate(0, (high / parts) * (i + 0.5), 0), i % 2 ? PAINT.bone : color, FINISH.plain, { at: [x, 0, z] })
  }
  m.set(revolve([[0.24, 0], [0.24, 0.06], [0.15, 0.16]].map(([r, y]): [number, number] => [(r as number) * thick, y as number]), { sides: 14 }), PAINT.sand, FINISH.plain, { at: [x, 0, z] })
  m.set(new THREE.TorusGeometry(0.15 * thick, 0.05 * thick, 8, 18).rotateY(Math.PI / 2), PAINT.gold, FINISH.plain, { at: [x, high + 0.1 * thick, z] })
  m.set(new THREE.CylinderGeometry(0.035 * thick, 0.035 * thick, 0.3 * thick, 8).rotateZ(Math.PI / 2), PAINT.bark, FINISH.plain, { at: [x, high + 0.1 * thick, z] })
  m.post(x, z, 0.14 * thick, high)
}

/** What stands on the crown around the great frog: the post that leads its rope up to the brow, and the dark throat in the rock behind its gate. */
export function throat(): Prop {
  const m = new Mason()
  pulleyPost(m, CROWN.rope, MASTHEAD.z, MASTHEAD.high, PAINT.crimson, 1.7)
  const [half, high, long] = [2.75, 4.5, 3.6]
  const z = CROWN.frog - 0.9 - long / 2
  m.set(new THREE.BoxGeometry(half * 2, high, 0.1), PAINT.night, { hatch: 0.1, line: 0 }, { at: [0, high / 2, z - long / 2 + 0.6], flat: true })
  for (const s of [-1, 1]) {
    m.set(new THREE.BoxGeometry(0.7, high + 0.7, long), PAINT.clay, FINISH.blocks, { at: [(half + 0.3) * s, (high + 0.7) / 2, z] })
    m.crate((half + 0.3) * s, z, [0.35, long / 2], high)
  }
  m.set(new THREE.BoxGeometry(half * 2 + 1.3, 0.7, long), PAINT.clay, FINISH.blocks, { at: [0, high + 0.35, z] })
  m.crate(0, z - 0.6, [half, long / 2 - 0.4], high)
  return { object: m.raise('throat'), solids: m.solids }
}

/** Stakes for ropes, all in one drawing. */
export function stakes(spots: ReadonlyArray<{ x: number; z: number; color?: string }>): Prop {
  const m = new Mason()
  for (const { x, z, color = PAINT.bark } of spots) {
    m.set(limb([[x, -0.1, z], [x + 0.015, 0.42, z], [x, 0.86, z]], [0.075, 0.062, 0.055], { sides: 8, steps: 5 }), PAINT.wood)
    m.set(new THREE.TorusGeometry(0.085, 0.032, 7, 14).rotateX(Math.PI / 2), color, FINISH.plain, { at: [x, 0.78, z] })
    m.set(new THREE.SphereGeometry(0.075, 9, 6), color, FINISH.plain, { at: [x, 0.89, z] })
    m.post(x, z, 0.1, 0.95)
  }
  return { object: m.raise('stakes'), solids: m.solids }
}

/** A door of two leaves at the head of the stairs; it hangs open or shut. */
export interface Wicket extends Prop {
  setOpen(value: number): void
}

export function wicket(width: number): Wicket {
  const object = new THREE.Group()
  const leaf = (s: number): THREE.Object3D => {
    const m = new Mason()
    const w = width / 2
    for (let i = 0; i < 5; i++) m.set(new THREE.BoxGeometry(w / 5 - 0.03, 0.86 + 0.16 * Math.sin((Math.PI * (i + 0.5)) / 5), 0.07), i % 2 ? PAINT.coral : PAINT.bone, FINISH.planks, { at: [-s * (w / 5) * (i + 0.5), 0.56, 0] })
    for (const y of [0.32, 0.78]) m.set(new THREE.BoxGeometry(w - 0.06, 0.08, 0.12), PAINT.bark, FINISH.plain, { at: [(-s * w) / 2, y, 0] })
    const door = m.raise('leaf')
    door.position.x = (s * width) / 2
    object.add(door)
    return door
  }
  const [right, left] = [leaf(1), leaf(-1)]
  return {
    object,
    solids: [],
    setOpen(value) {
      right.rotation.y = -value * 1.75
      left.rotation.y = value * 1.75
    },
  }
}

/** The rock out of which the garden is cut: walls of strata at both sides, a cliff behind the great sluice. */
export function cliffs(seed: number): Prop {
  const rng = createRng(seed).fork('cliffs')
  const object = new THREE.Group()
  const solids: Prop['solids'] = []
  const tones = [PAINT.terracotta, blend(PAINT.terracotta, PAINT.ochre, 0.5), blend(PAINT.coral, PAINT.clay, 0.5), PAINT.clay]
  const stand = (x: number, z: number, radius: number, height: number, style: 'mesa' | 'boulder' | 'needle', tone: number, turn = rng.range(0, 6)): void => {
    const mesh = shaded(new THREE.Mesh(rockGeometry({ seed: rng.int(1, 9999), radius, height, style }), ink({ color: tones[tone % tones.length] as string, pattern: 'strata', scale: 1.5, hatch: 0.9 })), true)
    mesh.position.set(x, 0, z)
    mesh.rotation.y = turn
    object.add(mesh)
    solids.push({ x, z, radius: radius * 0.98, top: height * 0.96 })
  }
  // The walls grow with the terraces they hold.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = 41 - i * 17 + rng.range(-1.5, 1.5)
      const height = 2.6 + i * 2.7 + rng.range(-0.6, 1.4)
      const radius = 4.6 + i * 0.55 + rng.range(-0.3, 0.7)
      stand(s * (HALF + 1.2 + radius * 1.12), z, radius, height, i === 0 ? 'boulder' : 'mesa', i + (s > 0 ? 0 : 1))
    }
  }
  // Behind the crown the rock keeps clear of the great frog, however it is shaped, and nothing leaves the island.
  const back = CROWN.z - CROWN.back
  stand(-12.6, back - 2.6, 6.3, 23, 'mesa', 1)
  stand(12.6, back - 2.8, 6.1, 20, 'mesa', 0)
  stand(0, back - 4.6, 5.8, 27.5, 'mesa', 2)
  stand(-26.5, back + 6, 7.6, 17, 'mesa', 3)
  stand(26.5, back + 5.4, 7.3, 15.5, 'mesa', 2)
  return { object, solids }
}

/** What is left of the plants after forty years without water, and pots without anything in them. */
export function witheredBeds(seed: number, spots: ReadonlyArray<readonly [x: number, z: number]>): THREE.Object3D {
  const m = new Mason()
  const rng = createRng(seed).fork('withered')
  const dead = blend(PAINT.wood, PAINT.iron, 0.35)
  for (const [x, z] of spots) {
    if (rng.chance(0.3)) continue
    const h = rng.range(0.35, 1.05)
    const lean = rng.range(0, 6.3)
    const tip = (t: number, far: number): [number, number, number] => [x + Math.sin(lean) * far * t, 0.25 + h * t, z + Math.cos(lean) * far * t]
    m.set(limb([tip(-0.3, 0.1), tip(0.5, 0.18), tip(1, 0.5)], [0.07, 0.05, 0.015], { sides: 5, steps: 5 }), dead)
    if (h > 0.6) m.set(limb([tip(0.45, 0.18), [x - Math.sin(lean) * 0.35, 0.25 + h * 0.85, z - Math.cos(lean) * 0.3]], [0.04, 0.012], { sides: 5, steps: 3 }), dead)
  }
  return m.raise('withered')
}

/** Raised beds along both sides of a terrace. */
export function beds(from: number, to: number): Prop {
  const m = new Mason()
  const [x, half] = [HALF - 1.02, (to - from) / 2]
  const z = (from + to) / 2
  for (const s of [-1, 1]) {
    m.set(loaf(0.86, half, 0.5, [[0, -0.05], [0, 0.3], [0.05, 0.36], [0.16, 0.36], [0.18, 0.26]], { open: true }), blend(PAINT.coral, PAINT.sand, 0.4), FINISH.earth, { at: [x * s, 0, z] })
    m.set(loaf(0.7, half - 0.16, 0.4, [[0, 0.1], [0.02, 0.27]]), blend(PAINT.bark, PAINT.clay, 0.45), FINISH.plain, { at: [x * s, 0, z], flat: true })
    m.crate(x * s, z, [0.86, half], 0.36, { walkable: true })
  }
  return { object: m.raise('beds'), solids: m.solids }
}

/** Curtains of leaves over the front of a terrace. They hang down from y = 0 and are unrolled by stretching them. */
export function curtains(xs: readonly number[], length: number, seed: number, tint: number): THREE.Object3D {
  const rng = createRng(seed).fork('curtains')
  const m = new Mason()
  for (const x of xs) {
    const strands = rng.int(3, 5)
    for (let i = 0; i < strands; i++) {
      const at = x + (i - (strands - 1) / 2) * 0.42 + rng.range(-0.1, 0.1)
      const long = length * rng.range(0.55, 1)
      const color = green(tint + (i % 2))
      m.set(limb([[at, 0.16, -0.5], [at, 0.14, 0], [at + 0.05, -long * 0.5, 0.1], [at, -long, 0.04]], [0.05, 0.045, 0.02], { sides: 5, steps: 8 }), color)
      for (let k = 0; k < long / 0.21; k++) {
        const s = k % 2 ? 1 : -1
        m.set(lump([0.17, 0.05, 0.11], k, { sides: 7, rows: 4 }), color, { pattern: 'leaf', scale: 0.5, hatch: 0.6, line: 0.6 }, { at: [at + s * 0.11, 0.02 - k * 0.21, 0.12], roll: s * -0.7, yaw: s * 0.3, pitch: 0.5 })
      }
    }
  }
  return m.raise('curtains')
}

/** What one takes hold of with both hands, and where they close on it. */
export interface Handle {
  readonly object: THREE.Object3D
  readonly right: THREE.Object3D
  readonly left: THREE.Object3D
}

/** A bar on a rope, bound with cloth where the hands go. */
export function handle(color: string, width = 1.16, thick = 1): Handle {
  const m = new Mason()
  const across = (r: number, long: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r * thick, r * thick, long, 9).rotateZ(Math.PI / 2)
  m.set(across(0.034, width), PAINT.wood)
  for (const s of [-1, 1]) {
    m.set(across(0.05, 0.19), color, FINISH.plain, { at: [0.2 * s, 0, 0] })
    m.set(new THREE.SphereGeometry(0.055 * thick, 9, 6), color, FINISH.plain, { at: [(width / 2) * s, 0, 0] })
  }
  m.set(new THREE.TorusGeometry(0.06, 0.022, 6, 14).rotateY(Math.PI / 2), PAINT.gold, FINISH.plain, { at: [0, 0.05, 0] })
  const object = m.raise('handle')
  const anchor = (x: number): THREE.Object3D => {
    const o = new THREE.Object3D()
    o.position.set(x, 0, 0)
    object.add(o)
    return o
  }
  return { object, right: anchor(0.2), left: anchor(-0.2) }
}

/** The beam that bars a gate. Its origin is the axle; a stone at the short end holds it upright until somebody pulls it over. */
export interface Beam {
  readonly object: THREE.Object3D
  /** Where a hand takes it. */
  readonly hand: THREE.Object3D
  /** 0 upright and out of the way, 1 across the mouth of the frog. */
  lay(value: number): void
}

export function gateBeam(color: string): Beam {
  const m = new Mason()
  const [below, above] = [0.5, 2 * BEAM.side + 0.2]
  // Squared timber, a little thinner towards its far end.
  m.set(new THREE.CylinderGeometry(0.085, 0.13, below + above, 4).rotateY(Math.PI / 4).translate(0, (above - below) / 2, 0), PAINT.wood)
  const band = (y: number, half: number, r: number): void => void m.set(new THREE.CylinderGeometry(r, r, half * 2, 4).rotateY(Math.PI / 4), color, FINISH.plain, { at: [0, y, 0] })
  band(above - 0.2, 0.14, 0.098)
  band(above - 0.62, 0.05, 0.102)
  band(BEAM.hand, 0.13, 0.122)
  m.set(loaf(0.2, 0.13, 0.09, [[0.03, 0], [0, 0.06], [0, 0.26], [0.05, 0.33]]), PAINT.sand, FINISH.plain, { at: [0, -below - 0.12, 0] })
  const object = m.raise('beam')
  const hand = new THREE.Object3D()
  hand.position.set(-0.03, BEAM.hand, 0.05)
  object.add(hand)
  return {
    object,
    hand,
    lay: (value) => {
      object.rotation.z = -0.1 + value * (Math.PI / 2 + 0.1)
    },
  }
}

/** A young tree in its pot. */
export function sapling(): THREE.Object3D {
  const m = new Mason()
  m.set(revolve([[0.13, 0], [0.19, 0.04], [0.23, 0.24], [0.25, 0.27], [0.2, 0.28], [0.18, 0.23], [0, 0.23]], { sides: 14 }), PAINT.terracotta)
  m.set(limb([[0, 0.2, 0], [0.05, 0.5, 0.02], [-0.02, 0.8, 0], [0.03, 1.02, 0.01]], [0.035, 0.028, 0.02, 0.012], { sides: 6, steps: 8 }), PAINT.bark)
  const leaf = { pattern: 'leaf', scale: 0.4, hatch: 0.6, line: 0.7 } as const
  m.set(lump([0.27, 0.14, 0.25], 3, { sides: 12, rows: 6, puffs: 5 }), PAINT.leaf, leaf, { at: [0.04, 1.08, 0] })
  m.set(lump([0.2, 0.1, 0.18], 5, { sides: 11, rows: 6, puffs: 5 }), PAINT.jade, leaf, { at: [-0.2, 0.84, 0.05] })
  m.set(lump([0.17, 0.09, 0.16], 8, { sides: 11, rows: 6, puffs: 5 }), PAINT.leaf, leaf, { at: [0.22, 0.72, -0.05] })
  return m.raise('sapling')
}

/** A digger's spade, standing on the point of its blade; its handle is this high. */
export const SPADE = 1.32

export function diggingSpade(color: string): THREE.Object3D {
  const m = new Mason()
  m.set(loaf(0.14, 0.02, 0.012, [[0.1, 0], [0.03, 0.09], [0, 0.2], [0, 0.36]], { perCorner: 2 }), color)
  m.set(new THREE.CylinderGeometry(0.02, 0.026, SPADE - 0.32, 8), PAINT.wood, FINISH.plain, { at: [0, 0.32 + (SPADE - 0.32) / 2, 0] })
  m.set(new THREE.CylinderGeometry(0.026, 0.026, 0.26, 8).rotateZ(Math.PI / 2), PAINT.gold, FINISH.plain, { at: [0, SPADE, 0] })
  m.set(new THREE.TorusGeometry(0.034, 0.018, 6, 12).rotateX(Math.PI / 2), PAINT.crimson, FINISH.plain, { at: [0, 0.42, 0] })
  return m.raise('spade')
}

/** Height of the water in the fish's jar. */
export const JAR_WATER = 0.4

/** A wide jar with water in it, for one fish. */
export function fishJar(): THREE.Object3D {
  const m = new Mason()
  m.set(revolve([[0.17, 0], [0.27, 0.06], [0.32, 0.22], [0.27, 0.38], [0.29, 0.45], [0.33, 0.47], [0.3, 0.5], [0.25, 0.46], [0.24, 0.4]], { sides: 18 }), PAINT.bone)
  m.set(revolve([[0.3, 0.14], [0.335, 0.17], [0.335, 0.25], [0.31, 0.29]], { sides: 18 }), PAINT.crimson)
  m.set(new THREE.CylinderGeometry(0.245, 0.245, 0.02, 18), PAINT.turquoise, { hatch: 0.1, glow: 0.3 }, { at: [0, JAR_WATER, 0], flat: true })
  return m.raise('jar')
}

/** The mouth of a pipe: it climbs over the coping behind a pool and pours down the steps, or drinks from the bottom through a long straw. Counted from the middle of the pool. */
export function neck(color: string, drinks = false): THREE.Object3D {
  const m = new Mason()
  const over: Point[] = [[0, -0.2, -5.05], [0, 0.4, -4.92], [0, 0.6, -4.42]]
  if (drinks) {
    // The straw lies on the edges of the steps.
    const slope = (z: number): Point => [0, 0.1 - ((POOL.half + z) * POOL.rise) / POOL.tread, z]
    m.set(limb([...over, [0, 0.36, -4.0], slope(-3.3), slope(-2.2), slope(-1.3)], [0.15, 0.14, 0.13, 0.12, 0.11, 0.11, 0.11], { sides: 9, steps: 26, side: [1, 0, 0] }), color)
    m.set(new THREE.SphereGeometry(0.17, 10, 8), PAINT.gold, FINISH.plain, { at: slope(-1.3) })
  } else {
    m.set(limb([...over, [0, 0.42, -3.98], [0, 0.2, NECK_MOUTH]], [0.16, 0.15, 0.145, 0.15, 0.17], { sides: 10, steps: 16, side: [1, 0, 0] }), color)
    m.set(new THREE.TorusGeometry(0.17, 0.04, 7, 16), PAINT.gold, FINISH.plain, { at: [0, 0.21, NECK_MOUTH], pitch: 1.15 })
  }
  m.set(new THREE.TorusGeometry(0.17, 0.035, 7, 16), PAINT.ochre, FINISH.plain, { at: [0, 0.58, -4.42] })
  return m.raise('neck')
}

/** Where water leaves the mouth of a pipe, counted from the middle of the pool. */
export const NECK_MOUTH = -3.86

/** Turns a prop into a larger one, or its mirror image, together with what it blocks. */
export function scaled<P extends Prop>(prop: P, size: number, side: 1 | -1 = 1): P {
  prop.object.scale.set(size * side, size, size)
  const solids = prop.solids.map((s) => ({
    ...s,
    x: s.x * size * side,
    z: s.z * size,
    top: s.top * size,
    ...(s.radius === undefined ? {} : { radius: s.radius * size }),
    ...(s.half ? { half: [s.half[0] * size, s.half[1] * size] as const } : {}),
    ...(s.bottom === undefined ? {} : { bottom: s.bottom * size }),
  }))
  return Object.assign(prop, { solids })
}
