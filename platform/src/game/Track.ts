import type { Player } from '@/engine/player/Player'

/** Below this pace somebody has stopped, metres per second. */
const HALT = 0.5

/** What the feet have done since a moment: how far they went, how long they moved, how often they stopped. */
export class Track {
  /** Metres really gone. */
  walked = 0
  /** Seconds during which the feet moved. */
  moving = 0
  /** How often a walk was broken off. */
  stops = 0
  private x = 0
  private z = 0
  private went = false

  constructor(private readonly player: Player) {
    this.begin()
  }

  /** Forgets what was; counts from here. */
  begin(): void {
    const { x, z } = this.player.position
    this.x = x
    this.z = z
    this.walked = 0
    this.moving = 0
    this.stops = 0
    this.went = false
  }

  /** Metres from where it began, as the crow flies. */
  get straight(): number {
    const { x, z } = this.player.position
    return Math.hypot(x - this.x, z - this.z)
  }

  /** Metres per second while the feet moved; null where nobody walked. */
  get pace(): number | null {
    return this.moving > 0 ? this.walked / this.moving : null
  }

  tick(dt: number): void {
    const { player } = this
    // What carries somebody or pulls them along is not their own way.
    const speed = player.hold || player.aboard ? 0 : player.mover.speed
    const goes = speed >= HALT
    if (goes) {
      this.walked += speed * dt
      this.moving += dt
    } else if (this.went) this.stops++
    this.went = goes
  }
}
