import { ARMS, armId, bed, HUB_ROUND, mouth, onRing, ringOf, round, spokeAngle, SPOKES, spot, SPOTS, type Course } from '@/world/land'

type Point = readonly [number, number]

/** Metres between two points of a centre line. */
const STEP = 2

/** A piece of the river bed between two places where it parts: an arm, the ring round a place, a channel of the hub. */
export interface Stretch {
  id: string
  /** Centre line, evenly spaced; a ring ends where it began. */
  points: readonly Point[]
  length: number
  /** A ring runs back into itself. */
  ring: boolean
  /** The spot a ring runs round. */
  spot: string | null
  /** Where an arm or a channel begins and where it ends; null in the basin of the hub. A ring has no ends. */
  ends: ReadonlyArray<End | null>
}

/** Where a stretch meets others: at a fork, or somewhere on a ring. */
export interface End {
  spot: string
  fork: boolean
  /** Metres along the ring. */
  along: number
}

/** The same line with a point every couple of metres. */
function even(points: readonly Point[]): { points: Point[]; length: number } {
  const lengths = points.map((p, i) => (i === 0 ? 0 : Math.hypot(p[0] - (points[i - 1] as Point)[0], p[1] - (points[i - 1] as Point)[1])))
  const length = lengths.reduce((a, b) => a + b, 0)
  const n = Math.max(1, Math.round(length / STEP))
  const out: Point[] = []
  let i = 1
  let before = 0
  for (let k = 0; k <= n; k++) {
    const want = (length * k) / n
    while (i < points.length - 1 && before + (lengths[i] as number) < want) {
      before += lengths[i] as number
      i++
    }
    const a = points[i - 1] as Point
    const b = points[i] as Point
    const t = Math.min(1, (want - before) / ((lengths[i] as number) || 1))
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  return { points: out, length }
}

/** Metres along the ring round a spot at which something meets it. */
function alongRing(at: string, angle: number): number {
  const full = Math.PI * 2
  return (((angle % full) + full) % full) * ringOf(spot(at))
}

function endOf(at: string, angle: number): End {
  const fork = ringOf(spot(at)) === 0
  return { spot: at, fork, along: fork ? 0 : alongRing(at, angle) }
}

const ringId = (at: string): string => `ring:${at}`
const spokeId = (k: number): string => `spoke:${k}`

/** The whole bed of the river. */
export const STRETCHES: readonly Stretch[] = [
  ...ARMS.map((arm) => ({ id: armId(arm), ring: false, spot: null, ends: [endOf(arm.from, mouth(arm, arm.from)), endOf(arm.to, mouth(arm, arm.to))], ...even(bed(arm)) })),
  ...SPOTS.filter((s) => ringOf(s) > 0).map((s) => ({ id: ringId(s.id), ring: true, spot: s.id, ends: [], ...even(round(s, 0)) })),
  ...SPOKES.map((points, k) => ({ id: spokeId(k), ring: false, spot: null, ends: [null, endOf('hub', spokeAngle(k))], ...even(points) })),
]
const byId = new Map(STRETCHES.map((s, index) => [s.id, { stretch: s, index }]))

/** One stretch as a road runs through it. */
export interface Passage {
  stretch: Stretch
  /** Its place in STRETCHES. */
  index: number
  /** Metres along the road at which the water enters it, and how far the road runs in it. */
  from: number
  length: number
  /** Metres along the stretch at which the water enters. */
  enter: number
  /** It runs the way the stretch was drawn. */
  forward: boolean
}

/** The way of the water of one road, from the basin of the hub to its last spot and once round it. */
export class Watercourse {
  readonly passages: readonly Passage[]
  readonly points: readonly Point[]
  readonly length: number
  /** By index of the course's spots: metres at which the water gets to its ring. The hub is where it comes from. */
  readonly reaches: readonly number[]
  private readonly along: readonly number[]

  constructor({ spots, arms }: Pick<Course, 'spots' | 'arms'>) {
    const passages: Passage[] = []
    const reaches = [0]
    let length = 0
    const pass = (id: string, enter: number, run: number, forward: boolean): void => {
      const { stretch, index } = byId.get(id) as { stretch: Stretch; index: number }
      passages.push({ stretch, index, from: length, length: run, enter, forward })
      length += run
    }
    const turn = (at: string, from: number, to: number): void => {
      const full = Math.PI * 2
      const angle = ((((to - from) % full) + full * 1.5) % full) - Math.PI
      pass(ringId(at), alongRing(at, from), Math.abs(angle) * ringOf(spot(at)), angle >= 0)
    }
    arms.forEach((arm, i) => {
      const at = spots[i] as string
      const before = arms[i - 1]
      const out = mouth(arm, at)
      if (before) {
        if (ringOf(spot(at)) > 0) turn(at, mouth(before, at), out)
      } else if (at === 'hub') {
        const k = Math.round(((out - spokeAngle(0)) / Math.PI) * 4 + 8) % 8
        const spoke = byId.get(spokeId(k))?.stretch as Stretch
        pass(spoke.id, 0, spoke.length, true)
        turn(at, spokeAngle(k), out)
      }
      const id = armId(arm)
      const { length: run } = byId.get(id)?.stretch as Stretch
      const forward = arm.from === at
      pass(id, forward ? 0 : run, run, forward)
      reaches.push(length)
    })
    // At the end it runs round the last island until it meets itself.
    const last = spots.at(-1) as string
    const home = arms.at(-1)
    if (home && ringOf(spot(last)) > 0) turn(last, mouth(home, last), mouth(home, last) + Math.PI - 1e-6)
    this.passages = passages
    this.length = length
    this.reaches = reaches
    const points: Point[] = []
    const along: number[] = []
    for (const p of passages) {
      const n = Math.max(1, Math.round(p.length / STEP))
      for (let k = points.length === 0 ? 0 : 1; k <= n; k++) {
        const s = (p.length * k) / n
        points.push(within(p, s))
        along.push(p.from + s)
      }
    }
    this.points = points
    this.along = along
  }

  /** A point of the road and the direction the water runs there. */
  at(along: number): { x: number; z: number; dx: number; dz: number } {
    const i = this.index(along)
    const a = this.points[i] as Point
    const b = this.points[i + 1] as Point
    const from = this.along[i] as number
    const run = (this.along[i + 1] as number) - from || 1
    const t = Math.min(1, Math.max(0, (along - from) / run))
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }
  }

  /** The points of the road between two distances. */
  between(from: number, to: number): Point[] {
    const a = this.at(from)
    const b = this.at(to)
    return [[a.x, a.z], ...this.points.filter((_, i) => (this.along[i] as number) > from && (this.along[i] as number) < to), [b.x, b.z]]
  }

  /**
   * How far along the road somebody is, and how far beside it, metres. `near` is where they were a
   * moment ago: a road that comes close to itself does not make them jump.
   */
  beside(x: number, z: number, near?: number): { along: number; off: number } {
    let best = 0
    let off = Number.POSITIVE_INFINITY
    for (let i = 0; i < this.points.length; i++) {
      const s = this.along[i] as number
      if (near !== undefined && Math.abs(s - near) > 90) continue
      const p = this.points[i] as Point
      const d = Math.hypot(p[0] - x, p[1] - z)
      if (d < off) {
        off = d
        best = s
      }
    }
    return near !== undefined && off > 120 ? this.beside(x, z) : { along: best, off }
  }

  private index(along: number): number {
    let lo = 0
    let hi = this.points.length - 2
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if ((this.along[mid] as number) <= along) lo = mid
      else hi = mid - 1
    }
    return lo
  }
}

/** Point of a passage, metres after the water has entered it. */
function within({ stretch, enter, forward }: Passage, s: number): Point {
  const { points, length, ring } = stretch
  let at = enter + (forward ? s : -s)
  if (ring) at = ((at % length) + length) % length
  const u = (Math.min(length, Math.max(0, at)) / length) * (points.length - 1)
  const i = Math.min(points.length - 2, Math.floor(u))
  const a = points[i] as Point
  const b = points[i + 1] as Point
  return [a[0] + (b[0] - a[0]) * (u - i), a[1] + (b[1] - a[1]) * (u - i)]
}

/** Where the k-th channel of the hub begins, at the edge of the paved round. */
export function spring(k: number): Point {
  return [Math.cos(spokeAngle(k)) * HUB_ROUND, Math.sin(spokeAngle(k)) * HUB_ROUND]
}

/** Where the ring of a spot is met when one comes from a certain direction. */
export function gateOf(at: string, angle: number): Point {
  return onRing(spot(at), angle)
}
