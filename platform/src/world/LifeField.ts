import { clamp, noise2, smoothstep } from './noise'

/**
 * How alive the land is, texel by texel. Water raises the goal; the land then grows towards it in
 * front of the player's eyes, first where the water is and from there outwards, like a slow wave.
 */
export const LIFE_SIZE = 512
/** Metres covered by the field, centred on the hub. */
export const LIFE_EXTENT = 2048

export type LifeChannel = 0 | 1 | 2 | 3
export const GRASS: LifeChannel = 0
export const DAMP: LifeChannel = 1
export const BLOOM: LifeChannel = 2
export const PAVED: LifeChannel = 3

type Levels = Partial<Record<LifeChannel, number>>

/** Seconds until the wave of a spring has crossed its own ground; a wider spring is a stronger one. */
const CROSSING = 12
/** Limits of that wave, and the pace at which green creeps away from running water, metres per second. */
const WAVE = { slow: 2, fast: 9 }
const SEEP = 5
/** The front runs ahead here and lags behind there: by which share, and over how many metres it changes. */
const RAGGED = { share: 0.36, size: 38 }
/** Share of full life that a texel gains per second once the wave is there. */
const GROWTH = 0.35

/** One stretch of texels in every row of the field. */
class Spans {
  readonly from = new Int16Array(LIFE_SIZE).fill(LIFE_SIZE)
  readonly to = new Int16Array(LIFE_SIZE).fill(-1)

  /** Widens the stretch of a row so that it covers a texel. */
  add(row: number, i: number): void {
    if (i < (this.from[row] as number)) this.from[row] = i
    if (i > (this.to[row] as number)) this.to[row] = i
  }

  clear(row: number): void {
    this.from[row] = LIFE_SIZE
    this.to[row] = -1
  }
}

export class LifeField {
  readonly now = new Uint8Array(LIFE_SIZE * LIFE_SIZE * 4)
  private readonly goal = new Uint8Array(LIFE_SIZE * LIFE_SIZE * 4)
  private readonly exact = new Float32Array(LIFE_SIZE * LIFE_SIZE * 4)
  /** Seconds until the wave reaches a texel. */
  private readonly wait = new Float32Array(LIFE_SIZE * LIFE_SIZE)
  /** Texels that wait or grow, and those that look different since somebody took the changes. */
  private readonly growing = new Spans()
  private readonly changed = new Spans()

  /** Lets a wave run once where nobody sees it, so that the machine does not learn it on the first spring that wakes before somebody's eyes. */
  static rehearse(): void {
    const field = new LifeField()
    const levels: Levels = { [GRASS]: 1, [DAMP]: 0.8, [BLOOM]: 0.7 }
    for (const x of [-200, 200]) field.bloomAt(x, 0, 90, 80, levels)
    field.bloomAlong([[-300, 0], [0, 200], [300, 0]], 9, 15, levels)
    for (let i = 0; i < 60; i++) field.advance(0.5)
    field.takeChanges(() => {})
  }

  /** Value in 0..1 at a world position. */
  at(x: number, z: number, channel: LifeChannel = GRASS): number {
    const u = clamp((x / LIFE_EXTENT + 0.5) * LIFE_SIZE - 0.5, 0, LIFE_SIZE - 1.001)
    const v = clamp((z / LIFE_EXTENT + 0.5) * LIFE_SIZE - 0.5, 0, LIFE_SIZE - 1.001)
    const i = u | 0
    const j = v | 0
    const fx = u - i
    const fz = v - j
    const k = (j * LIFE_SIZE + i) * 4 + channel
    const n = this.now
    const a = n[k] as number
    const b = n[k + 4] as number
    const c = n[k + LIFE_SIZE * 4] as number
    const d = n[k + LIFE_SIZE * 4 + 4] as number
    return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) / 255
  }

  /** A spring wakes: life spreads from a point as far as `radius`, and thins out over `falloff` metres more. */
  bloomAt(x: number, z: number, radius: number, falloff: number, levels: Levels): void {
    this.brush(x, z, x, z, radius, falloff, clamp(radius / CROSSING, WAVE.slow, WAVE.fast), levels)
  }

  /** Water runs along a path: life creeps from it to both sides. */
  bloomAlong(points: ReadonlyArray<readonly [number, number]>, width: number, falloff: number, levels: Levels): void {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1] as readonly [number, number]
      const [bx, bz] = points[i] as readonly [number, number]
      this.brush(ax, az, bx, bz, width, falloff, SEEP, levels)
    }
  }

  /** Lets time pass, as much of it at once as one likes: the outcome is the same as in many small steps. */
  advance(dt: number): void {
    const { now, goal, exact, wait, growing, changed } = this
    for (let j = 0; j < LIFE_SIZE; j++) {
      const from = growing.from[j] as number
      const to = growing.to[j] as number
      if (to < from) continue
      growing.clear(j)
      for (let i = from; i <= to; i++) {
        const t = j * LIFE_SIZE + i
        const left = wait[t] as number
        if (left > dt) {
          wait[t] = left - dt
          growing.add(j, i)
          continue
        }
        wait[t] = 0
        for (let k = t * 4; k < t * 4 + 4; k++) {
          const wanted = goal[k] as number
          if (exact[k] === wanted) continue
          const level = Math.min(wanted, (exact[k] as number) + GROWTH * 255 * (dt - left))
          exact[k] = level
          if (level < wanted) growing.add(j, i)
          const shown = Math.round(level)
          if (shown === now[k]) continue
          now[k] = shown
          changed.add(j, i)
        }
      }
    }
  }

  /** Jumps to the goal: a world that has already grown is there at once. */
  settle(): void {
    this.now.set(this.goal)
    this.exact.set(this.goal)
    this.wait.fill(0)
    for (let j = 0; j < LIFE_SIZE; j++) {
      this.growing.clear(j)
      this.changed.add(j, 0)
      this.changed.add(j, LIFE_SIZE - 1)
    }
  }

  /** Hands out the stretches of `now` that have changed since the last call, row by row. */
  takeChanges(visit: (start: number, count: number) => void): void {
    const { from, to } = this.changed
    for (let j = 0; j < LIFE_SIZE; j++) {
      const first = from[j] as number
      const last = to[j] as number
      if (last < first) continue
      visit((j * LIFE_SIZE + first) * 4, (last - first + 1) * 4)
      this.changed.clear(j)
    }
  }

  /** Raises the goal around a line from a to b, and lets a wave of so many metres per second run out from it. */
  private brush(ax: number, az: number, bx: number, bz: number, radius: number, falloff: number, speed: number, levels: Levels): void {
    const { goal, exact, wait } = this
    const cell = LIFE_EXTENT / LIFE_SIZE
    const reach = radius + falloff
    const index = (v: number): number => clamp(Math.round((v / LIFE_EXTENT + 0.5) * LIFE_SIZE - 0.5), 0, LIFE_SIZE - 1)
    const i0 = index(Math.min(ax, bx) - reach)
    const i1 = index(Math.max(ax, bx) + reach)
    const j0 = index(Math.min(az, bz) - reach)
    const j1 = index(Math.max(az, bz) + reach)
    const dx = bx - ax
    const dz = bz - az
    const square = dx * dx + dz * dz || 1
    const entries = Object.entries(levels).map(([c, v]) => [Number(c), v as number] as const)
    for (let j = j0; j <= j1; j++) {
      const z = (j + 0.5 - LIFE_SIZE / 2) * cell - az
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5 - LIFE_SIZE / 2) * cell - ax
        const along = clamp((x * dx + z * dz) / square, 0, 1)
        const far = (x - dx * along) ** 2 + (z - dz * along) ** 2
        if (far >= reach * reach) continue
        const distance = Math.sqrt(far)
        const share = 1 - smoothstep(radius, reach, distance)
        const t = j * LIFE_SIZE + i
        let rests = true
        for (let k = t * 4; k < t * 4 + 4; k++) if (exact[k] !== goal[k]) rests = false
        let raised = false
        for (const [c, v] of entries) {
          const k = t * 4 + c
          const level = Math.round(clamp(share * v, 0, 1) * 255)
          if (level < (goal[k] as number) || level === exact[k]) continue
          goal[k] = level
          raised = true
        }
        if (!raised) continue
        // Whichever water is there first wakes it.
        const arrives = (distance / speed) * (1 + RAGGED.share * noise2((x + ax) / RAGGED.size, (z + az) / RAGGED.size, 11))
        wait[t] = rests ? arrives : Math.min(wait[t] as number, arrives)
        this.growing.add(j, i)
      }
    }
  }
}
