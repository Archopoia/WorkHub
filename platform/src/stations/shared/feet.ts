import type { PilotHands, PilotPlace } from '@/game/pilot'

/** Feet that find their way in a place, for rehearsals: they speak the coordinates of the place. */
export class Feet {
  constructor(
    readonly hands: PilotHands,
    private readonly place: PilotPlace,
  ) {}

  /** Where one stands. */
  get here(): [number, number] {
    const { x, z } = this.hands.game.player.shown
    const [o, ex, ez] = [this.place.at(0, 0), this.place.at(1, 0), this.place.at(0, 1)]
    const [dx, dz] = [x - o.x, z - o.z]
    return [dx * (ex.x - o.x) + dz * (ex.z - o.z), dx * (ez.x - o.x) + dz * (ez.z - o.z)]
  }

  async to([x, z]: readonly [number, number], arrive = 0.6): Promise<void> {
    const p = this.place.at(x, z)
    await this.hands.walk(p.x, p.z, arrive)
  }

  async along(points: ReadonlyArray<readonly [number, number]>): Promise<void> {
    for (const p of points) await this.to(p)
  }
}
