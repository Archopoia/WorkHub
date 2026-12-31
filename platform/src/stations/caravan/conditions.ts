import { createRng } from '@/core/rng'
import type { Band } from '../contract'
import { weighed } from './change'
import { SIXES } from './days'
import { callers, calls, crowd, DAWN, has, isChoice, legs, peopleIn, rightNext, sceneOf, search, serve, STAY, type Best, type Day, type Leg, type Point, type Scene } from './rounds'
import { looking, nearest, THUMBS, type Chooser } from './thumbs'
import { START, stretchesBetween, type Valley } from './valley'

/**
 * What a morning has to be like, so that whoever plans can be told from whoever does not. Asked by
 * `tools/find-valleys.ts` before a valley is taken, and by the tests of every valley on the list. Nothing here is
 * needed to play.
 */

/** What a rule of thumb may reach at most, as shares of the best round and of the choices; and how far whoever looks ahead has to look. */
const ALLOWED: Record<Band, { people: number; hits: number; ahead: number }> = {
  1: { people: 0.9, hits: 0.6, ahead: 2 },
  2: { people: 0.88, hits: 0.5, ahead: 2 },
  3: { people: 0.88, hits: 0.5, ahead: 3 },
}
/** Share of the choices that looking ahead gets right. */
const FINDS = 0.85
/** Share of all people the best round reaches: somebody is always left, and nobody comes home with a full rack. */
const REACHED = [0.45, 0.8] as const
/** Share of what is left that a change costs whoever overlooks it, and how many people it leaves to be won. */
const COSTS = [0.3, 0.7] as const
const TO_WIN = 5
/** Where somebody comes by who goes through a morning in one certain way: every point at which they choose, and the last one. */
export function roam(scene: Scene, from: Point, choose: Chooser): { stops: { at: Point; leg: Leg }[]; end: Point } {
  const stops: { at: Point; leg: Leg }[] = []
  let at = from
  for (let leg = choose(scene, at); leg; leg = choose(scene, at)) {
    stops.push({ at, leg })
    at = serve(scene, at, leg)
  }
  return { stops, end: at }
}

/** How often there was something to choose, and how often a right stop came next. */
export function choices(scene: Scene, stops: readonly { at: Point; leg: Leg }[]): { hits: number; of: number } {
  const so = { hits: 0, of: 0 }
  for (const { at, leg } of stops) {
    const best = search(scene, at)
    if (!isChoice(best)) continue
    so.of++
    if (best.next[leg.circle] === best.people) so.hits++
  }
  return so
}

/** Rules of thumb bring too little home and are right too seldom, and looking ahead is right often enough. */
function isFair(scene: Scene, from: Point, best: Best, band: Band, stops: number, fits: (drunk: number) => boolean = () => false): boolean {
  const { people, hits, ahead } = ALLOWED[band]
  const gone = Object.values(THUMBS).map((rule) => roam(scene, from, rule))
  if (gone.some(({ end }) => peopleIn(scene, end.drunk & ~from.drunk) > people * best.people || fits(end.drunk))) return false
  const pays = gone.some((g) => {
    const so = choices(scene, g.stops)
    return so.hits > hits * so.of
  })
  if (pays) return false
  const far = roam(scene, from, looking(ahead)).stops
  const so = choices(scene, far)
  return far.length >= stops && so.of >= 2 && so.hits >= FINDS * so.of
}

/** Whether a morning can be taken: with which jar its change has to come, 0 for a quiet one, null when it cannot. */
export function accepts(valley: Valley, day: Day, band: Band): 0 | 1 | 2 | null {
  const scene = sceneOf(valley, day)
  const best = search(scene, DAWN)
  const reached = best.people / crowd(day)
  if (reached < REACHED[0] || reached > REACHED[1] || rightNext(best).length > 2) return null
  if (day.change === 'none') return isQuietFair(scene, best, band) ? 0 : null
  const right = (choose: Chooser): boolean => best.next[choose(scene, DAWN)?.circle ?? -1] === best.people
  if (Object.values(THUMBS).filter(right).length > 2 || !right(looking(ALLOWED[band].ahead))) return null
  return ([1, 2] as const).find((after) => isChangeFair(valley, day, along(scene, best, after), band)) ?? null
}

function isQuietFair(scene: Scene, best: Best, band: Band): boolean {
  const list = callers(scene)
  const worth = list.filter((c) => c.worth).length
  const not = list.length - worth
  if (worth < 1 || not < 1 || Math.abs(worth - not) > 1) return false
  return isFair(scene, DAWN, best, band, 3, (drunk) => list.every((c) => c.worth === has(drunk, c.circle)))
}

function isChangeFair(valley: Valley, day: Day, from: Point, band: Band): boolean {
  const w = weighed(valley, day, from)
  if (!w || w.still || w.luck > 1 || w.lost < COSTS[0] || w.lost > COSTS[1] || w.best.people < TO_WIN) return false
  return isFair(w.scene, w.from, w.best, band, 2)
}

/** So many jars along the best round. */
export const along = (scene: Scene, { round }: Best, jars: number): Point => round.slice(0, jars).reduce((p, leg) => serve(scene, p, leg), DAWN)

/** For every circle that can come next the shortest way there, one by lot: how somebody goes who chooses nothing. */
export function blind(seed: number): Chooser {
  const rng = createRng(seed)
  return (scene, from) => {
    const all = legs(scene, from)
    const short = all.filter((leg) => !all.some((other) => other.circle === leg.circle && other.walked < leg.walked))
    return short.length > 0 ? rng.pick(short) : null
  }
}

export const bothSixes = (drunk: number): boolean => SIXES.every((i) => has(drunk, i))
/** The six that will be gone or cannot drink yet, and the other one. */
export function sixesOf({ circles }: Day): { calling: number; other: number } {
  const [a, b] = SIXES
  const loud = circles[a]
  return loud && calls(loud) ? { calling: a, other: b } : { calling: b, other: a }
}

const [GOES, LUCKY, TO_SPARE] = [100, 10, 2]

/** Whether a morning to practise shows who has understood: easy for them, and seldom passed by anybody else. */
export function acceptsLesson(valley: Valley, day: Day): boolean {
  const scene = sceneOf(valley, day)
  if (leftAfterSixes(scene) < TO_SPARE) return false
  if (bothSixes(roam(scene, DAWN, nearest).end.drunk) || startsWrongInTime(scene, day)) return false
  let passed = 0
  for (let i = 0; i < GOES && passed <= LUCKY; i++) if (bothSixes(roam(scene, DAWN, blind(i)).end.drunk)) passed++
  return passed <= LUCKY
}

/** Jars left for whoever goes to the two sixes in the right order, past the reed cutter where they have to. */
function leftAfterSixes(scene: Scene): number {
  const [a, b] = SIXES
  const left = ([first, second]: readonly [number, number]): number => {
    const one = straightTo(scene, DAWN, first)
    const both = one && straightTo(scene, one, second)
    return both ? scene.jars - both.walked - both.given : -1
  }
  return Math.max(left([a, b]), left([b, a]))
}

function straightTo(scene: Scene, from: Point, circle: number): Point | null {
  const ways = legs(scene, from).filter((leg) => leg.circle === circle)
  const way = ways.reduce<Leg | null>((best, leg) => (best && best.walked <= leg.walked ? best : leg), null)
  return way && serve(scene, from, way)
}

/** First rules: the other six is no farther away, and whoever begins with it comes too late. Second rules: so does whoever looks at the chewed reeds before fetching new ones. */
function startsWrongInTime({ net, cutter }: Scene, day: Day): boolean {
  const { calling, other } = sixesOf(day)
  const [loud, quiet] = [day.circles[calling], day.circles[other]]
  if (!loud || !quiet) return true
  const [there, here, across] = [stretchesBetween(net, START, loud.at), stretchesBetween(net, START, quiet.at), stretchesBetween(net, loud.at, quiet.at)]
  if (cutter !== null) return there + 2 * stretchesBetween(net, loud.at, cutter) + 1 + across + 1 <= day.jars
  return here > there || (loud.until < STAY && here + across <= loud.until && here + across + 2 <= day.jars)
}
