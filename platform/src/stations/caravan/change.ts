import { depthOf, legs, rightNext, sceneOf, search, serve, type Best, type Change, type Day, type Leg, type Point, type Scene } from './rounds'
import { biggest, nearest, perJar } from './thumbs'
import { stretchBetween, wayTo, type Valley } from './valley'

/** What happens while a circle drinks: a house sits down in a channel, a door opens, or it rains on one circle. */

/** What a possible change would do to somebody who stands at a point of the day. */
export interface Weighed {
  change: Change
  scene: Scene
  /** The same point after the change: under the cloud a circle has drunk without a jar. */
  from: Point
  best: Best
  /** Share of what can still be reached that is given away by walking on as before. */
  lost: number
  /** One of the next stops that were right before is right still. */
  still: boolean
  /** Rules of thumb that are right now by luck. */
  luck: number
}

/** A change that leaves less than this to win does not come. */
const LEAST = 3
/** What makes a change likely: it costs about half, everything has to be thought through again, and luck does not help. */
const [HALF, ENOUGH, SOME] = [0.5, 5, 0.3]
const [LUCKY, HIDDEN] = [0.15, 0.3]

/** A pure function of valley, day and point, so that it meets everybody's round and not one that was drawn beforehand. Null when nothing is worth it here. */
export function changeAt(valley: Valley, day: Day, from: Point): Change | null {
  return weighed(valley, day, from)?.change ?? null
}

/** The same with everything the dealer wants to know about it. */
export function weighed(valley: Valley, day: Day, from: Point): Weighed | null {
  const scene = sceneOf(valley, day)
  const before = search(scene, from)
  let least: { w: Weighed; cost: number } | null = null
  for (const change of candidates(valley, day, from, before)) {
    const w = weigh(valley, day, from, before, change)
    if (w.best.people < LEAST || w.lost <= 0) continue
    // Looking ahead takes longest, so it is only asked of a change that can still win.
    const plain = plainCost(w)
    if (least && plain >= least.cost) continue
    const cost = plain + (depthOf(w.scene, w.from, w.best) <= 2 ? 0 : HIDDEN)
    if (!least || cost < least.cost) least = { w, cost }
  }
  return least?.w ?? null
}

const plainCost = ({ best, lost, still, luck }: Weighed): number =>
  Math.abs(lost - HALF) + (still ? 1 : 0) + (best.people < ENOUGH ? 2 : 0) + (lost < SOME ? 1 : 0) + LUCKY * luck

function weigh(valley: Valley, day: Day, before: Point, old: Best, change: Change): Weighed {
  const scene = sceneOf(valley, day, change)
  const from = change.kind === 'cloud' ? { ...before, drunk: before.drunk | (1 << change.circle) } : before
  const best = search(scene, from)
  const kept = change.kind === 'door' ? old.people : walkOn(scene, from, old.round, change)
  const right = (leg: Leg | null): number => (leg && best.next[leg.circle] === best.people ? 1 : 0)
  return {
    change,
    scene,
    from,
    best,
    lost: best.people > 0 ? 1 - Math.min(1, kept / best.people) : 0,
    still: rightNext(old).some((i) => best.next[i] === best.people),
    luck: [nearest, biggest, perJar].reduce((sum, rule) => sum + right(rule(scene, from)), 0),
  }
}

/** People reached by whoever goes on with their round, stop by stop until one can no longer be made. Under the cloud they arrive for nothing. */
function walkOn(scene: Scene, from: Point, round: readonly Leg[], change: Change): number {
  const wet = change.kind === 'cloud' ? change.circle : null
  let p = from
  let people = 0
  for (const { circle } of round) {
    const thirsty = circle === wet ? { ...p, drunk: p.drunk & ~(1 << circle) } : p
    const leg = quickest(scene, thirsty, circle)
    if (!leg) break
    const there = serve(scene, p, leg)
    p = circle === wet ? { ...there, given: p.given } : there
    if (circle !== wet) people += scene.circles[circle]?.people ?? 0
  }
  return people
}

function quickest(scene: Scene, from: Point, circle: number): Leg | null {
  const ways = legs(scene, from).filter((leg) => leg.circle === circle)
  return ways.reduce<Leg | null>((best, leg) => (!best || leg.walked < best.walked || (leg.walked === best.walked && leg.bundles > best.bundles) ? leg : best), null)
}

const COMERS = [2, 4, 6] as const

function candidates(valley: Valley, day: Day, from: Point, { round }: Best): Change[] {
  if (day.change === 'house') return channelsOf(valley, sceneOf(valley, day), from, round).map((stretch): Change => ({ kind: 'house', stretch }))
  if (day.change === 'cloud') return round.map(({ circle }): Change => ({ kind: 'cloud', circle }))
  if (day.change === 'none') return []
  const shut = valley.houses.filter((h) => h !== from.at && !day.way.includes(h) && !day.circles.some((c) => c.at === h))
  return shut.flatMap((at) => COMERS.map((people): Change => ({ kind: 'door', at, people })))
}

/** Every channel of a round, in the order in which it is walked, through the reed bed where bundles are fetched. */
function channelsOf(valley: Valley, scene: Scene, from: Point, round: readonly Leg[]): number[] {
  const seen = new Set<number>()
  let p = from
  for (const leg of round) {
    const goal = scene.circles[leg.circle]?.at ?? p.at
    const straight = wayTo(scene.net, p.at, goal)
    const way = scene.cutter === null || p.walked + straight.length === leg.walked ? straight : [...wayTo(scene.net, p.at, scene.cutter), ...wayTo(scene.net, scene.cutter, goal)]
    way.forEach((cairn, i) => seen.add(stretchBetween(valley, way[i - 1] ?? p.at, cairn)))
    p = serve(scene, p, leg)
  }
  return [...seen]
}
