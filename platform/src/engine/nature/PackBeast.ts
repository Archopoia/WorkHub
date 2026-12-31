import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid } from '@/engine/kit/prop'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, noise2, smoothstep } from '@/world/noise'
import { Sculpt, blend } from './Sculpt'

/** Colours of one beast and what its owner put on it. */
export interface BeastLook {
  coat: string
  /** Socks, mane and snout. */
  dark: string
  /** Blanket and its border. */
  cloth: string
  trim: string
  bags: string
}

const COAT: BeastLook = { coat: blend(PAINT.lavender, PAINT.sky, 0.35), dark: PAINT.plum, cloth: PAINT.crimson, trim: PAINT.gold, bags: PAINT.wood }

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)

/** Height of the spine, and lengths of the two halves of a leg: the knees stand above the back. */
const SPINE = 2.72
const THIGH = 1.8
const SHANK = 4.1
const ANKLE = 0.2
/** Order of the feet in a walk: left and right hind, left and right fore; share of a step on the ground. */
const LEGS = [
  { side: 1, end: -1, beat: 0 },
  { side: -1, end: -1, beat: 0.5 },
  { side: 1, end: 1, beat: 0.25 },
  { side: -1, end: 1, beat: 0.75 },
] as const
const DUTY = 0.66
/** How much each joint of the neck gives when it nods. */
const GIVE = [0.9, 0.7, 0.5] as const
const RIGHT = new THREE.Vector3(1, 0, 0)

interface Leg {
  thigh: THREE.Bone
  shank: THREE.Bone
  foot: THREE.Bone
  /** Where the foot is in this moment, relative to the animal: `floor` is the ground there, `swing` 0..1 how far it is in the air. */
  x: number
  z: number
  floor: number
  lift: number
  swing: number
}

const NECK = [V(0, 2.74, 1.2), V(0, 2.86, 1.86), V(0, 2.42, 2.42), V(0, 1.86, 2.68)] as const
const TAIL = [V(0, 2.86, -1.34), V(0, 2.42, -1.74), V(0, 1.86, -1.86)] as const

/** Collects body parts and ties each to the bones that move it. */
class Rig {
  readonly bones: THREE.Bone[] = []
  private readonly at: THREE.Vector3[] = []
  private readonly pieces: Array<{ geometry: THREE.BufferGeometry; chain: readonly number[] }> = []

  /** Adds a bone standing at a point of the resting animal. */
  bone(at: THREE.Vector3, parent?: number): number {
    const bone = new THREE.Bone()
    bone.position.copy(at)
    if (parent !== undefined) {
      bone.position.sub(this.at[parent] as THREE.Vector3)
      ;(this.bones[parent] as THREE.Bone).add(bone)
    }
    this.bones.push(bone)
    this.at.push(at.clone())
    return this.bones.length - 1
  }

  /** Dresses one bone, or bends the piece softly along several that follow each other. */
  dress(sculpt: Sculpt, ...chain: number[]): void {
    this.pieces.push({ geometry: sculpt.build(), chain })
  }

  build(material: THREE.Material): THREE.SkinnedMesh {
    const index: number[] = []
    const lists: Record<'position' | 'normal' | 'color' | 'part' | 'skinIndex' | 'skinWeight', number[]> = { position: [], normal: [], color: [], part: [], skinIndex: [], skinWeight: [] }
    const p = V(0, 0, 0)
    for (const { geometry, chain } of this.pieces) {
      const base = lists.part.length
      for (const name of ['position', 'normal', 'color', 'part'] as const) for (const v of geometry.getAttribute(name).array) lists[name].push(v)
      for (const i of (geometry.index as THREE.BufferAttribute).array) index.push(i + base)
      const position = geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < position.count; i++) {
        const s = this.along(p.fromBufferAttribute(position, i), chain)
        const from = clamp(Math.floor(s), 0, chain.length - 1)
        const to = Math.min(from + 1, chain.length - 1)
        const share = smoothstep(0, 1, clamp(s - from, 0, 1))
        lists.skinIndex.push(chain[from] as number, chain[to] as number, 0, 0)
        lists.skinWeight.push(1 - share, share, 0, 0)
      }
      geometry.dispose()
    }
    const g = new THREE.BufferGeometry()
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['part', 1], ['skinWeight', 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(lists[name], size))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(lists.skinIndex, 4))
    g.setIndex(index)
    const mesh = new THREE.SkinnedMesh(g, material)
    mesh.add(this.bones[0] as THREE.Bone)
    mesh.updateMatrixWorld(true)
    mesh.bind(new THREE.Skeleton(this.bones))
    // It never leaves this ball, so nobody has to measure it again.
    mesh.boundingSphere = new THREE.Sphere(V(0, 2.4, 0.4), 4.6)
    return mesh
  }

  /** How far along a chain of bones a point lies: 0 belongs to the first, 1 to the second... */
  private along(p: THREE.Vector3, chain: readonly number[]): number {
    let best = 0
    let near = Number.POSITIVE_INFINITY
    const d = V(0, 0, 0)
    const q = V(0, 0, 0)
    for (let i = 0; i + 1 < chain.length; i++) {
      const a = this.at[chain[i] as number] as THREE.Vector3
      const b = this.at[chain[i + 1] as number] as THREE.Vector3
      d.subVectors(b, a)
      const t = q.subVectors(p, a).dot(d) / d.lengthSq()
      const c = clamp(t, 0, 1)
      const distance = q.copy(a).addScaledVector(d, c).distanceTo(p)
      if (distance < near) {
        near = distance
        best = i + (i + 2 === chain.length ? Math.max(0, t) : c)
      }
    }
    return best - 0.5
  }
}

/**
 * A beast of burden as tall as a house door is wide: it carries its load low between four arched
 * legs, like a hammock, so nothing spills when it climbs a dune.
 */
export class PackBeast {
  readonly object = new THREE.Group()
  /** What it is doing: metres per second forwards. */
  readonly motion = { speed: 0 }
  /** Ground height under a world point; lets the feet follow slopes. */
  ground: ((x: number, z: number) => number) | null = null
  /** World point it looks at, or null to dream. */
  gaze: THREE.Vector3 | null = null
  /** What blocks the way while it stands still. */
  readonly solids: readonly LocalSolid[] = [{ x: 0, z: 0, half: [0.8, 1.5], bottom: 1.9, top: 3.4 }, ...LEGS.map(({ side, end }) => ({ x: side * 1.42, z: end * 1.5, radius: 0.32, top: 3.6 }))]

  private readonly mesh: THREE.SkinnedMesh
  private readonly load: THREE.Mesh
  private readonly crate: number
  private readonly bone: Record<'body' | 'head' | 'tail' | 'tailEnd' | 'bagL' | 'bagR', THREE.Bone> & { neck: THREE.Bone[]; legs: Leg[] }
  private time: number
  private phase = 0
  private going = 0
  private look = 0
  private nod = 0
  private readonly hip = V(0, 0, 0)
  private readonly foot = V(0, 0, 0)
  private readonly knee = V(0, 0, 0)
  private readonly reach = V(0, 0, 0)
  private readonly pole = V(0, 0, 0)
  private readonly axis = V(0, 0, 0)
  private readonly basis = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly q2 = new THREE.Quaternion()
  private readonly back = new THREE.Quaternion()

  constructor(
    look: Partial<BeastLook> = {},
    private readonly seed = 1,
  ) {
    const hues = { ...COAT, ...look }
    this.time = seed * 7.3
    const rig = new Rig()
    const body = rig.bone(V(0, SPINE, 0))
    const n1 = rig.bone(NECK[0], body)
    const n2 = rig.bone(NECK[1], n1)
    const n3 = rig.bone(NECK[2], n2)
    const head = rig.bone(NECK[3], n3)
    const t1 = rig.bone(TAIL[0], body)
    const t2 = rig.bone(TAIL[1], t1)
    const bagL = rig.bone(V(0.6, 3.0, 0), body)
    const bagR = rig.bone(V(-0.6, 3.0, 0), body)
    modelBody(rig, hues, body, [n1, n2, n3, head], [t1, t2])
    modelHead(rig, hues, head)
    modelTack(rig, hues, body, bagL, bagR)
    const legs = LEGS.map(({ side, end }, i) => {
      const hip = V(side * 0.46, SPINE + 0.04, end * 0.92)
      const thigh = rig.bone(hip, body)
      const shank = rig.bone(hip.clone().add(V(0, THIGH, 0)), thigh)
      const foot = rig.bone(hip.clone().add(V(0, THIGH - SHANK, 0)), shank)
      modelLeg(rig, hues, hip, 70 + i * 14, thigh, shank, foot)
      return { thigh, shank, foot }
    })
    const material = ink({ vertexColors: true, local: true, glow: 0.12, hatch: 0.8 })
    this.mesh = rig.build(material)
    this.mesh.castShadow = this.mesh.receiveShadow = true
    const b = (i: number): THREE.Bone => rig.bones[i] as THREE.Bone
    this.bone = { body: b(body), head: b(head), tail: b(t1), tailEnd: b(t2), bagL: b(bagL), bagR: b(bagR), neck: [b(n1), b(n2), b(n3)], legs: legs.map((l) => ({ thigh: b(l.thigh), shank: b(l.shank), foot: b(l.foot), x: 0, z: 0, floor: 0, lift: 0, swing: 0 })) }

    const crates = modelCrates(seed)
    this.crate = crates.corners
    this.load = new THREE.Mesh(crates.geometry, material)
    this.load.name = 'crates'
    this.load.castShadow = this.load.receiveShadow = true
    this.load.position.y = -SPINE
    this.bone.body.add(this.load)
    this.setLoad(0)
    this.object.name = 'pack beast'
    this.mesh.name = 'beast'
    this.object.add(this.mesh)
    this.update(0)
  }

  /** Stands it at a point; yaw 0 looks north (-z), as for people. */
  place(position: THREE.Vector3, yaw: number): void {
    this.object.position.copy(position)
    this.object.rotation.y = Math.PI - yaw
  }

  /** Number of crates on its back, 0..4. */
  setLoad(crates: number): void {
    const n = clamp(Math.round(crates), 0, 4)
    this.load.visible = n > 0
    this.load.geometry.setDrawRange(0, n * this.crate)
  }

  update(dt: number): void {
    this.time += dt
    const { speed } = this.motion
    const t = this.time
    this.going += (smoothstep(0.02, 0.5, speed) - this.going) * (1 - Math.exp(-5 * dt))
    const step = lerp(1.9, 3.5, clamp(speed / 5, 0, 1))
    this.phase = (this.phase + (speed * dt) / step) % 1
    const go = this.going
    const beat = this.phase * Math.PI * 2
    const { body, neck, head, tail, tailEnd, bagL, bagR, legs } = this.bone

    // Where the four feet are, and what the ground does under them.
    const cos = Math.cos(this.object.rotation.y)
    const sin = Math.sin(this.object.rotation.y)
    const base = this.object.position
    let mean = 0
    let slope = 0
    let bank = 0
    for (let i = 0; i < 4; i++) {
      const leg = legs[i] as Leg
      const { side, end, beat: offset } = LEGS[i] as (typeof LEGS)[number]
      const c = (this.phase + offset) % 1
      const down = c < DUTY
      const s = down ? c / DUTY : (c - DUTY) / (1 - DUTY)
      const along = down ? 0.5 - s : smoothstep(0, 1, s) - 0.5
      leg.x = side * (1.42 - 0.12 * go)
      leg.z = end * 1.42 + 0.12 + along * step * DUTY * go
      leg.swing = down ? 0 : Math.sin(s * Math.PI)
      leg.lift = leg.swing * (0.3 + 0.1 * speed) * go
      leg.floor = this.ground ? clamp(this.ground(base.x + leg.x * cos + leg.z * sin, base.z - leg.x * sin + leg.z * cos) - base.y, -1.6, 1.6) : 0
      mean += leg.floor / 4
      slope += (end * leg.floor) / 2
      bank += (side * leg.floor) / 2
    }
    const rise = Math.atan2(slope, 2.84)
    const tilt = Math.atan2(bank, 2.7)

    // The hammock: it sinks and rolls a little with every step.
    body.position.set(0.05 * Math.sin(beat) * go, SPINE + mean + 0.06 * Math.cos(beat * 2 + 0.6) * go + 0.018 * Math.sin(t * 1.4) * (1 - go), 0)
    body.rotation.set(-rise * 0.8 + 0.02 * Math.sin(beat * 2) * go, 0.03 * Math.sin(beat) * go, tilt * 0.7 + 0.045 * Math.sin(beat + 0.4) * go)
    body.updateMatrix()
    this.back.copy(body.quaternion).invert()
    for (let i = 0; i < 4; i++) this.stand(legs[i] as Leg, LEGS[i] as (typeof LEGS)[number])

    // The neck swings against the steps; at rest it looks about, and now and then sniffs the sand.
    const wander = noise2(t * 0.13, 2.7, this.seed + 3)
    const sniff = smoothstep(0.12, 0.4, noise2(t * 0.09, 9.1, this.seed + 4)) * (1 - go)
    let aim = wander * 0.7 * (1 - go * 0.7)
    let dip = sniff * 0.36 - go * 0.2 + 0.03 * Math.sin(t * 0.9)
    if (this.gaze) {
      const dx = this.gaze.x - base.x
      const dz = this.gaze.z - base.z
      const x = dx * cos - dz * sin
      const z = dx * sin + dz * cos
      const angle = Math.atan2(x, z - 2)
      if (Math.abs(angle) < 2.1) {
        aim = clamp(angle, -1.15, 1.15)
        dip = clamp((1.5 - (this.gaze.y - base.y)) * 0.12, -0.25, 0.2)
      }
    }
    const ease = 1 - Math.exp(-2.4 * dt)
    this.look += (aim - this.look) * ease
    this.nod += (dip - this.nod) * ease
    for (let i = 0; i < 3; i++) (neck[i] as THREE.Bone).rotation.set(this.nod * (GIVE[i] as number) + 0.05 * Math.sin(beat * 2 - i * 0.7) * go, this.look * 0.3, 0.03 * Math.sin(beat - i * 0.6) * go, 'YXZ')
    head.rotation.set(-this.nod * 1.4 + 0.05 * Math.sin(beat * 2 - 2) * go, this.look * 0.28, 0.1 * noise2(t * 0.2, 4.4, this.seed + 5), 'YXZ')

    tail.rotation.set(0.12 * Math.sin(t * 0.8), 0, 0.2 * Math.sin(t * 1.3 + this.seed) + 0.12 * Math.sin(beat) * go)
    tailEnd.rotation.set(0.1 * Math.sin(t * 0.8 - 0.8), 0, 0.3 * Math.sin(t * 1.3 + this.seed - 0.9))
    bagL.rotation.z = 0.03 + 0.07 * Math.sin(beat * 2 - 0.7) * go
    bagR.rotation.z = -0.03 + 0.07 * Math.sin(beat * 2 - 0.4) * go
  }

  dispose(): void {
    this.object.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.skeleton.dispose()
    this.load.geometry.dispose()
  }

  /** Bends one leg so that its foot stands where it should and its knee points up and out. */
  private stand(leg: Leg, { side, end }: (typeof LEGS)[number]): void {
    const { hip, foot, knee, reach, pole, axis, q, q2, back } = this
    hip.copy(leg.thigh.position).applyMatrix4(this.bone.body.matrix)
    foot.set(leg.x, leg.floor + leg.lift + ANKLE, leg.z)
    reach.subVectors(foot, hip)
    const d = clamp(reach.length(), SHANK - THIGH + 0.04, SHANK + THIGH - 0.04)
    reach.normalize()
    pole.set(side * 0.9, 1, end * 0.5).addScaledVector(reach, -pole.dot(reach)).normalize()
    const cosine = (THIGH * THIGH + d * d - SHANK * SHANK) / (2 * THIGH * d)
    knee.copy(hip).addScaledVector(reach, cosine * THIGH).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - cosine * cosine)) * THIGH)
    foot.copy(hip).addScaledVector(reach, d)
    axis.crossVectors(reach, pole).normalize()
    // Thigh: +y runs from hip to knee. Shank: -y runs from knee to ankle.
    this.frame(reach.subVectors(knee, hip).normalize(), q)
    leg.thigh.quaternion.copy(back).multiply(q)
    this.frame(reach.subVectors(knee, foot).normalize(), q2)
    leg.shank.quaternion.copy(q.invert()).multiply(q2)
    // The foot stays flat, and droops while it swings.
    leg.foot.quaternion.copy(q2.invert()).multiply(q.setFromAxisAngle(RIGHT, leg.swing * 0.5))
  }

  /** Rotation of a bone that points along `up` and bends around the axis of its leg. */
  private frame(up: THREE.Vector3, out: THREE.Quaternion): void {
    const forward = this.pole.crossVectors(this.axis, up).normalize()
    out.setFromRotationMatrix(this.basis.makeBasis(this.axis, up, forward))
  }
}

function modelBody(rig: Rig, { coat, dark }: BeastLook, body: number, neck: readonly [number, number, number, number], tail: readonly [number, number]): void {
  const trunk = new Sculpt()
  // The belly hangs, the back is flat: a boat between four masts.
  trunk.tube([V(0, 2.92, -1.42), V(0, 2.82, -1.0), V(0, 2.68, -0.2), V(0, 2.7, 0.6), V(0, 2.82, 1.3)], (t) => 0.66 * Math.pow(Math.sin(Math.PI * (0.13 + t * 0.74)), 0.62), { color: coat, part: 0, sides: 16, steps: 12, cap: true, oval: 1.04, flute: (a) => 1 - 0.07 * Math.cos(a * 2) })
  trunk.ball([0, 2.9, -1.3], 0.42, coat, 0, { sides: 16, rows: 10, squash: [1, 1, 0.86] })
  rig.dress(trunk, body)
  const throat = new Sculpt()
  throat.tube([V(0, 2.72, 0.95), V(0, 2.84, 1.45), V(0, 2.82, 1.95), V(0, 2.36, 2.46), V(0, 1.84, 2.7)], (t) => lerp(0.42, 0.15, Math.pow(t, 0.7)), { color: coat, part: 0, sides: 12, steps: 14 })
  // A mane of stiff leaves.
  for (let i = 0; i < 6; i++) {
    const t = i / 5
    const at = [V(0, 3.12, 1.3), V(0, 3.2, 1.62), V(0, 3.13, 1.94), V(0, 2.88, 2.24), V(0, 2.55, 2.5), V(0, 2.2, 2.7)][i] as THREE.Vector3
    throat.leaf({ at: [0, at.y - 0.05, at.z - 0.05], yaw: 0, length: lerp(0.5, 0.3, t), width: 0.12, rise: 1.75 - t * 1.25, bend: 0.5, steps: 3, roll: Math.PI / 2, color: dark, part: 20 + i, flat: true })
  }
  rig.dress(throat, body, ...neck)
  const end = new Sculpt()
  end.tube([V(0, 2.98, -1.24), V(0, 2.72, -1.62), V(0, 2.3, -1.82), V(0, 1.96, -1.86)], (t) => 0.13 - 0.085 * t, { color: coat, part: 0, sides: 8, steps: 8 })
  end.tube([V(0, 2.1, -1.85), V(0, 1.82, -1.88), V(0, 1.44, -1.86)], (t) => 0.19 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) + 0.01, { color: dark, part: 28, sides: 8, steps: 6, point: true })
  rig.dress(end, body, ...tail)
}

function modelHead(rig: Rig, { coat, dark, trim }: BeastLook, head: number): void {
  const s = new Sculpt()
  const pale = blend(coat, PAINT.bone, 0.55)
  // A long bell of a head that ends in soft lips.
  s.tube([V(0, 2.02, 2.56), V(0, 1.86, 2.78), V(0, 1.56, 2.98), V(0, 1.2, 3.08)], (t) => [0.17, 0.27, 0.27, 0.2, 0.17][Math.min(4, Math.round(t * 4))] as number, { color: coat, part: 0, sides: 12, steps: 4, cap: true })
  s.tube([V(0, 1.32, 3.05), V(0, 1.14, 3.1), V(0, 0.98, 3.12)], (t) => 0.2 + 0.05 * Math.sin(t * Math.PI), { color: dark, part: 30, sides: 12, steps: 4, cap: true })
  for (const side of [-1, 1]) {
    // Sleepy eyes: half of each hides under a lid.
    s.ball([side * 0.225, 1.66, 2.99], 0.092, PAINT.bone, 32 + side, { sides: 12, rows: 8 })
    s.ball([side * 0.272, 1.645, 3.03], 0.052, PAINT.night, 36 + side, { sides: 10, rows: 6 })
    s.ball([side * 0.225, 1.7, 2.982], 0.112, coat, 40 + side, { sides: 12, rows: 6, squash: [1, 0.66, 1], turn: [0.3, 0, -side * 0.3] })
    s.ball([side * 0.1, 1.1, 3.3], 0.032, PAINT.night, 44 + side, { sides: 6, rows: 4 })
    // Ears like long leaves.
    s.leaf({ at: [side * 0.16, 1.98, 2.7], yaw: side * 1.35, length: 0.92, width: 0.2, rise: 0.55, bend: 1.7, steps: 7, roll: side * -0.75, fold: 0.15, color: coat, under: pale, part: 48 + side })
  }
  s.tube([V(0.02, 1.52, 2.7), V(0, 1.36, 2.72)], () => 0.02, { color: dark, part: 52, sides: 5, steps: 1 })
  s.lathe([[0.1, -0.16], [0.085, -0.06], [0.05, 0], [0.0001, 0.015]], { colors: [trim], part: 53, sides: 12, matrix: new THREE.Matrix4().makeTranslation(0, 1.36, 2.72) })
  s.lathe([[0.0001, -0.155], [0.1, -0.16]], { colors: [PAINT.night], part: 54, sides: 12, matrix: new THREE.Matrix4().makeTranslation(0, 1.36, 2.72) })
  rig.dress(s, head)
}

function modelTack(rig: Rig, { cloth, trim, bags }: BeastLook, body: number, bagL: number, bagR: number): void {
  const s = new Sculpt()
  // The blanket is a saddle-shaped shell with a border.
  const shell = (from: number, to: number, angle: number, radius: number, color: string, part: number, sag = 0): void => {
    const g = new THREE.BufferGeometry()
    const position: number[] = []
    const index: number[] = []
    const rows = 10
    const columns = 14
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= columns; c++) {
        const z = lerp(from, to, r / rows)
        const a = lerp(-angle, angle, c / columns)
        const wide = radius * (0.94 + 0.05 * Math.cos(z * 1.1))
        const droop = sag * Math.pow(Math.abs(a) / angle, 3) * Math.abs(Math.sin((r / rows) * Math.PI * 3))
        position.push(Math.sin(a) * wide * 1.04, 2.72 + Math.cos(a) * wide * 0.98 - droop + 0.04 * z * z, z)
        if (r < rows && c < columns) {
          const i = r * (columns + 1) + c
          index.push(i, i + columns + 1, i + 1, i + 1, i + columns + 1, i + columns + 2)
        }
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setIndex(index)
    s.add(g, color, part)
  }
  shell(-0.92, 0.94, 1.9, 0.72, trim, 56, 0.05)
  shell(-0.78, 0.8, 1.68, 0.775, cloth, 57)
  // Pack frame for the crates, tied round the belly.
  for (const z of [-0.5, 0.52]) {
    s.tube([V(-0.78, 3.42, z), V(0.78, 3.42, z)], () => 0.055, { color: PAINT.bark, part: 58, sides: 7, steps: 1, cap: true })
    s.tube(Array.from({ length: 9 }, (_, i) => V(Math.sin(0.8 + (i / 8) * 4.68) * 0.8, 2.72 + Math.cos(0.8 + (i / 8) * 4.68) * 0.77, z)), () => 0.035, { color: PAINT.bark, part: 59, sides: 5, steps: 14 })
  }
  for (const x of [-0.5, 0, 0.5]) s.add(new THREE.BoxGeometry(0.34, 0.06, 1.36).translate(x, 3.49, 0.01), PAINT.wood, 60 + Math.round(x * 2))
  rig.dress(s, body)
  for (const side of [1, -1]) {
    const bag = new Sculpt()
    for (const z of [-0.36, 0.38]) {
      const id = 62 + (z > 0 ? 3 : 0)
      bag.ball([side * 0.88, 2.5, z], 0.34, bags, id, { squash: [0.58, 1.02, 0.96], sides: 12, rows: 8 })
      bag.ball([side * 0.9, 2.66, z], 0.345, blend(bags, PAINT.bark, 0.45), id + 1, { squash: [0.62, 0.68, 1.02], sides: 12, rows: 6 })
      bag.ball([side * 1.11, 2.5, z], 0.055, trim, id + 2, { sides: 8, rows: 5 })
    }
    bag.tube([V(side * 0.5, 3.34, 0.01), V(side * 0.74, 3.12, 0.01), V(side * 0.84, 2.84, 0.01)], () => 0.05, { color: PAINT.bark, part: 68, sides: 5, steps: 4 })
    rig.dress(bag, side > 0 ? bagL : bagR)
  }
}

function modelLeg(rig: Rig, { coat, dark }: BeastLook, hip: THREE.Vector3, part: number, thigh: number, shank: number, foot: number): void {
  const at = (y: number): THREE.Vector3 => V(hip.x, hip.y + y, hip.z)
  const upper = new Sculpt()
  upper.tube([at(-0.12), at(0.3), at(1.0), at(THIGH)], (t) => lerp(0.34, 0.15, Math.pow(t, 0.75)), { color: coat, part, sides: 11, steps: 8, cap: true })
  upper.ball([hip.x, hip.y - 0.08, hip.z], 0.35, coat, part, { sides: 12, rows: 8 })
  rig.dress(upper, thigh)
  const lower = new Sculpt()
  const pale = blend(coat, PAINT.bone, 0.62)
  // A round kneecap, a thin shank, a striped sock.
  lower.ball([hip.x, hip.y + THIGH, hip.z], 0.215, pale, part + 1, { sides: 12, rows: 8 })
  lower.tube([at(THIGH - 0.06), at(THIGH - 0.8), at(THIGH - 1.9), at(THIGH - 2.7)], (t) => lerp(0.15, 0.1, t) + 0.035 * Math.sin(t * Math.PI * 0.9), { color: coat, part: part + 2, sides: 10, steps: 6 })
  lower.lathe([[0.112, THIGH - SHANK - 0.02], [0.118, THIGH - 3.72], [0.115, THIGH - 3.5], [0.112, THIGH - 3.24], [0.108, THIGH - 3.02], [0.102, THIGH - 2.66]], { colors: [dark, pale, dark, pale, dark], part: part + 3, sides: 10, matrix: new THREE.Matrix4().makeTranslation(hip.x, hip.y, hip.z) })
  rig.dress(lower, shank)
  const pad = new Sculpt()
  const ground = hip.y + THIGH - SHANK - ANKLE
  // Broad soft pads that do not sink into sand.
  pad.lathe([[0.36, 0], [0.4, 0.05], [0.33, 0.14], [0.16, 0.24], [0.1, 0.3]], { colors: [pale], part: part + 5, sides: 16, matrix: new THREE.Matrix4().makeTranslation(hip.x, ground, hip.z + 0.05) })
  for (const a of [-0.55, 0, 0.55]) pad.ball([hip.x + Math.sin(a) * 0.36, ground + 0.07, hip.z + 0.05 + Math.cos(a) * 0.36], 0.085, dark, part + 6 + Math.round(a * 2), { sides: 8, rows: 5, squash: [1, 0.8, 1.2] })
  rig.dress(pad, foot)
}

/** Four crates one after the other in one geometry, so that a load is a matter of how much is drawn. */
function modelCrates(seed: number): { geometry: THREE.BufferGeometry; corners: number } {
  const rng = createRng(`crates ${seed}`)
  const places = [
    { at: V(0.02, 3.78, 0.36), size: V(1.0, 0.52, 0.66), yaw: 0.04 },
    { at: V(-0.02, 3.78, -0.36), size: V(0.94, 0.52, 0.64), yaw: -0.06 },
    { at: V(0.05, 4.27, 0.05), size: V(0.78, 0.46, 0.86), yaw: 0.1 },
    { at: V(-0.04, 4.69, 0), size: V(0.6, 0.38, 0.56), yaw: -0.24 },
  ]
  const s = new Sculpt()
  const marks = rng.shuffle([PAINT.turquoise, PAINT.coral, PAINT.gold, PAINT.jade])
  let corners = 0
  places.forEach(({ at, size, yaw }, i) => {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(at)
    const wood = i % 2 ? PAINT.wood : blend(PAINT.wood, PAINT.sand, 0.5)
    const id = i * 6
    s.add(new THREE.BoxGeometry(size.x, size.y, size.z), wood, id, m.clone())
    // Corner posts, a rope around, and the mark of whoever sent it.
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.add(new THREE.BoxGeometry(0.09, size.y + 0.03, 0.09).translate((x * size.x) / 2, 0, (z * size.z) / 2), PAINT.bark, id + 1, m.clone())
    s.add(new THREE.BoxGeometry(size.x + 0.05, 0.05, size.z + 0.05).translate(0, size.y * 0.24, 0), PAINT.cream, id + 2, m.clone())
    for (const side of [-1, 1]) s.add(new THREE.CylinderGeometry(size.y * 0.21, size.y * 0.21, 0.05, 14).rotateZ(Math.PI / 2).translate((side * size.x) / 2, -size.y * 0.12, 0), marks[i] as string, id + 3, m.clone())
    if (i === 0) corners = s.triangles * 3
  })
  return { geometry: s.build(), corners }
}
