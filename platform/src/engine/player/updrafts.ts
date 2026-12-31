import { lerp, smoothstep } from '@/world/noise'
import { MOVEMENT, SINK, type Updraft } from './Mover'

/** A column of warm air, over woken water or hot stone. Heights are world heights, metres. */
export interface WarmAir {
  x: number
  z: number
  radius: number
  foot: number
  /** Up here it carries nobody any higher. */
  top: number
  /** Metres per second in the middle. */
  rise: number
  /** Pace at which one drifts in it; that of a glide when absent. */
  pace?: number
}

/** Metres below the top over which it grows weaker. */
const THIN = 5

/** All the warm air of the world. Somebody with a spread cloak is lifted by it, whoever they are. */
export class Updrafts {
  private readonly columns = new Set<WarmAir>()
  private readonly found: Updraft = { rise: 0, pace: 0, hold: 0 }

  add(column: WarmAir): () => void {
    this.columns.add(column)
    return () => this.columns.delete(column)
  }

  /** What rises at a point. The answer is used again by the next question. */
  readonly at = (x: number, y: number, z: number): Updraft | null => {
    let best = 0
    for (const c of this.columns) {
      if (y < c.foot || y > c.top) continue
      const inside = 1 - smoothstep(0.6, 1, Math.hypot(x - c.x, z - c.z) / c.radius)
      const share = inside * (1 - smoothstep(c.top - THIN, c.top, y))
      if (share <= best) continue
      best = share
      this.found.hold = inside
      // Towards the rim and the top it passes into a common glide, without a jolt.
      this.found.rise = lerp(-SINK, c.rise, share)
      this.found.pace = lerp(MOVEMENT.glideSpeed, c.pace ?? MOVEMENT.glideSpeed, share)
    }
    return best > 0 ? this.found : null
  }
}
