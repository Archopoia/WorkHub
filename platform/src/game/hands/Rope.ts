import type { Text } from '@/i18n/text'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PAINT } from '@/engine/kit/paint'
import type { Worker } from '@/engine/player/stance'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, smoothstep } from '@/world/noise'
import type { Destination, Feel, Held, Load, Reachable } from './reach'

export interface PostSpec {
  id: string
  /** What the key says beside it. */
  says?: Text
  /** Where a rope is tied, world space. */
  at: THREE.Vector3
  reach?: number
  /** Somebody there will not have a rope of this coil right now: it stays in the hand that offers it. */
  declines?(coil: string): boolean
  declined?(coil: string, by: Worker): void
  /** A rope that is tied here cannot be taken again. */
  keeps?(coil: string): boolean
}

/** A stake, a rail, a ring in a wall: something a rope can be tied to. */
export class Post implements Destination {
  readonly touch = 'tie'
  readonly id: string
  readonly reach: number
  readonly ropes: Rope[] = []

  get says(): Text | undefined {
    return this.spec.says
  }

  constructor(readonly spec: PostSpec) {
    this.id = spec.id
    this.reach = spec.reach ?? 1.9
  }

  at(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.spec.at)
  }

  takes(load: Load): boolean {
    return load instanceof Rope && load.coil.accepts(this.id)
  }

  receive(load: Load, by: Worker): void {
    if (!(load instanceof Rope)) return
    const coil = load.coil.id
    if (this.spec.declines?.(coil)) this.spec.declined?.(coil, by)
    else load.tie(this)
  }
}

export interface CoilSpec {
  id: string
  /** What the key says beside it. */
  says?: Text
  color: string
  /** Where ropes leave the coil, world space. */
  at: THREE.Vector3
  /** How many ropes can be out at the same time. */
  count: number
  /** How far the middle of a rope hangs down once it is tied, metres, until it is told otherwise; tight when absent. */
  hang?: number
  accepts(post: string): boolean
  /** The posts its ropes are tied to, whenever that changes. */
  changed?(posts: readonly string[], by: Worker | null): void
  enabled?(): boolean
  reach?: number
}

/** A coil of rope in one colour. Every rope taken from it stays fixed at the coil and can be tied somewhere else. */
export class Coil implements Reachable {
  readonly touch = 'take'
  readonly id: string
  readonly reach: number
  readonly ropes: Rope[] = []

  get says(): Text | undefined {
    return this.spec.says
  }

  constructor(
    readonly spec: CoilSpec,
    private readonly scene: THREE.Object3D,
    private readonly floor: (x: number, z: number, feet: number) => number,
    readonly feel: Feel,
    /** Lets the owner add and remove the reachable ends of ropes. */
    private readonly offer: (end: Reachable) => () => void,
  ) {
    this.id = spec.id
    this.reach = spec.reach ?? 1.8
  }

  /** Ids of the posts its ropes are tied to. */
  get tied(): string[] {
    return this.ropes.flatMap((r) => (r.post ? [r.post.id] : [])).sort()
  }

  at(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.spec.at)
  }

  open(): boolean {
    return this.ropes.length < this.spec.count && (this.spec.enabled?.() ?? true)
  }

  accepts(post: string): boolean {
    return !this.tied.includes(post) && this.spec.accepts(post)
  }

  begin(by: Worker): Held | null {
    this.draw().take(by)
    return null
  }

  /** Ties a rope to a post at once, without anybody walking there. */
  link(post: Post): void {
    const rope = this.draw()
    rope.tie(post)
    rope.finish()
  }

  changed(by: Worker | null): void {
    this.spec.changed?.(this.tied, by)
  }

  drop(rope: Rope): void {
    const i = this.ropes.indexOf(rope)
    if (i >= 0) this.ropes.splice(i, 1)
  }

  tick(dt: number): void {
    for (const r of [...this.ropes]) r.roll(dt)
  }

  frame(dt: number): void {
    for (const r of [...this.ropes]) r.frame(dt)
  }

  dispose(): void {
    for (const r of [...this.ropes]) r.dispose()
  }

  private draw(): Rope {
    const rope = new Rope(this, this.scene, this.floor, this.offer)
    this.ropes.push(rope)
    return rope
  }
}

/** Metres between two points of the trail a rope lies along. */
const LINK = 0.42
const STEPS = 40
const SIDES = 5
const THICK = 0.034

const A = new THREE.Vector3()
const B = new THREE.Vector3()
const T = new THREE.Vector3()
const N = new THREE.Vector3()
const W = new THREE.Vector3()

/**
 * One rope from its coil to a hand or a post. In the hand it lies where its bearer has
 * walked; tied, it draws itself straight, so that everybody can see from afar what leads where.
 */
export class Rope implements Load, Reachable {
  readonly kind = 'rope'
  readonly touch = 'take'
  readonly id: string
  readonly reach: number
  post: Post | null = null
  private bearer: Worker | null = null
  private readonly trail: THREE.Vector3[] = []
  private readonly hand = new THREE.Vector3()
  /** 0 lies on the ground, 1 drawn up between coil and post. */
  private tight = 0
  /** How far its middle hangs down when it is drawn up, metres: now, at the end, and how fast that changes. */
  private slack: number
  private slackTo: number
  private give = 0
  /** Rolls back into its coil. */
  private leaving = 0
  private readonly mesh: THREE.Mesh
  private readonly line: THREE.Vector3[] = Array.from({ length: STEPS + 1 }, () => new THREE.Vector3())
  private withdraw: (() => void) | null = null
  private dirty = true
  private static made = 0

  constructor(
    readonly coil: Coil,
    scene: THREE.Object3D,
    private readonly floor: (x: number, z: number, feet: number) => number,
    private readonly offer: (end: Reachable) => () => void,
  ) {
    this.id = `${coil.id}.rope${Rope.made++}`
    this.reach = 1.8
    this.slack = this.slackTo = coil.spec.hang ?? 0
    const g = new THREE.BufferGeometry()
    const count = (STEPS + 1) * SIDES
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
    const index: number[] = []
    for (let k = 0; k < STEPS; k++) {
      for (let s = 0; s < SIDES; s++) {
        const a = k * SIDES + s
        const b = k * SIDES + ((s + 1) % SIDES)
        index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES)
      }
    }
    g.setIndex(index)
    this.mesh = new THREE.Mesh(g, ink({ color: coil.spec.color, hatch: 0.2, line: 0.9 }))
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.mesh.name = 'rope'
    scene.add(this.mesh)
  }

  at(out: THREE.Vector3): THREE.Vector3 {
    return this.post ? this.post.at(out) : out.copy(this.hand)
  }

  /** A tied end can be taken into the hand again. */
  open(): boolean {
    const { post, coil } = this
    return post !== null && this.bearer === null && !post.spec.keeps?.(coil.id) && (coil.spec.enabled?.() ?? true)
  }

  begin(by: Worker): Held | null {
    const { post } = this
    if (post) {
      this.release()
      this.trail.length = 0
      const from = this.coil.at(A)
      const to = post.at(B)
      const n = Math.max(1, Math.round(from.distanceTo(to) / LINK))
      for (let i = 1; i < n; i++) this.trail.push(this.ground(lerp(from.x, to.x, i / n), lerp(from.z, to.z, i / n), by.position.y))
      this.coil.changed(by)
    }
    this.take(by)
    return null
  }

  take(by: Worker): void {
    this.bearer = by
    by.busy = this
    this.hand.copy(by.shown).setY(by.shown.y + 0.9)
    this.coil.feel.hear('rope', this.hand, 0.7)
  }

  /** Ties the end that was in the hand. */
  tie(post: Post): void {
    const by = this.bearer
    this.free()
    this.post = post
    post.ropes.push(this)
    this.tight = 0
    this.dirty = true
    this.withdraw = this.offer(this)
    this.coil.feel.contact(post.at(A), { weight: 0.25, stuff: 'rope' })
    this.coil.changed(by)
  }

  /** Lets go: the rope runs back into its coil. */
  drop(): void {
    this.free()
    this.leaving = Math.max(this.leaving, 1e-3)
    this.coil.feel.hear('rope', this.hand, 0.5)
  }

  /** Skips the drawing tight. */
  finish(): void {
    this.tight = 1
    this.dirty = true
  }

  /** Has its middle hang down so far, metres, once so many seconds have passed: 0 pulls it straight. */
  hang(metres: number, seconds = 0.8): void {
    this.slackTo = metres
    this.give = Math.abs(metres - this.slack) / Math.max(1e-3, seconds)
  }

  /** The point a share of its length from the coil, 0 to 1, for whatever rides along it. World space. */
  along(share: number, out: THREE.Vector3): THREE.Vector3 {
    const at = clamp(share, 0, 1) * STEPS
    const k = Math.min(STEPS - 1, Math.floor(at))
    return out.lerpVectors(this.line[k] as THREE.Vector3, this.line[k + 1] as THREE.Vector3, at - k)
  }

  pose(worker: Worker): void {
    const { reach } = worker.figure
    const c = Math.cos(worker.shownYaw)
    const s = Math.sin(worker.shownYaw)
    // A fist at the hip, a little behind, as one drags a line.
    this.hand.set(worker.shown.x + c * 0.27 - s * 0.05, worker.shown.y + 0.92, worker.shown.z + s * 0.27 + c * 0.05)
    reach.right = this.hand
    this.lie(worker)
  }

  /** Runs back into the coil; only then can another rope be taken. */
  roll(dt: number): void {
    if (this.leaving === 0) return
    this.leaving += dt / 0.7
    this.dirty = true
    if (this.leaving >= 1) this.dispose()
  }

  frame(dt: number): void {
    const left = this.slackTo - this.slack
    const giving = left !== 0
    if (giving) this.slack = Math.abs(left) <= this.give * dt ? this.slackTo : this.slack + Math.sign(left) * this.give * dt
    if (this.leaving === 0 && this.post && this.tight < 1) this.tight = Math.min(1, this.tight + dt / 0.55)
    else if (!this.bearer && !this.dirty && !giving) return
    this.dirty = false
    this.shape()
  }

  dispose(): void {
    this.free()
    this.release()
    this.coil.drop(this)
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
  }

  private free(): void {
    if (this.bearer?.busy === this) this.bearer.busy = null
    this.bearer = null
  }

  private release(): void {
    this.withdraw?.()
    this.withdraw = null
    const ropes = this.post?.ropes
    if (ropes) ropes.splice(ropes.indexOf(this), 1)
    this.post = null
  }

  private ground(x: number, z: number, feet: number): THREE.Vector3 {
    return new THREE.Vector3(x, this.floor(x, z, feet) + THICK, z)
  }

  /** Lays the rope behind whoever carries it; loops are pulled in. */
  private lie({ position }: Worker): void {
    const { trail } = this
    const from = this.coil.at(A)
    const last = trail[trail.length - 1] ?? from
    if (Math.hypot(position.x - last.x, position.z - last.z) < LINK) return
    for (let i = 0; i < trail.length - 3; i++) {
      const p = trail[i] as THREE.Vector3
      if (Math.hypot(position.x - p.x, position.z - p.z) < LINK * 1.3) {
        trail.length = i + 1
        break
      }
    }
    if (Math.hypot(position.x - from.x, position.z - from.z) < LINK * 1.5) trail.length = 0
    else trail.push(this.ground(position.x, position.z, position.y))
  }

  private shape(): void {
    const from = this.coil.at(A)
    const to = this.post ? this.post.at(B) : B.copy(this.hand)
    const path = [from, ...this.trail, to]
    const lengths = [0]
    for (let i = 1; i < path.length; i++) lengths.push((lengths[i - 1] as number) + (path[i] as THREE.Vector3).distanceTo(path[i - 1] as THREE.Vector3))
    const total = (lengths[lengths.length - 1] as number) * (1 - smoothstep(0, 1, this.leaving))
    const straight = smoothstep(0, 1, this.tight)
    const span = from.distanceTo(to)
    let at = 0
    for (let k = 0; k <= STEPS; k++) {
      const u = k / STEPS
      const want = u * total
      while (at < lengths.length - 2 && (lengths[at + 1] as number) < want) at++
      const a = path[at] as THREE.Vector3
      const b = (path[at + 1] ?? a) as THREE.Vector3
      const l0 = lengths[at] as number
      const l1 = (lengths[at + 1] ?? l0 + 1) as number
      const p = (this.line[k] as THREE.Vector3).lerpVectors(a, b, clamp((want - l0) / Math.max(1e-4, l1 - l0), 0, 1))
      if (straight > 0) {
        T.lerpVectors(from, to, u)
        const high = T.y
        // Even a tight rope hangs a little, and it twangs when it comes tight.
        T.y -= Math.sin(u * Math.PI) * (0.012 * span + this.slack + 0.12 * Math.sin(straight * 14) * (1 - straight))
        // A slack one lies on whatever is under it.
        if (this.slack > 0.2) T.y = Math.max(T.y, Math.min(high, this.floor(T.x, T.z, high) + THICK))
        p.lerp(T, straight)
      }
    }
    // Corners of the trail are rounded off.
    if (straight < 1) for (let pass = 0; pass < 2; pass++) for (let k = 1; k < STEPS; k++) (this.line[k] as THREE.Vector3).lerp(T.addVectors(this.line[k - 1] as THREE.Vector3, this.line[k + 1] as THREE.Vector3).multiplyScalar(0.5), 0.5 * (1 - straight))
    this.sew()
  }

  private sew(): void {
    const g = this.mesh.geometry
    const position = g.getAttribute('position') as THREE.BufferAttribute
    const normal = g.getAttribute('normal') as THREE.BufferAttribute
    for (let k = 0; k <= STEPS; k++) {
      const p = this.line[k] as THREE.Vector3
      T.subVectors(this.line[Math.min(STEPS, k + 1)] as THREE.Vector3, this.line[Math.max(0, k - 1)] as THREE.Vector3)
      if (T.lengthSq() < 1e-8) T.set(1, 0, 0)
      T.normalize()
      N.set(0, 1, 0).addScaledVector(T, -T.y)
      if (N.lengthSq() < 1e-4) N.set(1, 0, 0)
      N.normalize()
      W.crossVectors(T, N)
      for (let s = 0; s < SIDES; s++) {
        const a = (s / SIDES) * Math.PI * 2
        const c = Math.cos(a)
        const n = Math.sin(a)
        const i = k * SIDES + s
        const x = N.x * c + W.x * n
        const y = N.y * c + W.y * n
        const z = N.z * c + W.z * n
        position.setXYZ(i, p.x + x * THICK, p.y + y * THICK, p.z + z * THICK)
        normal.setXYZ(i, x, y, z)
      }
    }
    position.needsUpdate = true
    normal.needsUpdate = true
  }
}

/** A short stake with a groove for the rope. Its top, where the knot goes, is at `STAKE_TOP`. */
export function stake(color: string = PAINT.bark, ring: string = PAINT.bone): THREE.Object3D {
  const object = new THREE.Group()
  const wood = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 1.02], [0.075, 1], [0.1, 0.94], [0.09, 0.88], [0.062, 0.85], [0.062, 0.78], [0.085, 0.75], [0.1, 0.3], [0.115, -0.5]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 10), ink({ color, hatch: 0.7 }))
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.022, 6, 14).rotateX(Math.PI / 2).translate(0, 0.62, 0), ink({ color: ring }))
  for (const m of [wood, band]) {
    m.castShadow = true
    m.receiveShadow = true
    object.add(m)
  }
  return object
}

export const STAKE_TOP = 0.815

/** Turns of rope lying around the foot of a stake: how many ropes are still in the coil shows in its height. */
export interface Coiled {
  readonly object: THREE.Mesh
  /** Shows that many turns, from the ground up. */
  show(turns: number): void
}

export function coiled(color: string, turns = 5): Coiled {
  const rings = Array.from({ length: turns }, (_, i) => new THREE.TorusGeometry(0.235 - (i % 2) * 0.03, 0.045, 7, 18).rotateX(Math.PI / 2).translate(0, 0.045 + i * 0.075, 0))
  const each = (rings[0]?.getIndex()?.count ?? 0)
  const object = new THREE.Mesh(mergeGeometries(rings), ink({ color, hatch: 0.3 }))
  object.castShadow = true
  object.receiveShadow = true
  return { object, show: (n) => object.geometry.setDrawRange(0, Math.max(0, Math.min(turns, n)) * each) }
}
