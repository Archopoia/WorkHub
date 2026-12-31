import type { Atlas } from '@/quests/atlas'
import { spot } from '@/world/land'

/** Where a House stands, and how large it is drawn: 1.12 with a spring to itself, less with neighbours. */
export interface Plot {
  x: number
  z: number
  size: number
}

/**
 * The plots around a spring in the order in which they are given out, in metres along the rim and
 * outwards from the hub. They never move, so a House stays where it is when another one opens next door.
 */
const PLOTS: ReadonlyArray<readonly [along: number, out: number]> = [[0, 0], [-40, 20], [40, 26], [-37, -31], [38, -27], [2, 48], [-39, 68], [41, 74], [0, 96]]

const SIZES = [1.12, 0.95, 0.88, 0.82, 0.76, 0.72, 0.68, 0.64, 0.61]

/** Gives every House of the atlas its ground. Houses that share a spring make a village. */
export function settle(quests: Atlas['quests']): Map<string, Plot> {
  const villages = new Map<string, string[]>()
  for (const [job, { spring }] of quests) villages.set(spring, [...(villages.get(spring) ?? []), job])
  const plots = new Map<string, Plot>()
  for (const [spring, jobs] of villages) {
    const { x, z } = spot(spring)
    const far = Math.hypot(x, z)
    const [ox, oz] = [x / far, z / far]
    const size = SIZES[Math.min(jobs.length, SIZES.length) - 1] ?? 0.6
    for (const [i, job] of jobs.entries()) {
      // Once all plots are taken, the village goes on outwards in the same pattern.
      const [along, out] = PLOTS[i % PLOTS.length] ?? [0, 0]
      const row = out + Math.floor(i / PLOTS.length) * 130
      plots.set(job, { x: x + ox * row - oz * along, z: z + oz * row + ox * along, size })
    }
  }
  return plots
}
