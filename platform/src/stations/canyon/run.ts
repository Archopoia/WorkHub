import type { Form, Leg } from './dealing'
import { chartOf, FOOT, onward, shortest, START, type Chart, type Exit, type Pass } from './rock'

/**
 * What running does: where somebody stands, which slits they have been through, and when the river, which
 * otherwise only follows, runs ahead. The practice is played with the same functions as what is recorded.
 */

/** What can be pressed into the wet clay of the last hall. */
export const PRINTS = ['seed', 'shell'] as const
export type Print = (typeof PRINTS)[number]

/** One leg as somebody ran it. */
export interface Walk {
  from: number
  /** Slits and where they led, in order. All of them are wet afterwards. */
  passes: Pass[]
  /** Slits that count: those run while the river followed, and the fewest from where it went ahead. */
  run: number
  /** Times they climbed something on the way and looked again. */
  looks: number
  /** After how many passes the river went ahead. Null: it never did. */
  ahead: number | null
  /** The piece has come off. */
  done: boolean
}

export interface State {
  /** A hall, or the foot of a ledge. */
  at: number
  /** They have been up on the thing of this hall and through no slit since. */
  up: boolean
  /** One for every leg so far; the last one is open. */
  walks: Walk[]
  sign: Print | null
  over: boolean
}

export type Action =
  /** Through a slit, once its middle lies behind the feet: which one, and where that leads. */
  | ({ do: 'pass' } & Pass)
  /** Up on the thing of a hall in which the kite does not sit. */
  | { do: 'look' }
  /** The lowest piece, off the tail with two steps back. */
  | { do: 'take' }
  /** The river runs on in front of somebody who has run too far. The place does that by itself. */
  | { do: 'ahead' }
  /** A print in the clay of the last hall. */
  | { do: 'sign'; print: Print }
  /** Home, through the front slit. */
  | { do: 'out' }

/** What running needs to know of a form. The practice has legs of its own in the same rock. */
export type Run = Pick<Form, 'slits' | 'legs'>

const setOut = (from: number): Walk => ({ from, passes: [], run: 0, looks: 0, ahead: null, done: false })

/** Somebody up on a pole from which the kite has just gone. */
export const begun = (at = START): State => ({ at, up: true, walks: [setOut(at)], sign: null, over: false })

/** The leg somebody is on. */
export const legNow = (form: Pick<Run, 'legs'>, s: State): Leg => form.legs[s.walks.length - 1] as Leg
export const walkNow = (s: State): Walk => s.walks.at(-1) as Walk
export const lastLeg = (form: Pick<Run, 'legs'>, s: State): boolean => s.walks.length === form.legs.length

/** Slits somebody runs on a way that needs so few, before the river goes ahead. */
export const patience = (fewest: number): number => 2 * fewest + 3

const noted = (s: State, change: Partial<Walk>): Walk[] => [...s.walks.slice(0, -1), { ...walkNow(s), ...change }]

/** The river runs on in front, however far somebody has come. The practice asks for it sooner than the rules do. */
export function goAhead(form: Run, s: State): State {
  const { passes, run, ahead } = walkNow(s)
  const { to: goal } = legNow(form, s)
  if (ahead !== null || s.at === goal) return s
  return { ...s, walks: noted(s, { ahead: passes.length, run: run + (chartOf(form.slits).least(goal)[s.at] as number) }) }
}

export function act(form: Run, s: State, a: Action): State {
  if (s.over) return s
  const { to: goal } = legNow(form, s)
  const walk = walkNow(s)
  switch (a.do) {
    case 'pass': {
      const { slit, to } = a
      const open = chartOf(form.slits).exits[s.at]?.some((e) => e.slit === slit && e.to === to)
      return open ? { ...s, at: to, up: false, walks: noted(s, { passes: [...walk.passes, { slit, to }], run: walk.run + (walk.ahead === null ? 1 : 0) }) } : s
    }
    case 'look':
      return s.up || s.at >= FOOT || s.at === goal ? s : { ...s, up: true, walks: noted(s, { looks: walk.looks + 1 }) }
    case 'take': {
      if (s.at !== goal) return s
      const walks = noted(s, { done: true })
      return lastLeg(form, s) ? { ...s, up: true, walks, over: true } : { ...s, up: true, walks: [...walks, setOut(s.at)] }
    }
    case 'ahead':
      return walk.run > patience(chartOf(form.slits).least(goal)[walk.from] as number) ? goAhead(form, s) : s
    case 'sign':
      return lastLeg(form, s) && s.at === goal && s.sign !== a.print ? { ...s, sign: a.print } : s
    case 'out':
      return { ...s, over: true }
  }
}

/** The first way somebody took out of a hall in a leg, where some ways led nearer to the kite and others did not. */
export interface Choice {
  right: boolean
  /** Share of the ways that were right. */
  chance: number
}

/** First choices of a leg, up to where the river went ahead. The way come by is no choice, and at the pole where the leg begins nobody has come by any. */
export function firstChoices({ exits, least }: Chart, { from, passes, ahead }: Walk, goal: number): Choice[] {
  const left = least(goal)
  const seen = new Set<number>()
  const choices: Choice[] = []
  let at = from
  for (const [i, pass] of passes.slice(0, ahead ?? passes.length).entries()) {
    if (at < FOOT && !seen.has(at)) {
      const nearer = ({ to }: Pass): boolean => (left[to] as number) < (left[at] as number)
      const ways = onward(exits[at] as readonly Exit[], passes[i - 1]?.slit ?? null)
      const chance = ways.filter(nearer).length / ways.length
      if (chance > 0 && chance < 1) choices.push({ right: nearer(pass), chance })
      seen.add(at)
    }
    at = pass.to
  }
  return choices
}

/** Where the river lies. */
export interface Course {
  slits: ReadonlySet<number>
  halls: ReadonlySet<number>
  /** It has gone ahead of somebody at least once. */
  led: boolean
}

/** Every slit somebody ran, the halls behind them, and the rest of the way wherever the river went ahead; on top of where it lay `before`. */
export function course({ slits, legs }: Run, { walks }: State, before?: Course): Course {
  const chart = chartOf(slits)
  const wet = new Set(before?.slits)
  const halls = new Set(before?.halls)
  const fill = ({ slit, to }: Pass): void => {
    wet.add(slit)
    if (to < FOOT) halls.add(to)
  }
  walks.forEach(({ from, passes, ahead }, i) => {
    halls.add(from)
    passes.forEach(fill)
    if (ahead === null) return
    // Whoever does not follow it is overtaken again.
    for (const { to } of passes.slice(ahead - 1)) shortest(chart, to, (legs[i] as Leg).to).forEach(fill)
  })
  return { slits: wet, halls, led: before?.led === true || walks.some((w) => w.ahead !== null) }
}
