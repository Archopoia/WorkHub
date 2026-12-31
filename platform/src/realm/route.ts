import type { Waypoint } from '@/engine/player/Guide'
import { ringOf, spot } from '@/world/land'
import { legOf, siteOf, type Road } from './chart'
import { onBridge, crossing, REACH, wayIn, wayOut } from './sites/crossings'

/** Metres between two points of a way along the river. */
const PACE = 12
/** Beside the mouth of a ring the way leaves the bed; from here on the bed itself is no use, metres outside the ring. */
const LEAVE = 36

/** Spots of a road in the order in which one stops there, from the hub to the House. */
export function stopsOf(road: Pick<Road, 'spots' | 'spring'>): string[] {
  return ['hub', ...road.spots, road.spring]
}

/**
 * The way from one stop of a road to the next: over the small bridge out of the island, along the
 * middle of the bed, over the bridge of the next island and up to where the place begins.
 */
export function routeOf(road: Road, index: number): Waypoint[] {
  const stops = stopsOf(road)
  const from = stops[index] as string
  const to = stops[index + 1] as string
  const arms = legOf(road, index)
  const first = arms[0]
  const last = arms.at(-1)
  if (!first || !last) return []
  const outside = (id: string, x: number, z: number): boolean => Math.hypot(x - spot(id).x, z - spot(id).z) > ringOf(spot(id)) + LEAVE
  const start = index === 0 ? 0 : (road.reaches[index - 1] as number)
  let walked = PACE
  let before: readonly [number, number] | null = null
  const bed = road.water.between(start, road.reaches[index] as number).filter((p) => {
    if (!outside(from, p[0], p[1]) || !outside(to, p[0], p[1])) return false
    walked += before ? Math.hypot(p[0] - before[0], p[1] - before[1]) : 0
    before = p
    if (walked < PACE) return false
    walked = 0
    return true
  })
  const { x, z, yaw } = siteOf(road.course, to)
  const near = spot(to).room - 3
  return [...wayOut(from, first), ...bed.map(([bx, bz]) => ({ x: bx, z: bz })), ...wayIn(to, last), { x: x + Math.sin(yaw) * near, z: z + Math.cos(yaw) * near }]
}

/** Which point of a way somebody at a certain place goes to next: they join it where it is nearest, and never turn back for a point they have passed. */
function join(way: readonly Waypoint[], x: number, z: number): number {
  let best = 0
  let least = Number.POSITIVE_INFINITY
  way.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.z - z)
    if (d >= least) return
    least = d
    best = i
  })
  const a = way[best]
  const b = way[best + 1]
  return a && b && Math.hypot(b.x - x, b.z - z) <= Math.hypot(b.x - a.x, b.z - a.z) ? best + 1 : best
}

/** What is left of a way for somebody at a certain place. */
export function onward(way: readonly Waypoint[], x: number, z: number): Waypoint[] {
  return way.slice(join(way, x, z))
}

/** From the edge of a room to the path that runs round it, metres. */
const PATH = 1.6

/**
 * The rest of the way to a stop for somebody who may still be on the ground of the stop before it.
 * Whatever stands on an island stands in its middle, so people walk round it, on the shorter side,
 * to the bridge by which they leave.
 */
export function ahead(road: Road, index: number, way: readonly Waypoint[], x: number, z: number): Waypoint[] {
  const from = stopsOf(road)[index] as string
  const at = spot(from)
  const out = Math.hypot(x - at.x, z - at.z)
  const exit = legOf(road, index)[0]
  if (from === 'hub' || !exit || out > ringOf(at) - 3) return onward(way, x, z)
  const over = crossing(from, exit)
  const start = Math.atan2(z - at.z, x - at.x)
  const turn = Math.atan2(Math.sin(over.angle - start), Math.cos(over.angle - start))
  const r = at.room + PATH
  const steps = Math.ceil((Math.abs(turn) * r) / 9)
  const round = Array.from({ length: steps }, (_, k) => {
    const a = start + (turn * (k + 1)) / steps
    return { x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r }
  })
  // Whoever is well inside goes to the path first.
  if (out < r - 4) round.unshift({ x: at.x + Math.cos(start) * r, z: at.z + Math.sin(start) * r })
  return [...round, ...way]
}

/** The point that lies so many metres ahead of somebody on what is left of their way. */
export function lookAhead(rest: readonly Waypoint[], x: number, z: number, metres: number): Waypoint {
  let left = metres
  let at: Waypoint = { x, z }
  for (const p of rest) {
    const d = Math.hypot(p.x - at.x, p.z - at.z)
    if (d >= left) return { x: at.x + ((p.x - at.x) / d) * left, z: at.z + ((p.z - at.z) / d) * left }
    left -= d
    at = p
  }
  return at
}

/** Metres between the places of a way, all in all. */
export function lengthOf(way: readonly Waypoint[]): number {
  return way.reduce((sum, p, i) => sum + (i === 0 ? 0 : Math.hypot(p.x - (way[i - 1] as Waypoint).x, p.z - (way[i - 1] as Waypoint).z)), 0)
}

/** Where somebody stands who comes back to a road on another day: on the bank behind the last place they have finished, looking along the river. */
export function resumeAt(road: Road): { x: number; z: number; yaw: number } {
  const id = stopsOf(road)[road.done] as string
  const arm = legOf(road, road.done)[0]
  if (!arm) {
    // Everything is behind them: they stand before the House.
    const { x, z, yaw } = siteOf(road.course, road.spring)
    const r = spot(road.spring).room - 6
    return { x: x + Math.sin(yaw) * r, z: z + Math.cos(yaw) * r, yaw: -yaw }
  }
  const over = crossing(id, arm)
  const at = onBridge(id, over, REACH + 5)
  const way = onBridge(id, over, REACH + 15)
  return { ...at, yaw: Math.atan2(way.x - at.x, -(way.z - at.z)) }
}
