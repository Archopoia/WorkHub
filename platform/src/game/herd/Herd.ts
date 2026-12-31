import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import type { Player } from '@/engine/player/Player'
import { floorUnder, MOVEMENT, pushOut, wrap } from '@/engine/player/Mover'
import { Carried, type Worker } from '@/engine/player/stance'
import type { World } from '@/engine/World'
import type { Feel, Held, Reachable } from '@/game/hands/reach'
import { FLOCK } from '@/science/evidence'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { BeastBodies, calmPose, LANDS_AT, type BeastPose } from './beast'

export interface FoldSpec {
  id: string
  /** Middle of the place, world space. May move. */
  at: THREE.Vector3 | (() => THREE.Vector3)
  /** Distance from the middle at which the animals stand. */
  radius: number
  /** Most animals it takes. */
  slots?: number
  /** What they do there: drink at the rim, lie down inside, or stand and look at the middle. */
  manner: 'drink' | 'rest' | 'watch'
  /** How close the player has to be for an animal to be sent there. */
  reach?: number
  open?(): boolean
  /** Whoever is there does not come when the player whistles or strokes them. */
  keeps?(): boolean
  /** Told as soon as an animal is sent there or called away. */
  changed?(count: number): void
}

/** A place where animals can be left: a trough, a pen, a patch of shade. */
export class Fold {
  readonly beasts: Beast[] = []

  constructor(readonly spec: FoldSpec) {}

  get count(): number {
    return this.beasts.length
  }

  /** Animals that have really got there. */
  get present(): number {
    return this.beasts.filter((b) => b.home).length
  }

  middle(): THREE.Vector3 {
    const { at } = this.spec
    return typeof at === 'function' ? at() : at
  }

  get room(): boolean {
    return this.beasts.length < (this.spec.slots ?? FLOCK) && (this.spec.open?.() ?? true)
  }
}

type Mode = 'follow' | 'fold' | 'stay'

interface Leap {
  from: THREE.Vector3
  to: THREE.Vector3
  high: number
  t: number
  length: number
}

/** One animal: what it wants, where it is, how it shows. */
export class Beast implements Reachable {
  readonly touch = 'pat'
  readonly id: string
  readonly reach = 1.35
  readonly priority = -0.35
  mode: Mode = 'follow'
  fold: Fold | null = null
  /** It has reached the place it was sent to. */
  home = false
  readonly position = new THREE.Vector3()
  /** Heading, 0 towards +z. */
  heading = 0
  speed = 0
  readonly pose: BeastPose = calmPose()
  readonly goal = new THREE.Vector3()
  leap: Leap | null = null
  /** What carries it, and whether it lies down there. */
  carrier: Carried | null = null
  lying = false
  stuck = 0
  /** Seconds of joy left. */
  glad = 0
  calmFor = 0
  fall = 0
  /** What it does while nothing asks for it. */
  pastime: { kind: 'look' | 'graze' | 'lie' | 'gaze'; left: number; turn: number } = { kind: 'look', left: 1, turn: 0 }

  constructor(
    readonly index: number,
    private readonly herd: Herd,
  ) {
    this.id = `beast${index}`
  }

  at(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.position).setY(this.position.y + 0.8)
  }

  open(): boolean {
    return this.speed < 0.6 && !this.leap && !this.carrier && !this.kept
  }

  /** It is in a place that does not let it go yet. */
  get kept(): boolean {
    return this.fold?.spec.keeps?.() ?? false
  }

  begin(by: Worker): Held | null {
    by.figure.gesture('pat')
    this.herd.pat(this)
    return null
  }
}

/** Places beside the player, in radians from where they face and metres away: never between them and the camera. */
const BESIDE: ReadonlyArray<readonly [number, number]> = [[1.25, 2.3], [-1.3, 2.5], [1.95, 3.1], [-2.0, 3.2], [0.8, 3.7], [-0.85, 3.9]]

/** Room kept free on both sides of the line of sight to the player, metres. */
const SIGHT = 1.25

/** In single file: metres from the player to the first and from each to the next, and between two marks of the trail. */
const FIRST = 3.2
const NEXT = 1.6
const MARK = 0.5

const V = new THREE.Vector3()
const S = new THREE.Vector3()
const FLAT = new THREE.Vector3(0, 1, 0)

/**
 * Six thirsty animals that travel with the player. They follow, they can be left somewhere
 * and called back, and they smell water: the way their noses point is the way to go.
 * They walk, run and leap as fast as the player needs; they are never hurt and never lost.
 */
export class Herd {
  readonly beasts: readonly Beast[]
  readonly bodies = new BeastBodies()
  /** Where they smell water, if they do. */
  scent: THREE.Vector3 | null = null
  /** Share of flowers on their backs, 0..1; grows with every place that has woken. */
  bloom = 0
  /** False keeps them out of the world. */
  present = true
  /** They walk one behind the other where the player has walked, through narrow ways, instead of beside them. */
  inFile = false
  /** Where the player has walked, the latest first. */
  private readonly trail: THREE.Vector3[] = []
  private readonly folds = new Set<Fold>()
  private readonly rng: Rng
  private heading = 0
  private frames = 0
  private readonly viewer = new THREE.Vector3()

  constructor(
    private readonly world: World,
    private readonly player: Player,
    private readonly feel: Feel,
    seed = 1,
  ) {
    this.rng = createRng(`herd${seed}`)
    this.beasts = Array.from({ length: FLOCK }, (_, i) => new Beast(i, this))
    for (const b of this.beasts) b.pose.time = this.rng.range(0, 40)
    world.scene.add(this.bodies.object)
  }

  get following(): number {
    return this.beasts.filter((b) => b.mode === 'follow').length
  }

  /** Opens a place for animals. */
  add(spec: FoldSpec): { fold: Fold; remove: () => void } {
    const fold = new Fold(spec)
    this.folds.add(fold)
    return {
      fold,
      remove: () => {
        this.folds.delete(fold)
        for (const b of [...fold.beasts]) this.follow(b)
      },
    }
  }

  /** The place an animal would be sent to from here. */
  foldNear(position: THREE.Vector3): Fold | null {
    let best: Fold | null = null
    let bestDistance = Number.POSITIVE_INFINITY
    for (const f of this.folds) {
      if (!f.room) continue
      const m = f.middle()
      const d = Math.hypot(m.x - position.x, m.z - position.z) - f.spec.radius
      if (d < (f.spec.reach ?? 3.2) && Math.abs(m.y - position.y) < 3 && d < bestDistance) {
        best = f
        bestDistance = d
      }
    }
    return best
  }

  /** Sends the nearest animal to the place the player stands at, or lets it wait right here. */
  leave(): { fold: Fold | null; beast: Beast } | null {
    const { position, yaw } = this.player
    const fold = this.foldNear(position)
    const free = this.beasts.filter((b) => b.mode === 'follow')
    if (free.length === 0) return null
    const beast = free.reduce((a, b) => (a.position.distanceToSquared(position) <= b.position.distanceToSquared(position) ? a : b))
    this.send(beast, fold)
    if (!fold) beast.goal.set(position.x + Math.sin(yaw) * 1.7, position.y, position.z - Math.cos(yaw) * 1.7)
    this.feel.hear('bleat', beast.position, 0.5)
    return { fold, beast }
  }

  send(beast: Beast, fold: Fold | null): void {
    this.forget(beast)
    beast.mode = fold ? 'fold' : 'stay'
    beast.fold = fold
    beast.home = false
    if (!fold) return
    fold.beasts.push(beast)
    fold.spec.changed?.(fold.count)
  }

  /**
   * Has an animal carried by something: a basket on a rope, a raft. Its origin is where the feet stand and
   * its front looks along -z. Null lets it down right there, and it goes on with what it was told before.
   */
  board(beast: Beast, on: THREE.Object3D | null, lying = false): void {
    beast.leap = null
    beast.speed = 0
    beast.lying = lying
    beast.carrier = on && new Carried(on, beast.position, Math.PI - beast.heading)
  }

  /** The whistle: everybody comes back who may. Returns how many were away. */
  call(): number {
    const away = this.beasts.filter((b) => b.mode !== 'follow' && !b.kept)
    for (const b of away) this.follow(b)
    for (const b of this.beasts) b.glad = Math.max(b.glad, 1.2)
    if (away.length > 0) this.feel.hear('bleat', (away[0] as Beast).position, 0.8)
    return away.length
  }

  follow(beast: Beast): void {
    this.forget(beast)
    beast.mode = 'follow'
    beast.home = false
  }

  pat(beast: Beast): void {
    beast.glad = 1.8
    this.feel.hear('bleat', beast.position, 0.6)
    if (beast.mode !== 'follow') this.follow(beast)
  }

  /** They are at a certain place already when somebody comes, and vanish from the land with it. */
  dwell(fold: Fold, signal: AbortSignal): void {
    this.present = true
    for (const b of this.beasts) {
      this.send(b, fold)
      const m = fold.middle()
      const a = (b.index / this.beasts.length) * Math.PI * 2
      this.set(b, m.x + Math.cos(a) * fold.spec.radius * 0.7, m.z + Math.sin(a) * fold.spec.radius * 0.7)
    }
    signal.addEventListener('abort', () => {
      this.present = false
    }, { once: true })
  }

  /** Puts the whole herd around the player at once, after a journey or a cut. */
  gather(): void {
    this.heading = this.player.yaw
    this.trail.length = 0
    for (const b of this.beasts) {
      if (b.mode !== 'follow') continue
      this.beside(b, V)
      this.set(b, V.x, V.z)
      b.heading = Math.PI - this.player.yaw
    }
  }

  tick(dt: number): void {
    if (!this.present) return
    const { player } = this
    const moving = player.mover.speed
    this.mark(player.position)
    this.heading = wrap(this.heading + wrap(player.yaw - this.heading) * (1 - Math.exp(-(moving > 1 ? 2.6 : 0.25) * dt)))
    for (const b of this.beasts) this.step(b, dt, moving)
  }

  frame(dt: number, viewer: THREE.Vector3): void {
    this.frames++
    this.viewer.copy(viewer)
    if (!this.present) {
      for (const b of this.beasts) this.bodies.hide(b.index)
      this.bodies.commit()
      return
    }
    for (const b of this.beasts) {
      const d = b.position.distanceTo(viewer)
      this.show(b, dt)
      if (d > 220) this.bodies.hide(b.index)
      else if (d < 30 || (this.frames + b.index) % 2 === 0) this.bodies.draw(b.index, V.copy(b.position).setY(b.position.y + this.bounce(b)), b.heading, this.slope(b), b.pose)
    }
    this.bodies.commit()
  }

  dispose(): void {
    this.bodies.dispose()
  }

  private forget(beast: Beast): void {
    const { fold } = beast
    if (!fold) return
    fold.beasts.splice(fold.beasts.indexOf(beast), 1)
    beast.fold = null
    fold.spec.changed?.(fold.count)
  }

  private set(b: Beast, x: number, z: number): void {
    b.position.set(x, floorUnder(this.world, this.world.solids, x, z, this.player.position.y + 1), z)
    b.leap = null
    b.stuck = 0
    b.speed = 0
  }

  /** Remembers the way of the player, as far back as the last animal needs it. */
  private mark(at: THREE.Vector3): void {
    const { trail } = this
    const last = trail[0]
    if (last && Math.hypot(at.x - last.x, at.z - last.z) < MARK) return
    const most = Math.ceil((FIRST + NEXT * this.beasts.length) / MARK)
    const next = trail.length >= most ? (trail.pop() as THREE.Vector3) : new THREE.Vector3()
    trail.unshift(next.copy(at))
  }

  /** Where an animal would like to be while it follows. */
  private beside(b: Beast, out: THREE.Vector3): THREE.Vector3 {
    const mark = this.inFile ? this.trail[Math.round((FIRST + NEXT * b.index) / MARK)] : undefined
    if (mark) return out.copy(mark)
    const [angle, far] = BESIDE[b.index % BESIDE.length] as readonly [number, number]
    const { position, mover } = this.player
    const fast = smoothstep(3, 14, mover.speed)
    // At speed they spread out and run level with the player.
    const a = this.heading + angle * lerp(1, 0.78, fast)
    const r = far * lerp(1, 2.3, fast)
    return out.set(position.x + Math.sin(a) * r + mover.velocity.x * 0.12, position.y, position.z - Math.cos(a) * r + mover.velocity.z * 0.12)
  }

  /** Moves the goal of an animal out of the line of sight; true when it stands in the way right now. */
  private clear(b: Beast): boolean {
    const { viewer, player } = this
    const p = player.position
    const dx = p.x - viewer.x
    const dz = p.z - viewer.z
    const l = Math.hypot(dx, dz)
    if (l < 1.5) return false
    const ux = dx / l
    const uz = dz / l
    const blocks = (x: number, z: number): number => {
      const along = (x - viewer.x) * ux + (z - viewer.z) * uz
      const side = (z - viewer.z) * ux - (x - viewer.x) * uz
      return along > -0.5 && along < l - 0.3 && Math.abs(side) < SIGHT ? side || 0.01 : 0
    }
    const goal = blocks(b.goal.x, b.goal.z)
    if (goal !== 0) {
      const push = (b.index % 2 ? 1 : -1) * SIGHT * 1.5 - goal
      b.goal.x -= uz * push
      b.goal.z += ux * push
    }
    return blocks(b.position.x, b.position.z) !== 0
  }

  private step(b: Beast, dt: number, moving: number): void {
    b.glad = Math.max(0, b.glad - dt)
    if (b.carrier) {
      b.carrier.follow(dt)
      b.position.copy(b.carrier.position)
      b.heading = Math.PI - b.carrier.yaw
      b.calmFor += dt
      this.stride(b, dt)
      return
    }
    if (b.leap) {
      this.fly(b, b.leap, dt)
      return
    }
    const { position, player } = { position: b.position, player: this.player }
    if (b.mode === 'follow') {
      this.beside(b, b.goal)
      if (!this.inFile && this.clear(b)) b.calmFor = 0
      if (position.distanceTo(player.position) > 70) this.catchUp(b)
    } else if (b.fold) this.slot(b, b.fold, b.goal)
    const dx = b.goal.x - position.x
    const dz = b.goal.z - position.z
    const d = Math.hypot(dx, dz)
    const near = b.mode === 'follow' ? (moving > 0.4 ? 0.5 : 1.5) : 0.22
    const wanted = b.mode === 'follow' && moving < 0.4 && b.calmFor > 0.4 ? near * 1.7 : near
    let speed = 0
    if (d > wanted) {
      const most = b.mode === 'follow' ? Math.max(4.4, moving * 1.3 + 1.5) : 5.6
      speed = clamp(d * (b.mode === 'follow' ? 1.5 : 2.2), 0.9, most)
      b.calmFor = 0
    } else {
      b.calmFor += dt
      if (b.mode !== 'follow' && !b.home) {
        b.home = true
        b.pastime.left = 0
      }
    }
    b.speed += (speed - b.speed) * (1 - Math.exp(-7 * dt))
    if (b.speed < 0.08) b.speed = 0
    const want = speed > 0 ? Math.atan2(dx, dz) : this.facing(b)
    if (want !== null) {
      const turn = (speed > 0 ? 9 : 2.6) * dt
      b.heading = wrap(b.heading + clamp(wrap(want - b.heading), -turn, turn))
    }
    const from = V.copy(position)
    position.x += Math.sin(b.heading) * b.speed * dt
    position.z += Math.cos(b.heading) * b.speed * dt
    this.spread(b, dt)
    pushOut(this.world.solids, position, 0.26, 1.1, MOVEMENT.stepUp)
    const went = Math.hypot(position.x - from.x, position.z - from.z) / dt
    const floor = floorUnder(this.world, this.world.solids, position.x, position.z, position.y)
    if (floor < position.y - 0.05) {
      b.fall += 15 * dt
      position.y = Math.max(floor, position.y - b.fall * dt)
    } else {
      b.fall = 0
      position.y = lerp(position.y, floor, 1 - Math.exp(-18 * dt))
    }
    // A wall in between is no obstacle for something that jumps like this.
    b.stuck = speed > 1 && went < speed * 0.3 ? b.stuck + dt : Math.max(0, b.stuck - dt)
    if (b.stuck > 0.45 && d > 1.2) this.jump(b)
    else if (d < 1.4 && b.mode !== 'follow' && Math.abs(b.goal.y - position.y) > 0.7) this.jump(b)
    this.stride(b, dt)
  }

  /** Which way an animal at rest turns. */
  private facing(b: Beast): number | null {
    if (b.fold) {
      const m = b.fold.middle()
      return Math.atan2(m.x - b.position.x, m.z - b.position.z)
    }
    if (b.mode === 'stay') return null
    const { scent } = this
    if (scent && b.calmFor > 0.8) return Math.atan2(scent.x - b.position.x, scent.z - b.position.z) + ((b.index % 3) - 1) * 0.22
    return null
  }

  private slot(b: Beast, fold: Fold, out: THREE.Vector3): void {
    const m = fold.middle()
    const n = Math.max(fold.spec.slots ?? FLOCK, 1)
    const a = ((fold.beasts.indexOf(b) + 0.5) / n) * Math.PI * 2 + 0.6
    const r = fold.spec.radius
    out.set(m.x + Math.sin(a) * r, m.y, m.z + Math.cos(a) * r)
  }

  private spread(b: Beast, dt: number): void {
    const { position } = b
    const away = (x: number, z: number, y: number, room: number): void => {
      const dx = position.x - x
      const dz = position.z - z
      const d = Math.hypot(dx, dz)
      if (d >= room || d < 1e-4 || Math.abs(position.y - y) > 1.2) return
      const k = ((room - d) / d) * Math.min(1, 6 * dt)
      position.x += dx * k
      position.z += dz * k
    }
    for (const o of this.beasts) if (o !== b && !o.leap) away(o.position.x, o.position.z, o.position.y, b.mode === 'follow' ? 0.95 : 0.6)
    const p = this.player.position
    if (b.mode === 'follow') away(p.x, p.z, p.y, 1.15)
  }

  private jump(b: Beast): void {
    b.stuck = 0
    const to = b.goal.clone()
    if (b.mode === 'follow') to.y = floorUnder(this.world, this.world.solids, to.x, to.z, this.player.position.y + 0.4)
    else to.y = floorUnder(this.world, this.world.solids, to.x, to.z, b.goal.y + 0.3)
    const flat = Math.hypot(to.x - b.position.x, to.z - b.position.z)
    b.leap = { from: b.position.clone(), to, high: 0.7 + flat * 0.13 + Math.max(0, to.y - b.position.y) * 0.35, t: 0, length: 0.42 + flat * 0.045 + Math.abs(to.y - b.position.y) * 0.05 }
    b.heading = Math.atan2(to.x - b.position.x, to.z - b.position.z)
  }

  private fly(b: Beast, leap: Leap, dt: number): void {
    leap.t += dt / leap.length
    const u = Math.min(1, leap.t)
    b.position.lerpVectors(leap.from, leap.to, u)
    b.position.y += 4 * u * (1 - u) * leap.high
    // Never through the player: the whole arc shifts aside.
    const p = this.player.position
    const dx = b.position.x - p.x
    const dz = b.position.z - p.z
    const d = Math.hypot(dx, dz)
    if (d < 1.2 && d > 1e-3 && b.position.y < p.y + 2.2) {
      const k = (1.2 - d) / d
      for (const q of [leap.from, leap.to, b.position]) q.add(S.set(dx * k, 0, dz * k))
    }
    b.pose.gait = 0.08 + u * 0.46
    b.pose.bound = 1
    b.pose.stride = 1
    if (u < 1) return
    b.leap = null
    b.pose.squash = 1
    b.speed = Math.min(b.speed, 2)
    this.feel.contact(b.position, { weight: 0.18, stuff: 'sand', lands: true })
  }

  /** Left far behind: comes over the nearest rise, out of sight, and runs in. */
  private catchUp(b: Beast): void {
    const { position, yaw } = this.player
    const a = yaw + Math.PI + ((b.index % 3) - 1) * 0.5
    this.set(b, position.x + Math.sin(a) * 24, position.z - Math.cos(a) * 24)
  }

  private stride(b: Beast, dt: number): void {
    const { pose } = b
    const bound = b.speed > 4 || (b.glad > 0 && b.speed > 1.2)
    pose.bound += ((bound ? 1 : 0) - pose.bound) * (1 - Math.exp(-8 * dt))
    pose.stride += (clamp(b.speed / 1.3, 0, 1) - pose.stride) * (1 - Math.exp(-10 * dt))
    const length = lerp(0.95, 2.1 + b.speed * 0.2, pose.bound)
    const before = pose.gait
    pose.gait = (pose.gait + (dt * b.speed) / length) % 1
    if (pose.bound > 0.6 && before < LANDS_AT && pose.gait >= LANDS_AT) {
      pose.squash = 0.8
      if (this.rng.next() < 0.6) this.feel.contact(b.position, { weight: 0.05, stuff: 'sand', lands: true })
    }
  }

  /** Height above the ground in the middle of a bound. */
  private bounce(b: Beast): number {
    const u = b.pose.gait / LANDS_AT
    if (b.leap || u >= 1) return 0
    return 4 * u * (1 - u) * (0.22 + Math.min(b.speed, 26) * 0.045) * b.pose.bound * b.pose.stride
  }

  /** Eases everything that shows how it feels. */
  private show(b: Beast, dt: number): void {
    const { pose } = b
    const { player, scent } = this
    pose.time += dt
    const ease = (from: number, to: number, rate: number): number => from + (to - from) * (1 - Math.exp(-rate * dt))
    pose.squash = ease(pose.squash, 0, 9)
    pose.bloom = ease(pose.bloom, this.bloom, 0.8)
    const p = b.pastime
    p.left -= dt
    if (p.left <= 0) this.muse(b)
    const resting = b.speed < 0.15 && !b.leap && b.calmFor > 0.3
    const manner = b.home ? b.fold?.spec.manner : undefined
    let rest = 0
    let graze = 0
    let turn = 0
    let smell = b.glad > 0 ? 1 : 0.12
    if (b.carrier) rest = b.lying ? 1 : 0
    else if (resting) {
      if (manner === 'drink') graze = 0.82 + 0.12 * Math.sin(pose.time * 2.3)
      else if (manner === 'rest') rest = 1
      else if (manner === 'watch') smell = Math.max(smell, 0.55)
      else {
        if (p.kind === 'graze') graze = 1
        if (p.kind === 'lie') rest = 1
        if (p.kind === 'look') turn = p.turn
      }
      if (!manner && p.kind === 'gaze') turn = this.sideways(b, player.position)
    }
    if (scent && b.mode === 'follow') {
      const bearing = Math.atan2(scent.x - b.position.x, scent.z - b.position.z)
      const off = wrap(bearing - b.heading)
      const right = Math.cos(off)
      // The surer the way, the higher the nose; the wrong way, it hangs and the head looks back.
      smell = Math.max(smell, b.speed > 0.5 ? smoothstep(-0.1, 0.85, right) : graze || rest ? 0.3 : 0.75)
      if (b.speed > 0.5 || !p.turn) turn = clamp(off, -1.1, 1.1) * (b.speed > 0.5 ? 0.75 : 1)
    }
    pose.rest = ease(pose.rest, rest, 3.2)
    pose.graze = ease(pose.graze, b.glad > 0.4 ? 0 : graze, 4.5)
    pose.turn = ease(pose.turn, turn, 5)
    pose.scent = ease(pose.scent, smell, 6)
  }

  private sideways(b: Beast, at: THREE.Vector3): number {
    return clamp(wrap(Math.atan2(at.x - b.position.x, at.z - b.position.z) - b.heading), -1.2, 1.2)
  }

  /** Finds something to do while nothing is asked of it. */
  private muse(b: Beast): void {
    const { rng } = this
    const roll = rng.next()
    const tired = b.calmFor > 14
    const kind = tired && roll < 0.55 ? 'lie' : roll < 0.3 ? 'graze' : roll < 0.62 ? 'gaze' : 'look'
    b.pastime = { kind, left: kind === 'lie' ? rng.range(8, 18) : rng.range(1.6, 5), turn: rng.range(-0.9, 0.9) }
  }

  private slope(b: Beast): THREE.Vector3 {
    if (b.carrier) return S.set(0, 1, 0).applyQuaternion(b.carrier.turn)
    if (b.leap) return FLAT
    const { x, y, z } = b.position
    if (y > this.world.heightAt(x, z) + 0.1) return FLAT
    const e = 0.4
    const h = this.world
    return S.set(h.heightAt(x - e, z) - h.heightAt(x + e, z), 2 * e, h.heightAt(x, z - e) - h.heightAt(x, z + e)).normalize()
  }
}
