import type { Text } from '@/i18n/text'
import * as THREE from 'three'
import type { Player } from '@/engine/player/Player'
import { SEAT } from '@/engine/player/stance'
import type { Held, Reachable } from './hands/reach'

export interface SeatSpec {
  id: string
  /** What the key says beside it. */
  says?: Text
  /** What carries whoever sits there. Its origin is where the feet rest, its front looks along -z; it may move, turn and tilt. */
  on: THREE.Object3D
  /** Height of the seat above the feet, metres; that of a bench when absent. */
  high?: number
  reach?: number
  enabled?(): boolean
  /** Whether one may get up right now. */
  free?(): boolean
  /** Seconds of standing still beside it after which one sits down without any key; never when absent. */
  linger?: number
  taken?(): void
  left?(): void
}

/** How near somebody stands who means to sit down, metres, and how still, metres per second. */
const BESIDE = 1.1
const STILL = 0.3

/** Somewhere the traveller can sit down: a wall, a cushion, the edge of a cloth, the flank of an animal. The next step makes them get up. */
export class Seat implements Reachable {
  readonly touch = 'sit'
  readonly id: string
  readonly reach: number
  /** The traveller sits here. */
  taken = false
  private lingered = 0

  get says(): Text | undefined {
    return this.spec.says
  }

  constructor(
    readonly spec: SeatSpec,
    private readonly player: Player,
  ) {
    this.id = spec.id
    this.reach = spec.reach ?? 1.7
  }

  at(out: THREE.Vector3): THREE.Vector3 {
    this.spec.on.getWorldPosition(out)
    out.y += this.spec.high ?? SEAT
    return out
  }

  open(): boolean {
    return !this.taken && !this.player.aboard && (this.spec.enabled?.() ?? true)
  }

  begin(): Held | null {
    this.take()
    return null
  }

  /** The traveller sits down, also without being asked, as after a cut. */
  take(): void {
    const { on, high, free, taken, left } = this.spec
    if (this.taken) return
    this.player.board(on, {
      ...(high === undefined ? {} : { high }),
      off: () => free?.() ?? true,
      left: () => {
        this.taken = false
        this.lingered = 0
        left?.()
      },
    })
    this.taken = true
    taken?.()
  }

  /** Has the traveller get up. */
  leave(): void {
    if (this.taken) this.player.board(null)
  }

  tick(dt: number): void {
    const { linger } = this.spec
    if (linger === undefined) return
    const { position, mover, busy, hold } = this.player
    const near = this.at(SPOT).distanceTo(position) < BESIDE + (this.spec.high ?? SEAT)
    this.lingered = near && mover.speed < STILL && !busy && !hold && this.open() ? this.lingered + dt : 0
    if (this.lingered > linger) this.take()
  }
}

const SPOT = new THREE.Vector3()
