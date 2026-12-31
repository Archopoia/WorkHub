import type { Waypoint } from '@/engine/player/Guide'
import { ARMS, armId, bed, mouth, onRing, ringOf, spot, type Arm } from '@/world/land'

/** How far beside the mouth of an arm its bridge stands, metres along the ring; the first that fits is taken. */
const BESIDE = [11, -11, 13.5, -13.5, 16, -16, 20, -20, 25, -25]
/** Room a bridge needs to the middle of any bed that joins the ring, metres. */
const CLEAR = 8.6
/** From the middle of the ring to where a bridge ends, outside and inside, metres. */
export const REACH = 6
/** From the middle of the ring out to the two posts with the cloth, metres. */
export const POSTS = 9.5

/** How far outside the ring people climb out of the bed, metres. */
const OUT = 24

/** A small bridge over the ring round a spot, beside the mouth of one of its arms. Angles as in `onRing`. */
export interface Crossing {
  arm: string
  mouth: number
  angle: number
}

/** Where people cross the ring of a spot when they come or leave along an arm. The same for everybody, whoever has opened the place. */
export function crossing(id: string, arm: Arm): Crossing {
  const at = spot(id)
  const ring = ringOf(at)
  const mouths = ARMS.filter((a) => a.from === id || a.to === id).map((a) => mouth(a, id))
  const own = mouth(arm, id)
  const room = (angle: number): number => Math.min(...mouths.map((m) => Math.abs(Math.atan2(Math.sin(angle - m), Math.cos(angle - m))) * ring))
  const angles = BESIDE.map((metres) => own + metres / ring)
  const free = angles.find((a) => room(a) >= CLEAR) ?? angles.reduce((best, a) => (room(a) > room(best) ? a : best))
  return { arm: armId(arm), mouth: own, angle: free }
}

/** A point on the way over a bridge, `out` metres outside the middle of the ring (negative inside). */
export function onBridge(id: string, { angle }: Pick<Crossing, 'angle'>, out: number): Waypoint {
  const at = spot(id)
  const [x, z] = onRing(at, angle)
  const ring = ringOf(at)
  return { x: x + ((x - at.x) / ring) * out, z: z + ((z - at.z) / ring) * out }
}

/** The way from the bed of an arm into the island: out of the bed before it opens into the ring, past the posts and over the bridge. */
export function wayIn(id: string, arm: Arm): Waypoint[] {
  const over = crossing(id, arm)
  const line = arm.from === id ? bed(arm) : bed(arm).toReversed()
  const at = spot(id)
  // Short arms are left half way, so that the ways at their two ends do not cross.
  const half = Math.floor((line.length - 1) / 2)
  const [x, z] = line.slice(0, half + 1).find(([px, pz]) => Math.hypot(px - at.x, pz - at.z) > ringOf(at) + OUT) ?? (line[half] as readonly [number, number])
  return [{ x, z }, onBridge(id, over, POSTS + 7), onBridge(id, over, POSTS), onBridge(id, over, REACH), onBridge(id, over, -REACH)]
}

/** The way out of an island and down into the bed of an arm. */
export function wayOut(id: string, arm: Arm): Waypoint[] {
  return wayIn(id, arm).toReversed()
}
