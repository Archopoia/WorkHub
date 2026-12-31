import type { Text } from '@/i18n/text'
import * as THREE from 'three'
import type { Solid } from '@/engine/player/Mover'
import type { Stance, Worker } from '@/engine/player/stance'
import { smoothstep } from '@/world/noise'
import type { Destination, Feel, Held, Load, Reachable, Stuff } from './reach'

/**
 * How a thing is carried: before the chest with both arms, on one shoulder, hanging from
 * one hand, or rolled along the ground like a wheel.
 */
export type Carry = 'front' | 'shoulder' | 'hand' | 'roll'

export interface ItemSpec {
  id: string
  /** What the key says beside it. */
  says?: Text
  /** What places and people recognise it by. */
  kind: string
  /** Its origin is the middle of its base; for something rolled, the middle of the wheel, axis along x. */
  object: THREE.Object3D
  carry: Carry
  /** Rough size, metres. */
  radius: number
  height: number
  /** Turns it while it is carried, for long things on a shoulder. */
  turn?: THREE.Euler
  stuff?: Stuff
  /** 0 a letter, 1 a boulder. */
  weight?: number
  reach?: number
  /** Wins over its neighbours when several things are in reach. */
  priority?: number
  enabled?(): boolean
  lifted?(by: Worker): void
  /** Laid down: in a socket, or on the bare ground when `where` is null. */
  rested?(where: Socket | null, by: Worker | null): void
}

export interface SocketSpec {
  id: string
  /** What the key says beside it. */
  says?: Text
  /** Where the base of the item comes to rest, world space. May move. */
  at: THREE.Vector3 | (() => THREE.Vector3)
  /** Heading of the item in it, rotation.y. */
  yaw?: number
  reach?: number
  accepts(item: Item): boolean
  placed?(item: Item, by: Worker | null): void
  taken?(item: Item, by: Worker): void
}

/** A place made for a certain thing: a hollow, a stand, a leaking joint. */
export class Socket implements Destination {
  readonly touch = 'give'
  readonly id: string
  readonly reach: number
  item: Item | null = null

  get says(): Text | undefined {
    return this.spec.says
  }

  constructor(readonly spec: SocketSpec) {
    this.id = spec.id
    this.reach = spec.reach ?? 1.9
  }

  at(out: THREE.Vector3): THREE.Vector3 {
    const { at } = this.spec
    return out.copy(typeof at === 'function' ? at() : at)
  }

  takes(load: Load): boolean {
    return this.item === null && load instanceof Item && this.spec.accepts(load)
  }

  receive(load: Load): void {
    if (load instanceof Item) load.lay(this)
  }
}

/** Seconds to bend down and lift, and to lay down. */
const LIFT = 0.42
const LAY = 0.34

const UP = new THREE.Vector3(0, 1, 0)
const P = new THREE.Vector3()
const Q = new THREE.Quaternion()
const E = new THREE.Quaternion()

/** What an item needs to know of the ground it lies on. */
export interface Footing {
  floorAt(x: number, z: number, feet: number): number
  block(solid: Solid): () => void
}

/** Something that can be picked up, carried and put where it belongs. */
export class Item implements Reachable, Load {
  readonly touch = 'take'
  readonly id: string
  readonly kind: string
  readonly reach: number
  readonly priority: number
  socket: Socket | null = null
  private bearer: Worker | null = null
  private phase: 'resting' | 'lifting' | 'carried' | 'laying' = 'resting'
  private t = 0
  private stance: Stance | null = null
  private goal: { socket: Socket | null; point: THREE.Vector3; yaw: number } | null = null
  private rolled = 0
  private unblock: (() => void) | null = null
  private readonly from = { p: new THREE.Vector3(), q: new THREE.Quaternion() }
  private readonly last = new THREE.Vector3()
  private readonly right = new THREE.Vector3()
  private readonly left = new THREE.Vector3()

  get says(): Text | undefined {
    return this.spec.says
  }

  constructor(
    readonly spec: ItemSpec,
    private readonly ground: Footing,
    private readonly feel: Feel,
  ) {
    this.id = spec.id
    this.kind = spec.kind
    this.reach = spec.reach ?? 1.7
    this.priority = spec.priority ?? 0
  }

  get object(): THREE.Object3D {
    return this.spec.object
  }

  get carrier(): Worker | null {
    return this.bearer
  }

  at(out: THREE.Vector3): THREE.Vector3 {
    this.object.getWorldPosition(out)
    if (this.spec.carry !== 'roll') out.y += this.spec.height * 0.6
    return out
  }

  open(): boolean {
    return this.phase === 'resting' && (this.spec.enabled?.() ?? true)
  }

  /** Stands it somewhere without anybody touching it. */
  stand(point: THREE.Vector3, yaw: number, socket: Socket | null = null): void {
    this.leave()
    this.phase = 'resting'
    this.object.position.copy(point)
    this.object.rotation.set(0, yaw, 0)
    if (this.spec.carry === 'roll') this.object.position.y += this.spec.radius
    this.socket = socket
    if (socket) socket.item = this
    this.block()
  }

  begin(by: Worker): Held | null {
    this.lift(by)
    return null
  }

  lift(by: Worker): void {
    const { socket, object } = this
    this.unblock?.()
    if (socket) {
      socket.item = null
      this.socket = null
      socket.spec.taken?.(this, by)
    }
    this.bearer = by
    this.phase = 'lifting'
    this.t = 0
    this.keep()
    const yaw = Math.atan2(object.position.x - by.position.x, -(object.position.z - by.position.z))
    this.stance = { x: by.position.x, z: by.position.z, yaw }
    by.hold = this.stance
    by.busy = this
    by.laden = this.spec.carry !== 'hand'
    this.last.copy(by.shown)
    this.feel.hear('lift', object.position, this.spec.weight ?? 0.4)
    this.spec.lifted?.(by)
  }

  /** Lays it into a socket, or where the bearer stands. */
  lay(socket: Socket | null): void {
    const by = this.bearer
    if (!by || this.phase === 'laying') return
    let point: THREE.Vector3
    let yaw = -by.yaw
    if (socket) {
      point = socket.at(new THREE.Vector3())
      yaw = socket.spec.yaw ?? yaw
      socket.item = this
    } else {
      const reach = this.spec.radius + 0.42
      const x = by.position.x + Math.sin(by.yaw) * reach
      const z = by.position.z - Math.cos(by.yaw) * reach
      point = new THREE.Vector3(x, this.ground.floorAt(x, z, by.position.y), z)
    }
    if (this.spec.carry === 'roll') point.y += this.spec.radius
    this.goal = { socket, point, yaw }
    this.phase = 'laying'
    this.t = 0
    this.keep()
    const face = Math.atan2(point.x - by.position.x, -(point.z - by.position.z))
    this.stance = { x: by.position.x, z: by.position.z, yaw: Math.hypot(point.x - by.position.x, point.z - by.position.z) > 0.15 ? face : by.yaw }
    by.hold = this.stance
  }

  drop(): void {
    this.lay(null)
  }

  /** Passes into the arms of somebody else. */
  pass(to: Worker): void {
    this.leave()
    this.lift(to)
  }

  /** Follows its socket when that moves; everything else happens in `pose`. */
  frame(): void {
    if (this.phase !== 'resting' || !this.socket) return
    this.socket.at(this.object.position)
    if (this.spec.carry === 'roll') this.object.position.y += this.spec.radius
  }

  advance(worker: Worker, dt: number): void {
    this.t += dt
    if (this.phase === 'lifting') {
      if (this.t > 0.55 * LIFT) this.freeFeet(worker)
      if (this.t >= LIFT) this.phase = 'carried'
    } else if (this.phase === 'laying' && this.t >= LAY) this.settle(worker)
  }

  pose(worker: Worker, dt: number): void {
    this.carryAt(worker, dt, P, Q)
    const { object } = this
    const { figure } = worker
    if (this.phase === 'lifting') {
      const u = this.t / LIFT
      const k = smoothstep(0.35, 1, u)
      object.position.lerpVectors(this.from.p, P, k)
      object.quaternion.slerpQuaternions(this.from.q, Q, k)
      figure.motion.stoop = this.bow(this.from.p, worker) * (1 - smoothstep(0.35, 0.95, u))
    } else if (this.phase === 'laying' && this.goal) {
      const u = this.t / LAY
      const k = smoothstep(0, 0.85, u)
      object.position.lerpVectors(this.from.p, this.goal.point, k)
      object.quaternion.slerpQuaternions(this.from.q, Q.setFromAxisAngle(UP, this.goal.yaw), k)
      figure.motion.stoop = this.bow(this.goal.point, worker) * smoothstep(0, 0.6, u)
    } else {
      object.position.copy(P)
      object.quaternion.copy(Q)
    }
    this.hands(worker)
  }

  dispose(): void {
    this.leave()
    this.unblock?.()
    if (this.socket) this.socket.item = null
    this.socket = null
    this.object.removeFromParent()
  }

  /** How far down the body has to bend for a thing at this height. */
  private bow(point: THREE.Vector3, worker: Worker): number {
    const height = point.y - worker.shown.y + (this.spec.carry === 'roll' ? 0 : this.spec.height * 0.4)
    return 1 - smoothstep(0.25, 1.05, height)
  }

  private settle(worker: Worker): void {
    const { goal } = this
    if (!goal) return
    this.object.position.copy(goal.point)
    this.object.rotation.set(0, goal.yaw, 0)
    this.goal = null
    this.leave()
    this.phase = 'resting'
    this.socket = goal.socket
    this.block()
    this.feel.contact(goal.point, { weight: this.spec.weight ?? 0.4, stuff: this.spec.stuff ?? 'stone', lands: true })
    this.spec.rested?.(goal.socket, worker)
    goal.socket?.spec.placed?.(this, worker)
  }

  /** Things that lie still are in the way like anything else, unless their place moves. */
  private block(): void {
    this.unblock?.()
    this.unblock = null
    if (this.spec.carry === 'hand' || typeof this.socket?.spec.at === 'function') return
    const { x, y, z } = this.object.position
    const { radius, height, carry } = this.spec
    const foot = carry === 'roll' ? y - radius : y
    this.unblock = this.ground.block({ x, z, radius: Math.min(radius * 0.8, 0.5), bottom: foot - 0.1, top: foot + height })
  }

  private leave(): void {
    const by = this.bearer
    if (!by) return
    this.freeFeet(by)
    if (by.busy === this) {
      by.busy = null
      by.laden = false
    }
    this.bearer = null
  }

  private freeFeet(by: Worker): void {
    if (this.stance && by.hold === this.stance) by.hold = null
    this.stance = null
  }

  private keep(): void {
    this.from.p.copy(this.object.position)
    this.from.q.copy(this.object.quaternion)
  }

  /** Where the thing is while it is carried. */
  private carryAt(worker: Worker, dt: number, p: THREE.Vector3, q: THREE.Quaternion): void {
    const { carry, radius, height, turn } = this.spec
    const { shown, shownYaw } = worker
    const fx = Math.sin(shownYaw)
    const fz = -Math.cos(shownYaw)
    // Right of the body is (-fz, fx).
    const put = (ahead: number, side: number, up: number): void => {
      p.set(shown.x + fx * ahead - fz * side, shown.y + up, shown.z + fz * ahead + fx * side)
    }
    q.setFromAxisAngle(UP, -shownYaw)
    if (turn) q.multiply(E.setFromEuler(turn))
    if (carry === 'front') put(0.27 + Math.min(radius, 0.4), 0, Math.max(0.62, 1.06 - height * 0.5))
    else if (carry === 'shoulder') put(-0.02, 0.25, 1.5)
    else if (carry === 'hand') put(0.12, 0.34, 0.74 - height)
    else {
      put(0.4 + radius, 0, 0)
      p.y = this.ground.floorAt(p.x, p.z, shown.y) + radius
      const moved = (shown.x - this.last.x) * fx + (shown.z - this.last.z) * fz
      this.last.copy(shown)
      if (dt > 0) this.rolled += moved / radius
      q.multiply(E.setFromAxisAngle(P2.set(1, 0, 0), -this.rolled))
    }
  }

  private hands(worker: Worker): void {
    const { carry, radius, height } = this.spec
    const { object, right, left } = this
    const { reach } = worker.figure
    const sx = Math.cos(worker.shownYaw)
    const sz = Math.sin(worker.shownYaw)
    const { x, y, z } = object.position
    const side = (out: THREE.Vector3, s: number, up: number, back = 0): THREE.Vector3 => out.set(x + sx * s - sz * back, y + up, z + sz * s + sx * back)
    if (carry === 'front') {
      const grip = Math.min(radius, 0.32)
      reach.right = side(right, grip, height * 0.4, radius * 0.25)
      reach.left = side(left, -grip, height * 0.4, radius * 0.25)
    } else if (carry === 'shoulder') {
      reach.right = side(right, 0.02, height * 0.2, -0.16)
    } else if (carry === 'hand') {
      reach.right = side(right, 0, height + 0.03)
    } else {
      reach.right = side(right, 0.13, radius * 0.86, radius * 0.45)
      reach.left = side(left, -0.13, radius * 0.86, radius * 0.45)
      worker.figure.motion.strain = 0.45
    }
  }
}

const P2 = new THREE.Vector3()
