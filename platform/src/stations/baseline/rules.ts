import { createRng } from '@/core/rng'
import type { Evidence, Observable, Reading } from '@/science/evidence'
import { median, round } from '../common'
import type { Rules, Timed } from '../contract'
import { LOST, WAY } from './layout'
import { grip, steady, straight } from './observables'

/**
 * The Rose: tea for six, and no water. Everybody here is already pulling, and nobody has enough hands.
 * There is no riddle, so nothing can be wrong. What is read is how somebody walks the last metres to a
 * thing, and whether they take hold of it at the first press.
 */

type Nth = 0 | 1 | 2 | 3
/** What needs two hands: both ropes, the full kettle and the way it goes, the cup, and every jar, off its nose and back into the row. */
export type Thing = 'frog' | 'great' | 'small' | 'home' | 'cup' | `nose${Nth}` | `back${Nth}`
/** The two things to do with each jar, by its place in `Form.jars`. */
export const OFF: readonly Thing[] = ['nose0', 'nose1', 'nose2', 'nose3']
export const BACK: readonly Thing[] = ['back0', 'back1', 'back2', 'back3']

export interface Form {
  /** Which animal plays which part. The parts have their names in scene.ts. */
  parts: number[]
  /** The first set of rules, in which there is no water yet. */
  tea: boolean
  /** Where the jars on noses stand, as indices into `LOST`. */
  jars: number[]
}

/** What is done, in the order in which it was done. */
export type State = readonly Thing[]

/** The last stretch to a thing, and the hands that close on it or let go of it there. In the landscape stretch.ts takes the numbers. */
export interface Reach {
  do: 'reach'
  thing: Thing
  /** `air`: part of it was jumped or glided. `other`: the road key, a tap or the paper page went there. */
  by: 'feet' | 'air' | 'other'
  /** Its length as the crow flies, and the metres really walked. */
  straight: number
  walked: number
  /** How often the traveller stood still on the way and walked on, and how often a press met nothing. */
  stops: number
  misses: number
}

/** `help`: somebody else did it, or it was done before the practice was over. */
export type Action = Reach | { do: 'help'; thing: Thing }

interface Step {
  thing: Thing
  /** What has to be done before it. */
  after: readonly Thing[]
}

/** A chain: the water has to be followed. */
const TEA: readonly Step[] = [
  { thing: 'frog', after: [] },
  { thing: 'great', after: [] },
  { thing: 'small', after: ['frog', 'great'] },
  { thing: 'home', after: ['small'] },
  { thing: 'cup', after: ['home'] },
]

/** Everything there is to do, in the order of the story. */
function steps({ tea, jars }: Form): Step[] {
  // On the first morning nobody has a jar on before the kettle has called them.
  const loose: readonly Thing[] = tea ? ['home'] : []
  const jar = (i: number): Step[] => [{ thing: OFF[i] as Thing, after: loose }, { thing: BACK[i] as Thing, after: [OFF[i] as Thing] }]
  return [...(tea ? TEA : []), ...jars.flatMap((_, i) => jar(i))]
}

export function things(form: Form): Thing[] {
  return steps(form).map(({ thing }) => thing)
}

/** What hands can do right now, in the order of the story. */
export function possible(form: Form, done: State): Thing[] {
  return steps(form).flatMap(({ thing, after }) => (!done.includes(thing) && after.every((x) => done.includes(x)) ? [thing] : []))
}

function actOn(form: Form, done: State, { thing }: Action): State {
  return possible(form, done).includes(thing) ? [...done, thing] : done
}

/** The longest way that still goes straight to a thing so far away, metres. With eight directions the best way is 1.08 times as long, so a perfect hand hits with any device. */
export function longest(metres: number): number {
  return 1.1 * metres + 0.4
}

/** Halts that are nobody's fault: there is something to look at. */
export const HALTS = 1
/** A shorter stretch says nothing about walking, metres. */
const LEAST = 4.5
/** With fewer reaches than this a visit says nothing at all. */
const ENOUGH = 3
/** This share of the chances of a kind is handed on as hits in any case. It costs unsure hands little, and halves what being clumsy on purpose would buy at every other place. */
const FLOOR = 0.5

/** What hands do at a thing, as a level of `grip`. The full kettle is the first thing that is simply picked up, and nobody has been shown how, so it is not read. */
export function handling(thing: Thing): 1 | 2 | null {
  if (thing === 'small') return null
  return thing === 'frog' || thing === 'great' || thing.startsWith('nose') ? 2 : 1
}

/** Walking is read on foot, and never on the way to the cup, which leads round six animals. */
function isWalk({ thing, by, straight: metres }: Reach): boolean {
  return by === 'feet' && thing !== 'cup' && metres >= LEAST
}

function chancesIn(a: Reach, episode: number): Evidence[] {
  const chance = (o: Observable, hit: boolean, level = 1): Evidence => ({ observable: o.id, episode, level, hits: hit ? 1 : 0, of: 1 })
  const level = a.by === 'other' ? null : handling(a.thing)
  return [
    ...(isWalk(a) ? [chance(straight, a.walked <= longest(a.straight)), chance(steady, a.stops <= HALTS)] : []),
    ...(level === null ? [] : [chance(grip, a.misses === 0, level)]),
  ]
}

/** Spreads what chances of one kind lack to the floor over the misses among them. */
function lifted(chances: readonly Evidence[]): Evidence[] {
  const missed = chances.filter((e) => e.hits === 0).length
  const lacks = FLOOR * chances.length - (chances.length - missed)
  return lacks <= 0 ? [...chances] : chances.map((e) => (e.hits === 0 ? { ...e, hits: lacks / missed } : e))
}

function readRecord(form: Form, record: readonly Timed<Action>[]): Reading {
  const counted: Array<{ a: Reach; chances: Evidence[] }> = []
  let helped = 0
  let done: State = []
  for (const [episode, { a }] of record.entries()) {
    const next = actOn(form, done, a)
    if (next === done) continue
    done = next
    if (a.do === 'help') {
      helped++
      continue
    }
    const chances = chancesIn(a, episode)
    if (chances.length > 0) counted.push({ a, chances })
  }
  const all = counted.flatMap(({ chances }) => chances)
  const kinds = [straight, steady, grip].flatMap((o) => o.start.difficulty.map((_, i) => all.filter((e) => e.observable === o.id && e.level === i + 1)))
  const walks = counted.flatMap(({ a }) => (isWalk(a) ? [a.walked / a.straight] : []))
  const measures: Record<string, number> = { reaches: counted.length, helped, stops: counted.reduce((n, { a }) => n + a.stops, 0), misses: counted.reduce((n, { a }) => n + a.misses, 0) }
  if (walks.length > 0) measures.winding = round(median(walks))
  // Nobody is told anything about their hands, and no House ever hears of this place.
  return { evidence: counted.length < ENOUGH ? [] : kinds.flatMap(lifted), facts: [], flags: [], commitments: [], measures }
}

/** Choices of places for so many jars from which the ways to her arm add up to about the same, so that no visit is longer than another. */
function choices(jars: number, least: number, most: number): number[][] {
  const all = LOST.reduce<number[][]>((sets, _, i) => [...sets, ...sets.map((set) => [...set, i])], [[]])
  return all.filter((set) => {
    const way = set.reduce((sum, i) => sum + (WAY[i] as number), 0)
    return set.length === jars && way >= least && way <= most
  })
}
const JARS: Record<number, number[][]> = { 0: [[]], 2: choices(2, 36, 48), 4: choices(4, 80, 96) }

export const rules: Rules<Form, State, Action> = {
  deal: ({ seed, band, family }) => {
    const rng = createRng(seed).fork('baseline')
    const tea = family === 0
    return { parts: rng.shuffle([0, 1, 2, 3, 4, 5]), tea, jars: rng.shuffle(rng.pick(JARS[(tea ? 0 : 2) + (band === 3 ? 2 : 0)] as number[][])) }
  },
  begin: () => [],
  act: actOn,
  over: (form, done) => done.length === things(form).length,
  progress: (form, done) => done.length / things(form).length,
  read: readRecord,
}
