import type { Text } from '@/i18n/text'
import type * as THREE from 'three'
import type { HandsOn, Stance, Worker } from '@/engine/player/stance'
import type { Feel, Held, Reachable } from './reach'

export interface StrapSpec {
  id: string
  /** What the key says beside it. */
  says?: Text
  /** The end one holds, world space. It moves with whoever leads. */
  at(out: THREE.Vector3): THREE.Vector3
  /** Where somebody who holds it goes now, feet and heading. Whoever leads decides. */
  stance(): Stance
  /** The hand does something else while the strap stays in it. */
  pressed(by: Worker): void
  reach?: number
  enabled?(): boolean
  taken?(by: Worker): void
  left?(by: Worker): void
}

/** Whoever leans back against the way this firmly for this long lets go: a share, and seconds. */
const AGAINST = 0.55
const PATIENCE = 0.6

/**
 * A strap by which one is led, or leads: it stays in the hand without a key being kept down, the body
 * walks where it goes, and only pulling back lets go of it.
 */
export class Strap implements Reachable {
  readonly touch = 'lead'
  readonly id: string
  readonly reach: number
  holder: Worker | null = null

  get says(): Text | undefined {
    return this.spec.says
  }

  constructor(
    readonly spec: StrapSpec,
    private readonly feel: Feel,
  ) {
    this.id = spec.id
    this.reach = spec.reach ?? 1.8
  }

  at(out: THREE.Vector3): THREE.Vector3 {
    return this.spec.at(out)
  }

  open(): boolean {
    return this.holder === null && (this.spec.enabled?.() ?? true)
  }

  begin(by: Worker): Held | null {
    if (by.busy) return null
    return new Led(this, by, this.feel)
  }

  /** Lets go for whoever holds it. */
  drop(): void {
    const { holder } = this
    if (!holder) return
    this.holder = null
    holder.hold = null
    holder.busy = null
    this.spec.left?.(holder)
  }
}

/** The strap in a hand. */
class Led implements Held, HandsOn {
  readonly closed = true
  private against = 0
  private back = false

  constructor(
    private readonly strap: Strap,
    private readonly by: Worker,
    feel: Feel,
  ) {
    strap.holder = by
    by.busy = this
    by.hold = strap.spec.stance()
    feel.contact(strap.at(by.position.clone()), { weight: 0.1, stuff: 'cloth' })
    strap.spec.taken?.(by)
  }

  get over(): boolean {
    return this.strap.holder !== this.by || this.against > PATIENCE
  }

  press(): void {
    this.strap.spec.pressed(this.by)
  }

  drive(x: number, z: number): void {
    const { yaw } = this.by
    this.back = x * Math.sin(yaw) - z * Math.cos(yaw) < -AGAINST
  }

  nudge(): void {}

  letGo(): void {
    this.strap.drop()
  }

  advance(worker: Worker, dt: number): void {
    worker.hold = this.strap.spec.stance()
    this.against = this.back ? this.against + dt : 0
  }

  pose(worker: Worker): void {
    const { reach } = worker.figure
    reach.right = this.strap.at((reach.right ?? worker.position).clone())
    reach.firm = 1
  }
}
