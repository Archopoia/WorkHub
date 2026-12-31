import type { Atlas } from '@/quests/atlas'
import { armId, type Course } from '@/world/land'
import { smoothstep } from '@/world/noise'
import type { Strand } from './scene'

/** How many jobs use each point of the river, as a row of numbers: one for every point of every stretch. `without` leaves one job out. */
export function levelsOf(strands: readonly Strand[], arms: Atlas['arms'], size: number, without?: string): Float32Array {
  const levels = new Float32Array(size)
  for (const { id, first, bed } of strands) levels.fill(arms.get(id)?.filter((job) => job !== without).length ?? 0, first, first + bed.length)
  return levels
}

/** One course on the map, from the spring down to the hub. */
export interface Run {
  /** Its points on the ground, in the order in which the water comes past, where they lie on the map, and how many metres from the spring each of them is. */
  trail: number[]
  places: Array<readonly [number, number]>
  metres: number[]
  /** The same for each point of the river. Infinity where this water never comes. */
  reach: Float32Array
  length: number
}

/** Follows a course from its spring to the hub. Quests are written down the other way round, as people walk them. */
export function runOf(strands: readonly Strand[], course: Course, size: number): Run {
  const byId = new Map(strands.map((s) => [s.id, s]))
  const run: Run = { trail: [], places: [], metres: [], reach: new Float32Array(size).fill(Number.POSITIVE_INFINITY), length: 0 }
  for (let i = course.arms.length - 1; i >= 0; i--) {
    const arm = course.arms[i]
    const strand = arm && byId.get(armId(arm))
    if (!arm || !strand) continue
    const last = strand.bed.length - 1
    // Water comes in at the end that lies further along the course.
    const back = arm.to === course.spots[i + 1]
    let before = arm.points[back ? last : 0] ?? [0, 0]
    for (let k = 0; k <= last; k++) {
      const at = back ? last - k : k
      const here = arm.points[at] ?? before
      run.length += Math.hypot(here[0] - before[0], here[1] - before[1])
      before = here
      // A course may run along the same stretch twice; the water is there the first time.
      run.reach[strand.first + at] = Math.min(run.reach[strand.first + at] ?? 0, run.length)
      if (k === 0 && run.trail.length > 0) continue
      run.trail.push(strand.bed[at] ?? 0)
      run.places.push(here)
      run.metres.push(run.length)
    }
  }
  return run
}

/** Metres over which fresh water turns dry ground into green banks. */
const SOFT = 90

/** The river while new water runs down a course and has come `head` metres far: before it everything is as it was, behind it as it will be. */
export function running(before: Float32Array, after: Float32Array, { reach }: Run, head: number): Float32Array {
  return after.map((level, i) => {
    const old = before[i] ?? 0
    return old + (level - old) * smoothstep(0, SOFT, head - (reach[i] ?? 0))
  })
}

/** How long it takes to publish a job, in seconds, as far as the land is concerned. */
export const WAKE = 6

/**
 * What can be seen `t` seconds after a job was published: first the land turns, then the spring opens
 * and the House rises, water runs down its course, and at last the hub answers. `house` and `rings` go
 * from 0 to 1, `head` is how far the water has come, in metres of a course of that length.
 */
export function waking(t: number, length: number): { house: number; head: number; rings: number } {
  return { house: smoothstep(1.1, 2.1, t), head: smoothstep(1.7, 4.8, t) * (length + SOFT), rings: Math.min(1, Math.max(0, (t - 4.6) / (WAKE - 4.6))) }
}
