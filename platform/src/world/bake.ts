import { bakeRows, trackMask, type BakedLand, type LandPlan } from './heightfield'

export interface BakedWorld {
  plan: LandPlan
  /** Fine heights around the play area. */
  land: BakedLand
  /** Coarse heights out to the horizon. */
  far: BakedLand
  /** Track coverage, aligned with `land`. */
  track: Float32Array
}

const SIZE = 1024
const CELL = 2
const FAR_SIZE = 384
const FAR_CELL = 26

/**
 * Shapes the whole desert in small slices so the title screen never stutters.
 * `pause` gives the browser a breath between slices (tests pass a no-op).
 */
export async function bakeWorld(plan: LandPlan, onProgress: (done: number) => void = () => {}, pause: () => Promise<void> = breathe): Promise<BakedWorld> {
  const heights = new Float32Array(SIZE * SIZE)
  const track = new Float32Array(SIZE * SIZE)
  const farHeights = new Float32Array(FAR_SIZE * FAR_SIZE)
  const origin = -((SIZE - 1) * CELL) / 2
  const farOrigin = -((FAR_SIZE - 1) * FAR_CELL) / 2
  const total = SIZE + FAR_SIZE
  let since = now()
  for (let j = 0; j < SIZE; j += 8) {
    const to = Math.min(SIZE, j + 8)
    heights.set(bakeRows(plan, SIZE, CELL, j, to), j * SIZE)
    for (let r = j; r < to; r++) for (let i = 0; i < SIZE; i++) track[r * SIZE + i] = trackMask(plan, origin + i * CELL, origin + r * CELL)
    if (now() - since > 14) {
      onProgress(to / total)
      await pause()
      since = now()
    }
  }
  for (let j = 0; j < FAR_SIZE; j += 8) {
    const to = Math.min(FAR_SIZE, j + 8)
    farHeights.set(bakeRows(plan, FAR_SIZE, FAR_CELL, j, to), j * FAR_SIZE)
    if (now() - since > 14) {
      onProgress((SIZE + to) / total)
      await pause()
      since = now()
    }
  }
  onProgress(1)
  return {
    plan,
    land: { size: SIZE, cell: CELL, origin, heights },
    far: { size: FAR_SIZE, cell: FAR_CELL, origin: farOrigin, heights: farHeights },
    track,
  }
}

function now(): number {
  return performance.now()
}

function breathe(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}
