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

/** The ground itself: dunes that yield to every place, every spring and the bed of the river. */
export const LAND: LandPlan = {
  seed: data.seed,
  radius: data.radius,
  clearings: SPOTS.filter((s) => s.kind !== 'fork').map((s) => ({ x: s.x, z: s.z, radius: s.room, falloff: s.kind === 'hub' ? 50 : 32 })),
  tracks: ARMS.map((a) => ({ points: a.points, width: 3.2 })),
}
