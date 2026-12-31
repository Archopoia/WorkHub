import type { Game, Resident } from '@/game/Game'
import type { Scene } from '@/game/StageRunner'

/** What is taken down again stays until one is this much further away than where it was built. */
const LINGER = 1.25
/** Seconds between two looks around. */
const LOOK = 0.4

/** Something that stands somewhere only while the traveller is not too far away. */
export interface Standby {
  x: number
  z: number
  /** Built when the traveller comes this close, metres. */
  near: number
  build(): Scene
  /** It has been taken down. */
  gone?(): void
}

/** Builds what the traveller comes near to and takes down what they have left far behind, never more than one thing at a time. */
export class Nearby implements Resident {
  private readonly things: Array<{ what: Standby; scene: Scene | null }> = []
  private wait = 0

  constructor(private readonly game: Game) {}

  add(what: Standby): void {
    this.things.push({ what, scene: null })
  }

  tick(dt: number): void {
    this.wait -= dt
    if (this.wait > 0) return
    this.wait = LOOK
    this.look(1)
  }

  /** Builds all that is near right now; for the moments in which nobody is watching. */
  settle(): void {
    this.look(Number.POSITIVE_INFINITY)
  }

  private look(most: number): void {
    const { x, z } = this.game.player.position
    let left = most
    for (const t of this.things) {
      if (left <= 0) return
      const d = Math.hypot(t.what.x - x, t.what.z - z)
      if (!t.scene && d < t.what.near) t.scene = t.what.build()
      else if (t.scene && d > t.what.near * LINGER) {
        this.game.lower(t.scene)
        t.scene = null
        t.what.gone?.()
      } else continue
      left--
    }
  }
}
