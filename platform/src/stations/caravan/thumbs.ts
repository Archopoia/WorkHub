import { bestLooking, calls, legs, outlook, type Leg, type Point, type Scene } from './rounds'

/**
 * Ways to go through a valley without planning. The valleys are found so that none of them pays, and a change
 * is the more likely the fewer of them it helps. What looks the same is settled as people would settle it.
 */
export type Chooser = (scene: Scene, from: Point) => Leg | null

/** The first of the lowest, by one measure after the other. */
function lowest(list: readonly Leg[], ...measures: ((leg: Leg) => number)[]): Leg | null {
  return list.reduce<Leg | null>((best, leg) => {
    if (!best) return leg
    for (const m of measures) if (m(leg) !== m(best)) return m(leg) < m(best) ? leg : best
    return best
  }, null)
}

const peopleAt = ({ circles }: Scene, leg: Leg): number => circles[leg.circle]?.people ?? 0

export const nearest: Chooser = (scene, from) =>
  lowest(legs(scene, from), (leg) => leg.walked, (leg) => -peopleAt(scene, leg))

export const biggest: Chooser = (scene, from) =>
  lowest(legs(scene, from), (leg) => -peopleAt(scene, leg), (leg) => leg.walked)

/** Whoever calls first, and of these whoever will be gone first. */
export const loudest: Chooser = (scene, from) => {
  const until = (leg: Leg): number => scene.circles[leg.circle]?.until ?? 0
  const loud = (leg: Leg): number => (scene.circles.some((c, i) => i === leg.circle && calls(c)) ? 0 : 1)
  return lowest(legs(scene, from), loud, until, (leg) => leg.walked, (leg) => -peopleAt(scene, leg))
}

export const perJar: Chooser = (scene, from) =>
  lowest(legs(scene, from), (leg) => -peopleAt(scene, leg) / (leg.walked - from.walked + 1), (leg) => leg.walked)

export const THUMBS = { nearest, biggest, loudest, perJar } as const

/** Looks so many stops ahead; of two that look the same the nearer one. */
export const looking =
  (stops: number): Chooser =>
  (scene, from) =>
    lowest(bestLooking(outlook(scene, from, stops)), (leg) => leg.walked, (leg) => -peopleAt(scene, leg))
