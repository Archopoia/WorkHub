import type { Count, Evidence, Reading, RecordFlag } from '@/science/evidence'
import { count, leftEarly, median, round } from '../common'
import type { Timed } from '../contract'
import { go, isOver, MORNING, type Action, type Course } from './course'
import type { Form } from './dealing'
import { agreed, call, need, next, turn } from './observables'
import { callers, DAWN, depthOf, has, isChoice, peopleIn, sceneOf, search, type Best, type Day, type Point, type Scene } from './rounds'
import { tell } from './telling'
import { stretchesBetween, type Valley } from './valley'

/** Turns a record into evidence: which way people went, compared with everything they could still have done from there. */

interface Move {
  t: number
  a: Action
  before: Course
  after: Course
}
/** One day as it was lived, with the state before and after everything that was done. */
export interface Lived {
  number: number
  day: Day
  moves: readonly Move[]
  over: boolean
}

/** From dawn, or from the last jar, to the next one, as it was really walked. */
export interface Walk {
  from: Course
  /** As it stands when the circle has drunk, before anything changes; null when the jars ran out on the way to nobody. */
  to: Point | null
  circle: number | null
  scene: Scene
  best: Best
  /** There was something to choose. */
  choice: boolean
  /** Nobody was given away. */
  right: boolean
}

/** A day with fewer jars given says nothing, and two of them make a visit that cannot be read. */
const LEAST = 2
export const jarsGiven = ({ moves }: Lived): number => moves.filter(({ a }) => a.do === 'give').length

export function live({ valley, days }: Form, record: readonly Timed<Action>[]): Lived[] {
  const lived: Lived[] = []
  let now = MORNING
  let moves: Move[] = []
  for (const { t, a } of record) {
    const day = days[lived.length]
    if (!day) break
    const after = go(valley, day, now, a)
    if (after === now) continue
    moves.push({ t, a, before: now, after })
    now = after
    if (!isOver(valley, day, now)) continue
    lived.push({ number: lived.length, day, moves, over: true })
    now = MORNING
    moves = []
  }
  const day = days[lived.length]
  return day && moves.length > 0 ? [...lived, { number: lived.length, day, moves, over: false }] : lived
}

export function walksOf(valley: Valley, { day, moves, over }: Lived): Walk[] {
  const walks: Walk[] = []
  let from = MORNING
  let best = search(sceneOf(valley, day), DAWN)
  for (const { a, before, after } of moves) {
    if (a.do !== 'give') continue
    const scene = sceneOf(valley, day, before.change)
    const circle = scene.circles.findIndex((c) => c.at === before.at)
    const to: Point = { at: before.at, walked: before.walked, given: after.given, bundles: after.bundles, drunk: before.drunk | (1 << circle) }
    const rest = search(scene, to)
    const people = scene.circles[circle]?.people ?? 0
    walks.push({ from, to, circle, scene, best, choice: isChoice(best), right: people + rest.people === best.people })
    from = after
    best = after.change === before.change ? rest : search(sceneOf(valley, day, after.change), after)
  }
  // Whoever still walks when nobody can be reached any more has given away whatever was left.
  if (over && moves.at(-1)?.a.do === 'step') walks.push({ from, to: null, circle: null, scene: sceneOf(valley, day, from.change), best, choice: isChoice(best), right: false })
  return walks
}

/** Every empty jar after which the day went on: whether it stood on its head when Noon set off. */
export function jarsLeftBehind({ moves }: Lived): boolean[] {
  return moves.flatMap(({ a, before }, i) => {
    if (a.do !== 'step') return []
    const since = moves.slice(0, i).findLast((m) => m.a.do === 'step' || m.a.do === 'give')
    const gave = since?.a.do === 'give'
    return gave ? [!before.upright] : []
  })
}

/** Of the circles that call: whether one that was worth the way was served, and one that was not was left. */
export function callsAnswered(valley: Valley, { day, moves, over }: Lived): { circle: number; worth: boolean; served: boolean }[] {
  if (!over || day.change !== 'none') return []
  const drunk = moves.at(-1)?.after.drunk ?? 0
  return callers(sceneOf(valley, day)).map((c) => ({ ...c, served: has(drunk, c.circle) }))
}

/** What trailed behind Noon, and whether it hung on the rack at night. */
export function trailed({ day, moves, over }: Lived): { what: 'strap' | 'goat'; hung: boolean } | null {
  const last = moves.at(-1)?.after
  return over && day.behind && last ? { what: day.behind, hung: last.hung } : null
}

export function read(form: Form, record: readonly Timed<Action>[]): Reading {
  const all = live(form, record)
  const empty = all.filter((d) => d.over && jarsGiven(d) < LEAST).length
  const flags: RecordFlag[] = all.filter((d) => d.over).length < form.days.length ? [EARLY] : []
  if (empty >= 2) return { evidence: [], facts: [], flags: [...flags, UNREAD], commitments: [], measures: { empty } }
  const told = all.filter((d) => jarsGiven(d) >= LEAST)
  const days = told.map((d) => ({ ...d, walks: walksOf(form.valley, d), calls: callsAnswered(form.valley, d) }))
  return {
    evidence: days.flatMap((d) => evidenceOf(form, d)),
    facts: tell(form, days),
    flags,
    commitments: [],
    measures: measured(form.valley, all, days),
  }
}

/** A day with everything that was found out about it. */
export interface Told extends Lived {
  walks: readonly Walk[]
  calls: readonly { circle: number; worth: boolean; served: boolean }[]
}

function evidenceOf({ band }: Form, d: Told): Evidence[] {
  const counts = new Map<string, { observable: string; level: number; so: Count }>()
  const add = (observable: string, level: number, hit: boolean): void => {
    const key = `${observable} ${level}`
    counts.set(key, { observable, level, so: count(counts.get(key)?.so, hit) })
  }
  for (const w of d.walks) if (w.choice) add(w.from.change ? turn.id : next.id, depthOf(w.scene, w.from, w.best), w.right)
  for (const c of d.calls) add(call.id, band, c.served === c.worth)
  for (const turned of jarsLeftBehind(d)) add(agreed.id, 1, turned)
  const thing = trailed(d)
  if (thing) add(need.id, 1, thing.hung === (thing.what === 'strap'))
  return [...counts.values()].map(({ observable, level, so }) => ({
    observable,
    episode: d.number,
    level,
    ...so,
    ...(d.day.change === 'cloud' ? { kept: true } : {}),
    ...(observable === next.id && d.number === 0 ? { moments: ['first' as const] } : {}),
  }))
}

/** For research only: people reached of the most one could reach on quiet days, seconds of looking at dawn, jars walked away on detours. */
function measured(valley: Valley, all: readonly Lived[], days: readonly Told[]): Record<string, number> {
  const quiet = days.filter((d) => d.over && d.day.change === 'none')
  const reached = quiet.map(({ day, moves, walks }) => peopleIn(day, moves.at(-1)?.after.drunk ?? 0) / Math.max(1, walks[0]?.best.people ?? 1))
  const looked = all.slice(1).map((d, i) => (d.moves[0]?.t ?? 0) - (all[i]?.moves.at(-1)?.t ?? 0))
  const detours = days.flatMap((d) => d.walks).reduce((sum, { from, to, scene }) => sum + (to ? detour(valley, scene, from, to) : 0), 0)
  return { reached: round(reached.reduce((a, b) => a + b, 0) / Math.max(1, reached.length)), dawn: round(median(looked), 1), detours }
}

/** Stretches walked beyond the shortest way, by way of the reed bed where new bundles were fetched. */
function detour({ cutter }: Valley, { net, circles }: Scene, from: Course, to: Point): number {
  const used = circles.some((c, i) => !c.reeds && has(to.drunk & ~from.drunk, i)) ? 1 : 0
  const fetched = cutter !== null && to.bundles > from.bundles - used
  const least = fetched ? stretchesBetween(net, from.at, cutter) + stretchesBetween(net, cutter, to.at) : stretchesBetween(net, from.at, to.at)
  return to.walked - from.walked - least
}

const EARLY = leftEarly('Left before the sixth evening. What was reached until then counts.', 'La visite s’est arrêtée avant le sixième soir. Ce qui a été fait jusque-là compte.')
const UNREAD: RecordFlag = {
  id: 'unusual-pattern',
  text: {
    en: 'On two or more of the days fewer than two jars were given, so nothing of this visit is counted.',
    fr: 'Pendant au moins deux des journées, moins de deux jarres ont été données : rien de cette visite n’est compté.',
  },
}
