import { armId, course, ringOf, spot, type Course } from '@/world/land'
import { bearing, type Wish } from './assemble'
import { least } from './choose'
import type { Stop } from './model'
import { apart, SPRINGS, spotsOf, wayBetween } from './river'

/**
 * Every open quest on one river.
 *
 * Jobs are placed one after another, in the order in which they were published, and each takes what
 * is best at that moment. So a later job never moves an earlier one: people find a House where they
 * left it. Neighbours share the river wherever they can, and a stretch is as green as the number of
 * open jobs that run along it.
 */
export interface PlacedJob {
  id: string
  needs: readonly Wish[]
  stops: readonly Stop[]
}

/** Where a quest runs: ids of `src/world/land.ts`. `spots` holds one spot per stop, in order. */
export interface PlacedQuest {
  spring: string
  spots: string[]
  course: Course
}

/**
 * All quests, and for every stretch and every spot in use the jobs that use it. A spot is used by those
 * who stop there, not by those who pass. A job that wants to stop where nothing stands has no quest here:
 * jobs also come by link, and one that cannot be placed must not take the map away from all the others.
 */
export interface Atlas {
  quests: Map<string, PlacedQuest>
  arms: Map<string, string[]>
  spots: Map<string, string[]>
}

/** The ground a quest has been given: all that has to be kept so that it can be found there again. */
export type Plot = Pick<PlacedQuest, 'spring' | 'spots'>

/** Half of one of the eight directions of the compass: a spring this close still lies where the job points. */
const NEAR = 22.5
/** Whoever has finished a place rides at least this far to the next one, metres from bank to bank: long enough to breathe, and for the land to change. */
const RIDE = 240

/** The atlas of a board nobody has seen yet, its jobs in order of publication. */
export function drawAtlas(jobs: readonly PlacedJob[]): Atlas {
  return redrawAtlas(new Map(), jobs)
}

/**
 * The atlas after the board has changed. Whoever had a plot keeps it, whoever closed gives it back,
 * and new jobs are placed after all the others.
 *
 * Drawing from the open jobs alone cannot promise that: once an early job is gone, those that made
 * way for it would no longer have to. So whoever shows a board keeps the plots, and hands them in
 * here; the `quests` of an earlier atlas will do.
 */
export function redrawAtlas(before: ReadonlyMap<string, Plot>, jobs: readonly PlacedJob[]): Atlas {
  const atlas: Atlas = { quests: new Map(), arms: new Map(), spots: new Map() }
  const waiting: PlacedJob[] = []
  for (const job of jobs) {
    const plot = before.get(job.id)
    if (plot && fits(plot, job)) put(atlas, job.id, plot)
    else waiting.push(job)
  }
  for (const job of waiting) {
    const plot = findPlot(atlas, job)
    if (plot) put(atlas, job.id, plot)
  }
  return atlas
}

/** A job that now goes through other places needs another plot. */
function fits({ spring, spots }: Plot, { stops }: PlacedJob): boolean {
  return SPRINGS.some((s) => s.id === spring) && spots.length === stops.length && stops.every((s, i) => spotsOf(s.station).some((id) => id === spots[i]))
}

/** The spring and the spots that leave a real ride after every place, then those that need the least new river, then the shortest way. Nothing when one of the stops stands nowhere. */
function findPlot(atlas: Atlas, { needs, stops }: PlacedJob): Plot | undefined {
  const lists = stops.reduce<string[][]>((all, s) => all.flatMap((list) => spotsOf(s.station).map((id) => [...list, id])), [[]])
  const plots = springsFor(atlas, bearing(needs)).flatMap((spring) => lists.map((spots) => ({ spring, spots })))
  const [best] = least(plots, ({ spring, spots }) => {
    const legs = [...spots, spring].map((to, i, all) => wayBetween(all[i - 1] ?? 'hub', to).arms)
    const arms = legs.flat()
    const rides = legs.slice(1).map((leg, i) => total(leg.map((a) => a.length)) - ringOf(spot(spots[i] as string)) - ringOf(spot(spots[i + 1] ?? spring)))
    const fresh = new Map(arms.filter((a) => !atlas.arms.has(armId(a))).map((a) => [armId(a), a.length]))
    return [Math.ceil(total(rides.map((r) => Math.max(0, RIDE - r))) / 60), total(fresh.values()), total(arms.map((a) => a.length))]
  })
  return best
}

/** Free springs in the direction of the job, or the closest free one. Once every spring has its House, those in its direction with the fewest. */
function springsFor(atlas: Atlas, angle: number): string[] {
  const houses = (id: string): number => atlas.spots.get(id)?.length ?? 0
  const free = SPRINGS.filter((s) => houses(s.id) === 0)
  const pool = free.length > 0 ? free : SPRINGS
  const near = pool.filter((s) => apart(s.angle, angle) <= NEAR)
  return (near.length > 0 ? least(near, (s) => [houses(s.id)]) : least(pool, (s) => [apart(s.angle, angle)])).map((s) => s.id)
}

function put(atlas: Atlas, job: string, { spring, spots }: Plot): void {
  const through = course(['hub', ...spots, spring])
  atlas.quests.set(job, { spring, spots, course: through })
  // A way may run along the same stretch twice; the job is still one job.
  for (const id of new Set(through.arms.map(armId))) atlas.arms.set(id, [...(atlas.arms.get(id) ?? []), job])
  for (const id of new Set([...spots, spring])) atlas.spots.set(id, [...(atlas.spots.get(id) ?? []), job])
}

function total(lengths: Iterable<number>): number {
  let sum = 0
  for (const length of lengths) sum += length
  return sum
}
