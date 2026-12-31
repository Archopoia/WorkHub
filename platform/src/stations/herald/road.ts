/** What there is on the three ledges, and what hands do there. */

/** What can stop somebody up there. Every ledge has all five, each in a bay of its own. */
export const KINDS = ['slab', 'thorns', 'donkey', 'awning', 'moths'] as const
export type Kind = (typeof KINDS)[number]

/** One of the three that look alike, counted from the stairs towards the camp: left, middle, right. */
export type Which = 0 | 1 | 2
export const WHICH: readonly Which[] = [0, 1, 2]

/** The five places of a ledge, and the five people who sit there. */
export const SEATS: readonly number[] = [0, 1, 2, 3, 4]

/** How a story from hearsay is told: with a finger pointing at whoever was there, with certainty, or against a neighbour. */
export type Doubt = 'heard' | 'quarrel' | 'sure'

/** What people lose on the way, in the second set of rules. */
export const LOST = ['boot', 'sleeve', 'cape', 'ear', 'bag'] as const
export type Lost = (typeof LOST)[number]

export interface Place {
  kind: Kind
  bad: Which
  /** Whom it happened to. People are numbered by the place where they sit. */
  source: number
  /** Null if it happened to the one who sits here: then it is shown, and nothing is in doubt. */
  doubt: Doubt | null
  /** The one of the three beside which the story is told. */
  says: Which
  /** Somebody from a seat nearby who stands beside another of the three. */
  rival: { who: number; says: Which } | null
  /** What `source` left behind here; it lies on the bench. Null where people still have on them what was caught. */
  lost: Lost | null
}

export interface Ledge {
  /** Covered: one thing they need comes to light only when they get up, and one that seemed to matter stays behind. */
  family: 'open' | 'covered'
  places: Place[]
  /** What they seem to need as long as they sit. */
  looks: Kind[]
  need: Kind[]
}

/** The lane in front of the cliff, where everything is shown once and then tried. */
export interface Lesson {
  slab: Which
  /** The slab beside which the man with the bitten hat tells it. */
  told: Which
  /** For each go: the drift with the thorns, and the one beside which he tells it. */
  goes: Array<{ drift: Which; told: Which }>
}

export interface Form {
  /** Second set of rules: families have on them what can be caught, all of it, and need the help they do not carry. */
  lack: boolean
  /** Worked through in the lane, not scored. */
  lesson: Lesson
  ledges: Ledge[]
}

export interface LedgeLog {
  /** How often the one who sits there has told their story to the end. */
  heard: number[]
  /** The family has got up and stands there as it will go. */
  greeted: boolean
  /** Who was taken to each place, in order. */
  brought: number[][]
  /** At which of the three the thing of each place lies. */
  lies: Array<Which | null>
}

export interface State {
  /** The ledge one is on, -1 for the yard below. */
  at: number
  logs: LedgeLog[]
  called: boolean
}

export type Action =
  | { do: 'climb'; ledge: number }
  | { do: 'hear'; place: number }
  | { do: 'greet' }
  | { do: 'bring'; who: number; place: number }
  | { do: 'leave'; place: number; at: Which }
  | { do: 'lift'; place: number }
  | { do: 'call' }

/** Whether this family needs the thing of this place. */
export const needs = (ledge: Ledge, place: number): boolean => ledge.need.includes((ledge.places[place] as Place).kind)

const freshLog = (l: Ledge): LedgeLog => ({ heard: l.places.map(() => 0), greeted: false, brought: l.places.map(() => []), lies: l.places.map(() => null) })

export const arrive = (form: Form): State => ({ at: -1, logs: form.ledges.map(freshLog), called: false })

/** What hands do on one ledge. */
function onLedge(log: LedgeLog, a: Exclude<Action, { do: 'climb' } | { do: 'call' }>): LedgeLog {
  if (a.do === 'greet') return log.greeted ? log : { ...log, greeted: true }
  const lies = log.lies[a.place]
  if (lies === undefined) return log
  switch (a.do) {
    case 'hear':
      return { ...log, heard: log.heard.with(a.place, (log.heard[a.place] as number) + 1) }
    case 'bring':
      return a.who === a.place || !SEATS.includes(a.who) ? log : { ...log, brought: log.brought.with(a.place, [...(log.brought[a.place] as number[]), a.who]) }
    case 'leave':
      return lies !== null || !WHICH.includes(a.at) ? log : { ...log, lies: log.lies.with(a.place, a.at) }
    case 'lift':
      return lies === null ? log : { ...log, lies: log.lies.with(a.place, null) }
  }
}

export function actOn(s: State, a: Action): State {
  if (s.called) return s
  if (a.do === 'climb') return a.ledge === s.at || !Number.isInteger(a.ledge) || a.ledge < -1 || a.ledge >= s.logs.length ? s : { ...s, at: a.ledge }
  if (a.do === 'call') return s.logs.every((l) => l.greeted) ? { ...s, called: true } : s
  const log = s.logs[s.at]
  if (!log) return s
  const next = onLedge(log, a)
  return next === log ? s : { ...s, logs: s.logs.with(s.at, next) }
}

/** Whether the bad one of a place has been seen to move: whoever it happened to sat there or was taken there. */
export function shown(p: Place, log: LedgeLog, i: number): boolean {
  return p.doubt === null ? (log.heard[i] as number) > 0 : (log.brought[i] as number[]).includes(p.source)
}

/** What a family meets at a place: help where it needs some, a mishap where there is none, or a thing that is only in the way. */
export type Passing = 'free' | 'helped' | 'caught' | 'delayed'

/** How a family fares at each place of its ledge, once it is called. */
export function passing(ledge: Ledge, lies: ReadonlyArray<Which | null>): Passing[] {
  return ledge.places.map((p, i) => {
    const at = lies[i] ?? null
    if (needs(ledge, i)) return at === p.bad ? 'helped' : 'caught'
    return at === null ? 'free' : 'delayed'
  })
}

/** Thirds of a soufflé that are left after somebody had to stop a few times. */
export function souffle(way: readonly Passing[]): number {
  return Math.max(0, 3 - way.filter((p) => p === 'caught' || p === 'delayed').length)
}

/** Until the rope calls, a ledge weighs as much as the others, and half of it lies behind whoever has heard its five stories. */
export function progress(s: State): number {
  if (s.called) return 1
  const done = s.logs.map((l) => (l.greeted ? 1 : l.heard.filter((n) => n > 0).length / (2 * l.heard.length)))
  return (0.95 * done.reduce((a, b) => a + b, 0)) / s.logs.length
}
