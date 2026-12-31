import type { Text } from '@/i18n/text'
import * as THREE from 'three'
import { wrap } from '@/engine/player/Mover'
import { PLAYER, type HandsOn, type Stance, type Worker } from '@/engine/player/stance'
import { clamp } from '@/world/noise'
import type { Feel, Held, Reachable, Stuff } from './reach'

/** How the body puts its weight into it. */
export type Effort = 'pull' | 'push' | 'hoist' | 'turn'

/**
 * Something heavy with a handle: a gate on a rope, a beam, a sledge, a sail.
 * `value` says how far it has been moved, in whatever unit the thing likes.
 */
export interface GripSpec {
  id: string
  /** What the key says beside it. */
  says?: Text
  /** Where the feet stand and which way the body faces while the thing is at `value`; world space. */
  stance(value: number): Stance
  /** Where the hands close; they travel with the moving part. */
  right: THREE.Object3D
  left?: THREE.Object3D
  effort: Effort
  value: number
  min: number
  max: number
  /** Where it comes to rest. Let go in between, it slides to the nearest one. */
  notches?: readonly number[]
  /** Units per second under a steady pull. The same for everybody. */
  speed: number
  /** Goes back by itself when nobody holds it. */
  spring?: { to: number; speed: number }
  /** World direction that means "more", for things that move while the feet stay where they are. */
  way?(value: number): readonly [number, number]
  /** Moves the thing. */
  moved(value: number, by: Worker | null): void
  /** It has come to rest on a notch, or reached one of its ends. */
  arrived?(value: number, by: Worker | null): void
  enabled?(): boolean
  /** It does not budge right now, however hard one pulls: too heavy for one, or held at its other end. */
  stuck?(): boolean
  reach?: number
  priority?: number
  stuff?: Stuff
  /** 0 a lever, 1 a boulder: how hard it lands. */
  weight?: number
  /** Where the heavy part meets the ground, if it does. */
  lands?(): THREE.Vector3
}

const EPS = 1e-4

function towards(from: number, to: number, step: number): number {
  return Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step
}

/** The mechanics of moving one heavy thing along its path, for the player and for anybody else. */
export class Haul implements Reachable, Held, HandsOn {
  readonly touch = 'haul'
  readonly id: string
  readonly reach: number
  readonly priority: number
  value: number
  closed = false
  private worker: Worker | null = null
  /** Whoever moved it last, also after letting go. */
  private by: Worker | null = null
  private want = 0
  private goal: number | null = null
  private slide: number | null = null
  private rate = 0
  /** Pulls with all their might while nothing moves. */
  private vain = 0
  private rested: number
  private readonly right = new THREE.Vector3()
  private readonly left = new THREE.Vector3()

  get says(): Text | undefined {
    return this.spec.says
  }

  constructor(
    readonly spec: GripSpec,
    private readonly feel: Feel,
  ) {
    this.id = spec.id
    this.reach = spec.reach ?? 1.7
    this.priority = spec.priority ?? 0
    this.value = this.rested = spec.value
    spec.moved(this.value, null)
  }

  at(out: THREE.Vector3): THREE.Vector3 {
    this.spec.right.getWorldPosition(out)
    if (this.spec.left) out.lerp(this.spec.left.getWorldPosition(this.left), 0.5)
    return out
  }

  /** Somebody of the story who holds it gives way to the player. */
  open(): boolean {
    return this.worker?.id !== PLAYER && (this.spec.enabled?.() ?? true)
  }

  get holder(): Worker | null {
    return this.worker
  }

  /** Nobody holds it and nothing about it is still moving. */
  get still(): boolean {
    return this.worker === null && this.slide === null && this.rate === 0
  }

  begin(by: Worker): Held | null {
    if (this.worker) {
      if (by.id !== PLAYER || this.worker.id === PLAYER) return null
      this.letGo()
    }
    this.worker = this.by = by
    this.closed = false
    this.want = 0
    this.goal = this.slide = null
    by.hold = this.spec.stance(this.value)
    by.busy = this
    return this
  }

  drive(x: number, z: number): void {
    const l = Math.hypot(x, z)
    if (l < 0.25) {
      this.want = 0
      return
    }
    const [wx, wz] = this.way()
    const along = (x * wx + z * wz) / l
    this.goal = null
    // Everybody hauls at the same pace; only the direction is theirs.
    this.want = Math.abs(along) < 0.3 ? 0 : Math.sign(along)
  }

  nudge(): void {
    const { notches, min, max } = this.spec
    const stops = notches ?? [min, max]
    this.bring(stops.find((n) => n > this.value + EPS) ?? (stops[0] as number))
  }

  /** Hauls to a given value and keeps hold of it there. */
  bring(value: number): void {
    this.goal = clamp(value, this.spec.min, this.spec.max)
  }

  letGo(): void {
    const w = this.worker
    if (!w) return
    if (w.busy === this) w.busy = null
    w.hold = null
    this.worker = null
    this.closed = false
    this.want = 0
    this.goal = null
    this.slide = this.spec.spring ? null : this.nearest()
  }

  /** Puts it somewhere without anybody touching it. */
  set(value: number): void {
    this.slide = null
    this.value = this.rested = clamp(value, this.spec.min, this.spec.max)
    this.spec.moved(this.value, null)
  }

  tick(dt: number): void {
    const { spec, worker } = this
    this.rate = this.vain = 0
    if (worker) {
      const stance = spec.stance(this.value)
      worker.hold = stance
      if (!this.closed) {
        this.closed = Math.hypot(stance.x - worker.position.x, stance.z - worker.position.z) < 0.12 && Math.abs(wrap(stance.yaw - worker.yaw)) < 0.3
        if (this.closed) this.feel.hear('grip', this.at(this.right), 0.6)
        return
      }
      const go = this.goal === null ? this.want : Math.sign(Math.abs(this.goal - this.value) < EPS ? 0 : this.goal - this.value)
      if (go !== 0 && spec.stuck?.()) this.vain = go
      else if (go !== 0) this.move(this.goal ?? (go > 0 ? spec.max : spec.min), spec.speed * dt, dt, false)
      else if (spec.notches) this.move(this.nearest() ?? this.value, spec.speed * 0.9 * dt, dt, true)
    } else if (this.slide !== null) {
      this.move(this.slide, spec.speed * 1.5 * dt, dt, true)
      if (Math.abs(this.value - this.slide) < EPS) this.slide = null
    } else if (spec.spring) {
      this.move(spec.spring.to, spec.spring.speed * dt, dt, true)
    }
  }

  pose({ figure, yaw }: Worker): void {
    const { spec, right, left } = this
    figure.reach.right = spec.right.getWorldPosition(right)
    figure.reach.left = spec.left ? spec.left.getWorldPosition(left) : null
    figure.reach.firm = this.closed ? 1 : 0.55
    if (!this.closed) return
    const [wx, wz] = this.way()
    const forward = (wx * Math.sin(yaw) - wz * Math.cos(yaw)) * Math.sign(this.rate)
    const { effort } = spec
    if (this.vain !== 0) figure.motion.strain = (effort === 'push') === this.vain > 0 ? 1 : -1
    else if (Math.abs(forward) > 0.3) figure.motion.strain = Math.sign(forward)
    else if (this.rate !== 0) figure.motion.strain = effort === 'push' ? 0.6 : effort === 'turn' ? 0.35 : -0.6
    else figure.motion.strain = effort === 'push' ? 0.3 : effort === 'turn' ? 0 : -0.3
  }

  private move(to: number, step: number, dt: number, resting: boolean): void {
    const { spec } = this
    const before = this.value
    // Values at which it can rest are met exactly, so that everybody may compare them.
    const near = towards(before, to, step)
    const next = [spec.min, spec.max, ...(spec.notches ?? [])].find((n) => n !== before && Math.abs(n - near) < EPS) ?? near
    if (next !== before) {
      this.value = next
      this.rate = (next - before) / dt
      spec.moved(next, this.by)
      for (const n of spec.notches ?? []) if ((n - before) * (n - next) <= 0 && Math.abs(n - before) > EPS) this.feel.hear('notch', this.at(this.right), 0.7)
    }
    const seated = next === spec.min || next === spec.max || (resting && (spec.notches ?? []).includes(next))
    if (!seated || next === this.rested) return
    this.rested = next
    this.feel.contact(spec.lands?.() ?? this.at(this.right), { weight: spec.weight ?? 0.4, stuff: spec.stuff ?? 'wood', lands: spec.lands !== undefined })
    spec.arrived?.(next, this.by)
  }

  /** Direction in the world that means "more". */
  way(): readonly [number, number] {
    const { spec, value } = this
    const e = (spec.max - spec.min) * 0.01
    const a = spec.stance(clamp(value - e, spec.min, spec.max))
    const b = spec.stance(clamp(value + e, spec.min, spec.max))
    const x = b.x - a.x
    const z = b.z - a.z
    const l = Math.hypot(x, z)
    if (l > 1e-5) return [x / l, z / l]
    if (spec.way) return spec.way(value)
    const { yaw } = spec.stance(value)
    // Feet that stay: more means away when pushing, towards oneself otherwise.
    const s = spec.effort === 'push' ? 1 : -1
    return [Math.sin(yaw) * s, -Math.cos(yaw) * s]
  }

  private nearest(): number | null {
    const { notches, min, max } = this.spec
    let best: number | null = null
    // Without notches it stays where it is, except right before an end, where it falls into place.
    const near = (max - min) * 0.06
    for (const n of notches ?? [min, max]) if ((notches || Math.abs(n - this.value) < near) && (best === null || Math.abs(n - this.value) < Math.abs(best - this.value))) best = n
    return best
  }
}
