import * as THREE from 'three'
import type { World } from '@/engine/World'
import { Figure, type Gesture } from '@/engine/figure/Figure'
import type { FigureLook } from '@/engine/figure/look'
import { Guide, type Waypoint } from '@/engine/player/Guide'
import { floorUnder, MOVEMENT, pushOut, turnTowards, wrap } from '@/engine/player/Mover'
import { skirt } from '@/engine/player/skirt'
import { freeHands, goesBackwards, stepInto, type HandsOn, type Stance, type Worker } from '@/engine/player/stance'
import type { Text } from '@/i18n/text'
import { clamp } from '@/world/noise'
import { Haul } from './hands/Haul'
import { Item, type Socket } from './hands/Item'
import { Rope, type Coil, type Post } from './hands/Rope'

/** Radius of somebody's body, metres. */
const BODY = 0.3
/** Seconds without headway before somebody pushes through whatever holds them up. */
const PATIENCE = 3
/** Seconds it takes to leap onto something that rides away. */
const LEAP = 0.45
const SEATED = new THREE.Vector3()

export interface ActorSpec {
  id: string
  name: Text
  look: FigureLook
  /** World position and facing. */
  x: number
  z: number
  yaw: number
  /** Height above the ground at which they start, for people on terraces and roofs. */
  lift?: number
  sitting?: number
}

/** Somebody to walk behind. */
export interface Leader {
  readonly position: THREE.Vector3
  readonly yaw: number
}

/** World time for what an actor does step by step; it gives up when the scene is left. */
export type Until = (test: () => boolean) => Promise<void>

/** Somebody who lives in the story: stands, walks, works with the same handles as the player, says things without words. */
export class Actor implements Worker {
  readonly id: string
  readonly name: Text
  readonly figure: Figure
  readonly position = new THREE.Vector3()
  yaw: number
  hold: Stance | null = null
  laden = false
  busy: HandsOn | null = null
  /** Looks at the player when they come near. */
  curious = true
  private guide: Guide | null = null
  private pace = 1.5
  private speed = 0
  private arrived: (() => void) | null = null
  private faceTo: (() => THREE.Vector3) | null = null
  private wantYaw: number | null = null
  private leader: { who: Leader; side: number; gap: number } | null = null
  /** What carries them, where they leapt from, and how much of the leap is behind them, 0 to 1. */
  private seat: { on: THREE.Object3D; from: THREE.Vector3; leap: number } | null = null
  private unblock: (() => void) | null = null
  private readonly velocity = new THREE.Vector3()
  private fall = 0
  private stuck = 0
  /** Least way that was left so far on this walk, and for how long it has not become less. */
  private closest = Infinity
  private held = 0
  /** Seconds during which nothing stops them. */
  private through = 0

  constructor(
    private readonly world: World,
    spec: ActorSpec,
    seed: number,
    private readonly until: Until,
  ) {
    this.id = spec.id
    this.name = spec.name
    this.yaw = spec.yaw
    this.figure = new Figure(spec.look, seed)
    this.figure.ground = (x, z) => this.floor(x, z, this.position.y)
    this.position.set(spec.x, 0, spec.z)
    this.position.y = this.floor(spec.x, spec.z, world.heightAt(spec.x, spec.z) + (spec.lift ?? 0))
    if (spec.sitting !== undefined) {
      this.figure.motion.mode = 'sit'
      this.figure.motion.seat = spec.sitting
    }
    this.figure.place(this.position, this.yaw)
    world.scene.add(this.figure.object)
    this.block()
  }

  get shown(): THREE.Vector3 {
    return this.position
  }

  get shownYaw(): number {
    return this.yaw
  }

  /** Point above the head. */
  readonly crown = (): THREE.Vector3 => this.figure.crown(this.crownPoint)
  private readonly crownPoint = new THREE.Vector3()

  // Walking -------------------------------------------------------------------------------

  /** Walks somewhere; resolves on arrival. */
  walkTo(points: Waypoint | readonly Waypoint[], pace = 1.6, arrive = 0.3): Promise<void> {
    this.stand()
    this.leader = null
    this.pace = this.laden ? Math.min(pace, 2.3) : pace
    this.guide = new Guide('x' in (points as Waypoint) ? [points as Waypoint] : (points as readonly Waypoint[]), arrive)
    this.arrived?.()
    this.closest = Infinity
    this.held = 0
    this.through = 0
    return new Promise((resolve) => {
      this.arrived = resolve
    })
  }

  /** Walks along behind somebody, at their side, until told to stop. */
  follow(who: Leader, side = 1, gap = 1.7): void {
    this.stop()
    this.stand()
    this.leader = { who, side, gap }
    this.free()
  }

  get following(): boolean {
    return this.leader !== null
  }

  stop(): void {
    this.guide = null
    this.leader = null
    this.speed = 0
    const done = this.arrived
    this.arrived = null
    done?.()
    this.block()
  }

  sit(seat = 0.45): void {
    this.figure.motion.mode = 'sit'
    this.figure.motion.seat = seat
  }

  stand(): void {
    if (this.figure.motion.mode === 'sit') this.figure.motion.mode = 'ground'
  }

  /** Is seated somewhere at once, as after a cut in a film: on something so many metres above the land, even if one could also stand on it. */
  place(x: number, z: number, yaw: number, high: number): void {
    this.teleport(x, z, yaw)
    this.sit(high - (this.position.y - this.world.heightAt(x, z)))
  }

  /** Leaps onto something that carries them and sits down there; null gets them off again. */
  board(seat: THREE.Object3D | null): void {
    if (seat === (this.seat?.on ?? null)) return
    this.stop()
    if (seat) {
      this.free()
      this.sit()
      this.seat = { on: seat, from: this.position.clone(), leap: 0 }
      return
    }
    this.seat = null
    this.stand()
    this.figure.object.rotation.set(0, -this.yaw, 0)
    this.block()
  }

  get aboard(): boolean {
    return this.seat !== null
  }

  /** Turns the whole body to keep facing something; null lets go. */
  face(target: (() => THREE.Vector3) | THREE.Vector3 | null): void {
    this.faceTo = target === null ? null : typeof target === 'function' ? target : () => target
  }

  turnTo(yaw: number): void {
    this.wantYaw = yaw
    this.faceTo = null
  }

  /** Puts the actor somewhere at once; `lift` above the ground, for terraces. */
  teleport(x: number, z: number, yaw = this.yaw, lift = 0): void {
    this.stop()
    this.yaw = yaw
    this.position.set(x, this.floor(x, z, this.world.heightAt(x, z) + lift), z)
    this.figure.place(this.position, yaw)
    this.figure.settle()
    this.block()
  }

  // Working -------------------------------------------------------------------------------

  gesture(name: Gesture, hold = false): void {
    this.figure.gesture(name, hold)
  }

  /** Goes to a handle, hauls the thing to a value and lets go of it. */
  async haul(grip: Haul, value: number, pace = 1.9): Promise<void> {
    const { x, z } = grip.spec.stance(grip.value)
    await this.walkTo({ x, z }, pace)
    if (!grip.begin(this)) return
    this.free()
    grip.bring(value)
    await this.until(() => grip.holder !== this || (grip.closed && Math.abs(grip.value - value) < 1e-3))
    if (grip.holder === this) grip.letGo()
    this.block()
  }

  /** Drops whatever they are doing and stands there, ready for something else. */
  quit(): void {
    const { busy } = this
    if (busy instanceof Haul) busy.letGo()
    else if (busy instanceof Item || busy instanceof Rope) busy.drop()
    this.stop()
  }

  /** Goes to a thing and picks it up. */
  async take(item: Item, pace = 1.9): Promise<void> {
    const p = item.at(new THREE.Vector3())
    await this.walkTo(this.before(p, item.spec.radius + 0.55), pace)
    this.free()
    item.lift(this)
    await this.until(() => this.hold === null)
  }

  /** Carries what is in their arms to a place and lays it there; without a place, right here. */
  async lay(item: Item, socket: Socket | null, pace = 1.7): Promise<void> {
    if (socket) await this.walkTo(this.before(socket.at(new THREE.Vector3()), item.spec.radius + 0.5), pace)
    item.lay(socket)
    await this.until(() => item.carrier !== this)
    this.block()
  }

  /** Takes a rope from its coil and ties it to a post. */
  async tie(coil: Coil, post: Post, pace = 1.9): Promise<void> {
    await this.walkTo(this.before(coil.at(new THREE.Vector3()), 0.6), pace)
    coil.begin(this)
    const rope = coil.ropes[coil.ropes.length - 1]
    if (!rope) return
    this.gesture('take')
    await this.walkTo(this.before(post.at(new THREE.Vector3()), 0.6), pace)
    rope.tie(post)
    this.gesture('give')
  }

  // Time ----------------------------------------------------------------------------------

  tick(dt: number): void {
    this.busy?.advance?.(this, dt)
    this.velocity.set(0, 0, 0)
    if (this.seat) {
      this.seat.leap = Math.min(1, this.seat.leap + dt / LEAP)
      return
    }
    if (this.hold) {
      this.speed = 0
      this.yaw = stepInto(this.position, this.velocity, this.yaw, this.hold, dt)
      this.land(dt)
      return
    }
    if (this.guide) {
      const step = this.guide.step(this.position.x, this.position.z, this.speed, dt)
      if (step.done) this.stop()
      else {
        this.squeeze(step.left, dt)
        this.go(step.x, step.z, this.pace, step.left, dt)
        return
      }
    }
    if (this.leader && this.trail(this.leader, dt)) return
    this.speed = 0
    let want = this.wantYaw
    if (this.faceTo) {
      const p = this.faceTo()
      want = Math.atan2(p.x - this.position.x, -(p.z - this.position.z))
    }
    if (want !== null) this.yaw = turnTowards(this.yaw, want, 4.5 * dt)
    this.land(dt)
  }

  frame(dt: number, player: THREE.Vector3, viewer: THREE.Vector3): void {
    if (this.seat) this.carried(this.seat)
    const far = this.position.distanceToSquared(viewer)
    this.figure.object.visible = far < 260 * 260
    if (!this.figure.object.visible) return
    const f = this.figure
    f.motion.speed = Math.hypot(this.velocity.x, this.velocity.z)
    f.motion.velocity.copy(this.velocity)
    f.motion.back = goesBackwards(this.velocity, this.yaw)
    f.object.position.copy(this.position)
    if (!this.seat) f.object.rotation.y = -this.yaw
    if (this.curious) {
      const d = Math.hypot(player.x - this.position.x, player.z - this.position.z)
      f.gaze = d < 8 ? this.gazePoint.set(player.x, player.y + 1.6, player.z) : null
    }
    freeHands(f)
    this.busy?.pose(this, dt)
    f.update(dt)
  }
  private readonly gazePoint = new THREE.Vector3()

  /** Goes wherever the seat goes, after a leap onto it. */
  private carried({ on, from, leap }: { on: THREE.Object3D; from: THREE.Vector3; leap: number }): void {
    on.getWorldPosition(this.position)
    on.getWorldQuaternion(this.figure.object.quaternion)
    const ahead = SEATED.set(0, 0, -1).applyQuaternion(this.figure.object.quaternion)
    this.yaw = Math.atan2(ahead.x, -ahead.z)
    if (leap >= 1) return
    const u = leap * leap * (3 - 2 * leap)
    this.position.lerpVectors(from, this.position, u)
    this.position.y += Math.sin(leap * Math.PI) * 0.7
  }

  /** Looks at a point until told otherwise. */
  watch(at: THREE.Vector3 | null): void {
    this.curious = at === null
    this.figure.gaze = at
  }

  dispose(): void {
    this.stop()
    this.unblock?.()
    this.unblock = null
    this.world.scene.remove(this.figure.object)
    this.figure.dispose()
  }

  /** A spot in front of a point, on the side from which they come. */
  private before(p: THREE.Vector3, gap: number): Waypoint {
    const dx = this.position.x - p.x
    const dz = this.position.z - p.z
    const d = Math.hypot(dx, dz) || 1
    return { x: p.x + (dx / d) * gap, z: p.z + (dz / d) * gap }
  }

  /** A story must never wait for somebody who cannot get through: after a while they simply do. */
  private squeeze(left: number, dt: number): void {
    if (left < this.closest - 0.25) {
      this.closest = left
      this.held = 0
    } else this.held += dt
    if (this.held > PATIENCE) {
      this.through = 1.2
      this.held = 0
    }
    this.through -= dt
  }

  private go(wishX: number, wishZ: number, pace: number, left: number, dt: number): void {
    this.free()
    const [x, z] = this.through > 0 ? [wishX, wishZ] : skirt(this.world.solids, this.position, wishX, wishZ, BODY, left)
    this.speed += (pace * Math.hypot(x, z) - this.speed) * Math.min(1, dt * 6)
    const want = Math.atan2(x, -z)
    this.yaw = turnTowards(this.yaw, want, 7 * dt)
    // Nobody walks in arcs around their own heels: they slow down until they face the way.
    const speed = this.speed * clamp(Math.cos(wrap(want - this.yaw)) + 0.25, 0.1, 1)
    this.velocity.set(Math.sin(this.yaw) * speed, 0, -Math.cos(this.yaw) * speed)
    this.position.x += this.velocity.x * dt
    this.position.z += this.velocity.z * dt
    if (this.through <= 0) pushOut(this.world.solids, this.position, BODY, MOVEMENT.height, MOVEMENT.stepUp)
    this.land(dt)
  }

  /** Keeps up with a leader; true while it has to walk for that. */
  private trail(leader: NonNullable<Actor['leader']>, dt: number): boolean {
    const { who, side, gap } = leader
    const a = who.yaw + Math.PI - side * 0.75
    const x = who.position.x + Math.sin(a) * gap
    const z = who.position.z - Math.cos(a) * gap
    const dx = x - this.position.x
    const dz = z - this.position.z
    const d = Math.hypot(dx, dz)
    if (d < (this.speed > 0.2 ? 0.35 : 1.1)) {
      this.wantYaw = Math.atan2(who.position.x - this.position.x, -(who.position.z - this.position.z))
      return false
    }
    const before = this.position.clone()
    this.go(dx / d, dz / d, clamp(d * 1.7, 1, MOVEMENT.run * 1.06), d, dt)
    this.stuck = Math.hypot(this.position.x - before.x, this.position.z - before.z) < 0.25 * dt ? this.stuck + dt : 0
    // Companions are never lost behind a wall.
    if (d > 45 || this.stuck > 3) {
      this.stuck = 0
      this.position.set(x, this.floor(x, z, who.position.y + 0.3), z)
    }
    return true
  }

  private floor(x: number, z: number, feet: number): number {
    return floorUnder(this.world, this.world.solids, x, z, feet)
  }

  private land(dt: number): void {
    const { position } = this
    const floor = this.floor(position.x, position.z, position.y)
    if (floor < position.y - MOVEMENT.stepUp) {
      this.fall += MOVEMENT.gravity * dt
      position.y = Math.max(floor, position.y - this.fall * dt)
    } else {
      this.fall = 0
      position.y += (floor - position.y) * (1 - Math.exp(-16 * dt))
    }
  }

  private free(): void {
    this.unblock?.()
    this.unblock = null
  }

  private block(): void {
    this.free()
    const { x, y, z } = this.position
    this.unblock = this.world.block({ x, z, radius: BODY, bottom: y - 0.4, top: y + 1.7 })
  }
}
