import { netOf, netWithout, START, stretchesBetween, type Net, type Valley } from './valley'

/** One day of water: who waits where, whom one can still reach, and the best round there is. */

export type People = 1 | 2 | 4 | 6
export interface Circle {
  at: number
  people: People
  /** Stretches after which the musicians have taken them along; `STAY` for everybody they do not pass. */
  until: number
  /** Without reeds they cannot drink before somebody brings them a bundle. */
  reeds: boolean
}
export const STAY = 99

export type Kind = 'none' | 'house' | 'door' | 'cloud'
export interface Day {
  jars: number
  circles: readonly Circle[]
  /** The way of the musicians, cairn by cairn; empty in the second set of rules. */
  way: readonly number[]
  change: Kind
  /** The change comes with this jar, the first or the second; 0 on a quiet day. */
  after: number
  /** What trails behind Noon. */
  behind: 'strap' | 'goat' | null
}

export type Change = { kind: 'house'; stretch: number } | { kind: 'door'; at: number; people: 2 | 4 | 6 } | { kind: 'cloud'; circle: number }

/** Where somebody is in a day. `drunk` has a bit for every circle. */
export interface Point {
  at: number
  walked: number
  given: number
  bundles: number
  drunk: number
}
export const DAWN: Point = { at: START, walked: 0, given: 0, bundles: 0, drunk: 0 }
/** Loops on Noon's rack for reeds. */
export const LOOPS = 2

/** A valley on one day, as it stands: with whoever has come out of a door, and without the channel in which a house sits. */
export interface Scene {
  jars: number
  circles: readonly Circle[]
  cutter: number | null
  net: Net
}

const mornings = new WeakMap<Day, Scene>()
const changed = new WeakMap<Change, Scene>()

/** Kept, because every question about a day asks for it again. */
export function sceneOf(valley: Valley, day: Day, change: Change | null = null): Scene {
  const known = change ? changed.get(change) : mornings.get(day)
  if (known) return known
  const scene = { jars: day.jars, circles: circlesOf(day, change), cutter: valley.cutter, net: change?.kind === 'house' ? netWithout(valley, change.stretch) : netOf(valley) }
  if (change) changed.set(change, scene)
  else mornings.set(day, scene)
  return scene
}

export const circlesOf = ({ circles }: Day, change: Change | null): readonly Circle[] =>
  change?.kind === 'door' ? [...circles, { at: change.at, people: change.people, until: STAY, reeds: true }] : circles

/** Loud and quiet are equally thirsty: those in the way of the musicians stamp from dawn on, those without reeds chase their goat. */
export const calls = ({ until, reeds }: Circle): boolean => until < STAY || !reeds
export const crowd = ({ circles }: Pick<Day, 'circles'>): number => circles.reduce((sum, c) => sum + c.people, 0)
export const has = (drunk: number, circle: number): boolean => (drunk & (1 << circle)) !== 0

/** The way to a next circle: how far one has walked when one gets there, and how many bundles are left when they have drunk. */
export interface Leg {
  circle: number
  walked: number
  bundles: number
}

/** Every circle that can come next, by the shortest way and, where that brings bundles, also past the reed cutter. */
export function legs({ jars, circles, cutter, net }: Scene, { at, walked, given, bundles, drunk }: Point): Leg[] {
  const out: Leg[] = []
  const toCutter = cutter === null ? 0 : walked + stretchesBetween(net, at, cutter)
  circles.forEach(({ at: goal, until, reeds }, circle) => {
    if (has(drunk, circle)) return
    const latest = Math.min(until, jars - given - 1)
    const straight = walked + stretchesBetween(net, at, goal)
    if (straight <= latest && (reeds || bundles > 0)) out.push({ circle, walked: straight, bundles: reeds ? bundles : bundles - 1 })
    if (cutter === null || bundles === LOOPS) return
    const past = toCutter + stretchesBetween(net, cutter, goal)
    if (past <= latest) out.push({ circle, walked: past, bundles: reeds ? LOOPS : LOOPS - 1 })
  })
  return out
}

/** After they have drunk. */
export function serve({ circles }: Scene, { given, drunk }: Point, { circle, walked, bundles }: Leg): Point {
  return { at: circles[circle]?.at ?? START, walked, given: given + 1, bundles, drunk: drunk | (1 << circle) }
}

export interface Best {
  /** Most people who can still drink from here on. */
  people: number
  /** The same if this circle comes next, -1 where it cannot. */
  next: number[]
  /** The first of the best rounds, stop by stop. */
  round: Leg[]
}

/** Distances laid out by circles, so that trying every order does not have to look them up in the valley. */
interface Table {
  /** From circle to circle, and the same past the reed cutter. */
  far: Uint8Array
  past: Uint8Array
}
const tables = new WeakMap<Scene, Table>()

function tableOf(scene: Scene): Table {
  const known = tables.get(scene)
  if (known) return known
  const { circles, cutter, net } = scene
  const n = circles.length
  const [far, past] = [new Uint8Array(n * n), new Uint8Array(n * n)]
  circles.forEach((a, i) => {
    circles.forEach((b, j) => {
      far[i * n + j] = stretchesBetween(net, a.at, b.at)
      if (cutter !== null) past[i * n + j] = stretchesBetween(net, a.at, cutter) + stretchesBetween(net, cutter, b.at)
    })
  })
  const table = { far, past }
  tables.set(scene, table)
  return table
}

/**
 * Tries every order of circles that jars, musicians and reeds allow, always by the shortest way: 50 to 500 a day.
 * `sets` collects, as bits, whoever can have drunk together by evening.
 */
export function search(scene: Scene, from: Point, sets?: Set<number>): Best {
  const { jars, circles, cutter } = scene
  const { far, past } = tableOf(scene)
  const n = circles.length
  const next = circles.map(() => -1)
  // The stops so far, three numbers each: a list of legs would be thrown away a thousand times.
  const stops: number[] = []
  let best = 0
  let round: number[] = []

  const stop = (circle: number, walked: number, given: number, bundles: number, drunk: number, people: number): void => {
    const all = people + (circles[circle] as Circle).people
    const set = drunk | (1 << circle)
    stops.push(circle, walked, bundles)
    const first = stops[0] as number
    if (all > (next[first] as number)) next[first] = all
    if (all > best) {
      best = all
      round = stops.slice()
    }
    sets?.add(set)
    onFrom(circle, walked, given + 1, bundles, set, all)
    stops.length -= 3
  }
  const onFrom = (at: number, walked: number, given: number, bundles: number, drunk: number, people: number): void => {
    const room = jars - given - 1
    for (let i = 0; i < n; i++) {
      if (drunk & (1 << i)) continue
      const { until, reeds } = circles[i] as Circle
      const latest = until < room ? until : room
      const straight = walked + (far[at * n + i] as number)
      if (straight <= latest && (reeds || bundles > 0)) stop(i, straight, given, reeds ? bundles : bundles - 1, drunk, people)
      if (cutter === null || bundles === LOOPS) continue
      const way = walked + (past[at * n + i] as number)
      if (way <= latest) stop(i, way, given, reeds ? LOOPS : LOOPS - 1, drunk, people)
    }
  }
  for (const { circle, walked, bundles } of legs(scene, from)) stop(circle, walked, from.given, bundles, from.drunk, 0)
  return { people: best, next, round: legsOf(round) }
}

const legsOf = (round: readonly number[]): Leg[] =>
  round.flatMap((circle, i) => (i % 3 === 0 ? [{ circle, walked: round[i + 1] ?? 0, bundles: round[i + 2] ?? 0 }] : []))

/** Circles that can come next without giving away anybody. */
export const rightNext = ({ people, next }: Pick<Best, 'people' | 'next'>): number[] => next.flatMap((v, i) => (people > 0 && v === people ? [i] : []))

/** Whether there is anything to choose: some next stop keeps the best round open, and some does not. */
export function isChoice(best: Pick<Best, 'people' | 'next'>): boolean {
  const right = rightNext(best).length
  return right > 0 && best.next.filter((v) => v >= 0).length > right
}

/** What the best round of a day loses without each circle and what it loses with it; null for one that cannot be served at all. */
export function worthOf(scene: Scene): ({ without: number; with: number } | null)[] {
  const sets = new Set<number>()
  const { people } = search(scene, DAWN, sets)
  const reached = [...sets].map((set) => ({ set, people: peopleIn(scene, set) }))
  return scene.circles.map((_, circle) => {
    const most = (served: boolean): number => reached.reduce((top, r) => (has(r.set, circle) === served ? Math.max(top, r.people) : top), served ? -1 : 0)
    return most(true) < 0 ? null : { without: people - most(false), with: people - most(true) }
  })
}
export const peopleIn = ({ circles }: Pick<Scene, 'circles'>, drunk: number): number => circles.reduce((sum, c, i) => sum + (has(drunk, i) ? c.people : 0), 0)

/** People by which it has to matter whether a circle that calls is served. */
const CLEAR = 2

/** Circles that call and for which it matters: worth the way, or better left. */
export const callers = (scene: Scene): { circle: number; worth: boolean }[] =>
  worthOf(scene).flatMap((lost, i) => {
    const circle = scene.circles[i]
    return lost && circle && calls(circle) && Math.max(lost.without, lost.with) >= CLEAR ? [{ circle: i, worth: lost.without > 0 }] : []
  })

/** What a jar brings home on an ordinary day, for somebody who has not planned any further. */
export const PER_JAR = 1.1

/** What every next stop is worth to somebody who looks so many stops ahead and counts on the usual for every jar left after that. */
export function outlook(scene: Scene, from: Point, stops: number): { leg: Leg; worth: number }[] {
  const people = (leg: Leg): number => scene.circles[leg.circle]?.people ?? 0
  const value = (p: Point, more: number): number => {
    const usual = (scene.jars - p.walked - p.given) * PER_JAR
    return more === 0 ? usual : legs(scene, p).reduce((best, leg) => Math.max(best, people(leg) + value(serve(scene, p, leg), more - 1)), usual)
  }
  return legs(scene, from).map((leg) => ({ leg, worth: people(leg) + value(serve(scene, from, leg), stops - 1) }))
}

/** Which stops look best: more than one when they look the same. */
export function bestLooking(options: readonly { leg: Leg; worth: number }[]): Leg[] {
  const top = Math.max(...options.map((o) => o.worth))
  return options.filter((o) => o.worth > top - 1e-9).map((o) => o.leg)
}

/** How many stops ahead one has to look to find a right one, whatever one does when two look the same: 1, 2, or 3 for anything beyond. */
export function depthOf(scene: Scene, from: Point, best: Best): 1 | 2 | 3 {
  const finds = (stops: number): boolean => bestLooking(outlook(scene, from, stops)).every((leg) => best.next[leg.circle] === best.people)
  return finds(1) ? 1 : finds(2) ? 2 : 3
}
