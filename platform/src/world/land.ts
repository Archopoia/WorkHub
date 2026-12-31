import data from '@/data/land.json'
import type { StationId } from '@/science/evidence'
import type { LandPlan } from './heightfield'

/**
 * The map of the land. It never changes: what changes is where water runs.
 *
 * A hub in the middle, places around it in the direction of the skills they speak about, springs
 * at the edge where Houses open, and one dry river that joins them all. The river is the graph
 * every quest is drawn on, so quests of different Houses share its arms wherever they can.
 * Drawn by tools/plan-land.ts.
 */
export interface Spot {
  id: string
  kind: 'hub' | 'place' | 'spring' | 'fork'
  /** The station that stands here. */
  station: StationId | null
  /** Radius of level ground, metres. */
  room: number
  x: number
  z: number
}

/** A stretch of the river between two spots. */
export interface Arm {
  from: string
  to: string
  points: ReadonlyArray<readonly [number, number]>
  length: number
}

export const SPOTS = data.nodes as readonly Spot[]
export const ARMS = data.arms as unknown as readonly Arm[]

const byId = new Map(SPOTS.map((s) => [s.id, s]))
const neighbours = new Map<string, Array<{ arm: Arm; to: string }>>(SPOTS.map((s) => [s.id, []]))
for (const arm of ARMS) {
  neighbours.get(arm.from)?.push({ arm, to: arm.to })
  neighbours.get(arm.to)?.push({ arm, to: arm.from })
}

export function spot(id: string): Spot {
  const s = byId.get(id)
  if (!s) throw new Error(`no such spot: ${id}`)
  return s
}

/** Name of a stretch of river, whichever way it is walked. */
export function armId(arm: Pick<Arm, 'from' | 'to'>): string {
  return `${arm.from}~${arm.to}`
}

/** A way along the river: the stretches in order, and where it runs. */
export interface Course {
  /** Spots passed, the first and the last included. */
  spots: string[]
  arms: Arm[]
  points: Array<readonly [number, number]>
  length: number
}

/** Crossing the ground of somebody else's place costs as much as this detour, metres. */
const TRESPASS = 160

/** The shortest way along the river between two spots; it goes round places that are not its business. */
export function way(from: string, to: string): Course {
  const cost = new Map<string, number>([[from, 0]])
  const back = new Map<string, { arm: Arm; from: string }>()
  const open = new Set([from])
  while (open.size > 0) {
    let here = ''
    for (const id of open) if (here === '' || (cost.get(id) as number) < (cost.get(here) as number)) here = id
    open.delete(here)
    if (here === to) break
    for (const { arm, to: next } of neighbours.get(here) ?? []) {
      const kind = spot(next).kind
      const c = (cost.get(here) as number) + arm.length + (next !== to && (kind === 'place' || kind === 'spring' || kind === 'hub') ? TRESPASS : 0)
      if (c >= (cost.get(next) ?? Number.POSITIVE_INFINITY)) continue
      cost.set(next, c)
      back.set(next, { arm, from: here })
      open.add(next)
    }
  }
  const spots = [to]
  const arms: Arm[] = []
  for (let at = to; at !== from; ) {
    const step = back.get(at)
    if (!step) throw new Error(`the river does not join ${from} and ${to}`)
    arms.unshift(step.arm)
    spots.unshift(step.from)
    at = step.from
  }
  return walked(spots, arms)
}

function walked(spots: string[], arms: Arm[]): Course {
  const points: Array<readonly [number, number]> = []
  let length = 0
  arms.forEach((arm, i) => {
    const along = arm.from === spots[i] ? arm.points : [...arm.points].reverse()
    points.push(...(i === 0 ? along : along.slice(1)))
    length += arm.length
  })
  return { spots, arms, points, length }
}

/** The way through several spots in the given order. */
export function course(through: readonly string[]): Course {
  const spots = [through[0] as string]
  const arms: Arm[] = []
  for (let i = 1; i < through.length; i++) {
    const leg = way(through[i - 1] as string, through[i] as string)
    spots.push(...leg.spots.slice(1))
    arms.push(...leg.arms)
  }
  return walked(spots, arms)
}

type Point = readonly [number, number]

/** Half the width of the river's floor, metres. */
export const RIVER = 2.7
/** Radius of the paved round in the middle of the hub, where its eight channels begin. */
export const HUB_ROUND = 36
/** Every place, every spring and the hub is an island: the river parts and runs round it, this far outside its level ground. */
const MOAT = 8

/** Radius of the ring of water round a spot; 0 at a fork, where arms simply meet. */
export function ringOf({ kind, room }: Pick<Spot, 'kind' | 'room'>): number {
  return kind === 'fork' ? 0 : room + MOAT
}

/** A point on the ring round a spot. Angles run from +x towards +z. */
export function onRing(at: Spot, angle: number): Point {
  const r = ringOf(at)
  return [at.x + Math.cos(angle) * r, at.z + Math.sin(angle) * r]
}

/** The same way without corners: a soft curve that begins and ends where the line does, with a point about every twelve metres. */
function soft(points: readonly Point[]): Point[] {
  const last = points.length - 1
  const at = (i: number): Point => {
    if (i >= 0 && i <= last) return points[i] as Point
    const [[ax, az], [bx, bz]] = (i < 0 ? [points[0], points[1]] : [points[last], points[last - 1]]) as [Point, Point]
    return [2 * ax - bx, 2 * az - bz]
  }
  const out: Point[] = []
  for (let i = 0; i < last; i++) {
    for (let k = i === 0 ? 0 : 1; k <= 3; k++) {
      const t = k / 3
      const weights = [(1 - t) ** 3, 3 * t ** 3 - 6 * t * t + 4, -3 * t ** 3 + 3 * t * t + 3 * t + 1, t ** 3]
      const sum = (axis: 0 | 1): number => weights.reduce((all, w, j) => all + w * at(i - 1 + j)[axis], 0) / 6
      out.push([sum(0), sum(1)])
    }
  }
  return out
}

/** An arm of the river without the ends that would run through somebody's place: from ring to ring. */
export function bed(arm: Arm): readonly Point[] {
  const known = beds.get(arm)
  if (known) return known
  const outside = (points: readonly Point[], at: Spot): readonly Point[] => {
    const r = ringOf(at)
    const first = points.findIndex(([x, z]) => Math.hypot(x - at.x, z - at.z) >= r)
    if (first <= 0) return points
    const [ax, az] = points[first - 1] as Point
    const [bx, bz] = points[first] as Point
    let [lo, hi] = [0, 1]
    for (let k = 0; k < 24; k++) {
      const t = (lo + hi) / 2
      if (Math.hypot(ax + (bx - ax) * t - at.x, az + (bz - az) * t - at.z) < r) lo = t
      else hi = t
    }
    return [[ax + (bx - ax) * hi, az + (bz - az) * hi], ...points.slice(first)]
  }
  const out = outside([...outside(soft(arm.points), spot(arm.from))].reverse(), spot(arm.to)).toReversed()
  beds.set(arm, out)
  return out
}
const beds = new Map<Arm, readonly Point[]>()

/** Where an arm meets the ring round one of its two spots, as an angle for `onRing`. */
export function mouth(arm: Arm, at: string): number {
  const { x, z } = spot(at)
  const [px, pz] = (arm.from === at ? bed(arm)[0] : bed(arm).at(-1)) as Point
  return Math.atan2(pz - z, px - x)
}

/** The ring round a spot between two angles, the short way; all the way round without a second one. */
export function round(at: Spot, from: number, to?: number): Point[] {
  const turn = to === undefined ? Math.PI * 2 : ((((to - from) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI
  const n = Math.max(1, Math.ceil((Math.abs(turn) * ringOf(at)) / 6))
  return Array.from({ length: n + 1 }, (_, k) => onRing(at, from + (turn * k) / n))
}

/** Angle, for `onRing`, of the k-th of the eight channels of the hub; 0 points north. */
export function spokeAngle(k: number): number {
  return (k * Math.PI) / 4 - Math.PI / 2
}

/** The eight channels of the hub, from its paved round to the ring, one for every direction of the compass. */
export const SPOKES: ReadonlyArray<readonly Point[]> = Array.from({ length: 8 }, (_, k) => {
  const angle = spokeAngle(k)
  return [[Math.cos(angle) * HUB_ROUND, Math.sin(angle) * HUB_ROUND], onRing(spot('hub'), angle)] as const
})

/** The ground itself: dunes that yield to every place, every spring and the bed of the river. */
export const LAND: LandPlan = {
  seed: data.seed,
  radius: data.radius,
  clearings: SPOTS.filter((s) => s.kind !== 'fork').map((s) => ({ x: s.x, z: s.z, radius: s.room, falloff: s.kind === 'hub' ? 50 : 44 })),
  tracks: [...ARMS.map(bed), ...SPOTS.filter((s) => s.kind !== 'fork').map((s) => round(s, 0)), ...SPOKES].map((points) => ({ points, width: RIVER })),
}
