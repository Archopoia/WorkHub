import type { House, Job } from '@/hiring/model'
import type { Candidacy } from '@/journey/model'
import { redrawAtlas, type Atlas, type Plot } from '@/quests/atlas'
import type { Leg } from '@/quests/model'
import type { StationId } from '@/science/evidence'
import { course, mouth, onRing, spot, type Arm, type Course } from '@/world/land'
import { Watercourse } from './river/watercourse'

/**
 * What one visitor finds on the land: which roads there are, how far the water of each has come,
 * which places stand and which of them are awake.
 *
 * The same applications and the same open jobs always give the same land. Nothing here draws
 * anything, and nothing here knows how a visit went: whoever got to the end of a place woke it.
 */
export interface Chart {
  /** One for every application and every open job, the one being travelled first. */
  roads: readonly Road[]
  /** The road the visitor is on, if there is one. */
  travelled: Road | null
  /** Places that stand, by spot. Everywhere else the ground is bare. */
  places: ReadonlyMap<string, Place>
  /** Houses by the spring at which they have their camp. */
  camps: ReadonlyMap<string, readonly Road[]>
  /** How green open jobs have made each stretch of the river, 0 to 1. */
  young: ReadonlyMap<string, number>
}

/** The road to one job. */
export interface Road {
  house: House
  job: Job
  /** The application that travels it; null as long as this visitor has not started one. */
  candidacy: Candidacy | null
  /** The job can still be applied for. */
  open: boolean
  /** One spot for each stop, in order. */
  spots: readonly string[]
  /** Where the House is. */
  spring: string
  course: Course
  water: Watercourse
  /** Metres at which the water comes to the ring of each stop, and last to that of the House. */
  reaches: readonly number[]
  /** How many stops are behind the visitor. */
  done: number
}

/** Where a place stands and which way it looks: its front faces the mouth of the ring by which its road comes in. */
export interface Standing {
  x: number
  z: number
  yaw: number
}

/** A place on the land. */
export interface Place {
  spot: string
  station: StationId
  site: Standing
  /** What was played there when this visitor woke it; null while it is still dry. */
  awake: Leg | null
}

/** An open job together with its House. */
export interface OpenDoor {
  house: House
  job: Job
}

/** The atlas as one visitor knows it: whatever they have applied for stays where they found it, and the open jobs lie around it, in the order in which the board names them. */
export function atlasFor(candidacies: readonly Candidacy[], doors: readonly OpenDoor[]): Atlas {
  const plots = new Map(candidacies.flatMap(({ job, plot }) => (plot ? [[job.id, plot] as const] : [])))
  const jobs = new Map([...candidacies.filter((c) => c.plot), ...doors].map(({ job }) => [job.id, job]))
  return redrawAtlas(plots, [...jobs.values()].map(({ id, needs, quest }) => ({ id, needs, stops: quest.stops })))
}

/** Young green by the number of open jobs that share a stretch. No open job, no green: the land is a desert until somebody needs somebody. */
const YOUNG = [0, 0.35, 0.5, 0.65, 0.8]

/** The land of a visitor. `candidacies` in the order in which they were started; `atlas` drawn for the same open jobs. */
export function chart(candidacies: readonly Candidacy[], doors: readonly OpenDoor[], atlas: Atlas): Chart {
  const open = new Set(doors.map((d) => d.job.id))
  const applied = candidacies
    .filter((c) => c.state !== 'withdrawn')
    .flatMap((c): Road[] => {
      const plot = c.plot ?? atlas.quests.get(c.job.id)
      return plot ? [roadOver(c.house, c.job, plot, c, open.has(c.job.id))] : []
    })
    .toReversed()
  const travelled = applied.find((r) => r.candidacy?.sentOn === null) ?? null
  const taken = new Set(applied.map((r) => r.job.id))
  const roads = [
    ...(travelled ? [travelled] : []),
    ...applied.filter((r) => r !== travelled),
    ...doors.filter((d) => !taken.has(d.job.id)).flatMap(({ house, job }): Road[] => {
      const plot = atlas.quests.get(job.id)
      return plot ? [roadOver(house, job, plot, null, true)] : []
    }),
  ]
  const places = new Map<string, Place>()
  const camps = new Map<string, Road[]>()
  for (const road of roads) {
    // A road that is neither travelled nor open any more leaves only what it has woken.
    const standing = road.open || road === travelled
    road.spots.forEach((id, i) => {
      const awake = i < road.done ? (road.candidacy?.road.legs[i] ?? null) : null
      const before = places.get(id)
      if (before) before.awake ??= awake
      else if (awake || standing) places.set(id, { spot: id, station: spot(id).station as StationId, site: siteOf(road.course, id), awake })
    })
    if (standing) camps.set(road.spring, [...(camps.get(road.spring) ?? []), road])
  }
  return { roads, travelled, places, camps, young: new Map([...atlas.arms].map(([arm, jobs]) => [arm, YOUNG[Math.min(jobs.length, YOUNG.length - 1)] as number])) }
}

function roadOver(house: House, job: Job, { spring, spots }: Plot, candidacy: Candidacy | null, open: boolean): Road {
  const through = course(['hub', ...spots, spring])
  const water = new Watercourse(through)
  let at = 0
  const reaches = [...spots, spring].map((id) => {
    at = Math.max(at, through.spots.indexOf(id, at))
    return water.reaches[at] as number
  })
  const ahead = candidacy?.visits.indexOf(null) ?? 0
  return { house, job, candidacy, open, spots, spring, course: through, water, reaches, done: ahead < 0 ? spots.length : ahead }
}

/** Where the bed of an arm opens into a ring, the water of the arm stops this far before the middle of the ring, metres. */
const LIP = 5

/** How far the water of a road has come, metres: it waits at the ring of the next place that is still dry. */
export function wet({ done, spots, reaches, water }: Pick<Road, 'done' | 'spots' | 'reaches' | 'water'>): number {
  return done === 0 ? 0 : done === spots.length ? water.length : (reaches[done] as number) - LIP
}

/** How something stands at a spot of a road. */
export function siteOf({ spots, arms }: Pick<Course, 'spots' | 'arms'>, id: string): Standing {
  return facing(arms[spots.indexOf(id) - 1] as Arm, id)
}

/** How something stands at a spot when one comes to it along an arm of the river. */
export function facing(arm: Arm, id: string): Standing {
  const { x, z } = spot(id)
  const [mx, mz] = onRing(spot(id), mouth(arm, id))
  return { x, z, yaw: Math.atan2(mx - x, mz - z) }
}

/** The arms of a road that lead from one of its stops to the next; the last leg leads to the House. */
export function legOf({ course: { spots, arms }, ...road }: Pick<Road, 'course' | 'spots' | 'spring'>, index: number): Arm[] {
  const stops = [...road.spots, road.spring]
  let from = 0
  let to = 0
  for (let i = 0; i <= index; i++) {
    from = to
    to = Math.max(to, spots.indexOf(stops[i] as string, to))
  }
  return arms.slice(from, to)
}
