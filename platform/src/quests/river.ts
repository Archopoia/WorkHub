import type { StationId } from '@/science/evidence'
import { SPOTS, way, type Course } from '@/world/land'

/**
 * What quests ask of the river: where a station stands, where the springs lie, how to get from one
 * to the other. The land never changes, so every way is worked out once.
 */

const standing = new Map<StationId, string[]>()
for (const s of SPOTS) if (s.station) standing.set(s.station, [...(standing.get(s.station) ?? []), s.id])

/** The spots where a station stands. Some stand twice, so that quests in different directions find one close by. The first steps at the hub stand nowhere. */
export function spotsOf(station: StationId): readonly string[] {
  return standing.get(station) ?? []
}

/** Every spring with its direction, in degrees clockwise from north like everything on the compass. */
export const SPRINGS: ReadonlyArray<{ id: string; angle: number }> = SPOTS.filter((s) => s.kind === 'spring').map((s) => ({ id: s.id, angle: (Math.atan2(s.x, -s.z) * 180) / Math.PI }))

/** Degrees between two directions, 0 to 180. */
export function apart(a: number, b: number): number {
  return Math.abs(((((a - b) % 360) + 540) % 360) - 180)
}

const known = new Map<string, Course>()

/** The way between two spots. Drawing the atlas asks for the same few hundred ways thousands of times. */
export function wayBetween(from: string, to: string): Course {
  const key = `${from}>${to}`
  const found = known.get(key) ?? way(from, to)
  known.set(key, found)
  return found
}
