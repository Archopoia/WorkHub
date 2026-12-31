import { nearest, type Form, type Kind } from './dealing'
import { chartOf, clockwise, FOOT, onward, type Exit } from './rock'
import { act, begun, firstChoices, legNow, walkNow, type Action, type State } from './run'

/**
 * Running after the kite by whatever somebody goes by, hall by hall. The habits here need no sense of place,
 * and a form in which one of them does well is not dealt.
 */

/** What somebody has before them when they choose a way out. */
export interface Here {
  /** All ways out, the one come by included. */
  ways: readonly Exit[]
  at: number
  /** The slit they came by, in this leg or the last. */
  came: number
  goal: number
  /** Fewest slits to the kite from everywhere. */
  least: readonly number[]
  /** How often each place was entered in this leg. */
  seen: ReadonlyMap<number, number>
}

export type Habit = (here: Here) => Exit

/**
 * Runs a whole form by a habit: everything that was done, and how it ended. When the river goes ahead one
 * follows it. `unsure` is asked in every hall on the way whether they climb up there and look again.
 */
export function chase(form: Form, habit: Habit, unsure = (): boolean => false): { record: Action[]; end: State } {
  const chart = chartOf(form.slits)
  const record: Action[] = []
  let s: State = begun()
  const does = (a: Action): boolean => {
    const next = act(form, s, a)
    if (next === s) return false
    record.push(a)
    s = next
    return true
  }
  // The practice ended in the middle of the rock, and its last slit is the second of the form.
  let came = 1
  while (!s.over) {
    const { to: goal } = legNow(form, s)
    const least = chart.least(goal)
    const seen = new Map([[s.at, 1]])
    while (s.at !== goal) {
      if (unsure()) does({ do: 'look' })
      const ways = chart.exits[s.at] as readonly Exit[]
      const next = walkNow(s).ahead === null ? habit({ ways, at: s.at, came, goal, least, seen }) : best({ ways, at: s.at, least })
      if (!does({ do: 'pass', slit: next.slit, to: next.to })) throw new Error('canyon: a habit that runs into the wall')
      came = next.slit
      seen.set(s.at, (seen.get(s.at) ?? 0) + 1)
      does({ do: 'ahead' })
    }
    does({ do: 'take' })
  }
  return { record, end: s }
}

/** Any way that leaves one slit less: what somebody runs who has the whole rock in their head. */
export const best = ({ ways, at, least }: Pick<Here, 'ways' | 'at' | 'least'>): Exit => ways.find(({ to }) => (least[to] as number) < (least[at] as number)) as Exit

/** Always the mouth that points most nearly at the kite. */
export const crow: Habit = ({ ways, at, came, goal, least }) => (at >= FOOT ? (ways[0] as Exit) : nearest(onward(ways, came), at, goal, least))

/** Always the first way out on one hand, as one steps out of the slit one came by. */
function hand(turned: (back: number, mouth: number) => number): Habit {
  return ({ ways, came }) => {
    const back = ways.find(({ slit }) => slit === came) as Exit
    return onward(ways, came).reduce((a, b) => (turned(back.mouth, b.mouth) < turned(back.mouth, a.mouth) ? b : a))
  }
}
export const left = hand(clockwise)
export const right = hand((back, to) => clockwise(to, back))

/** What a habit may get right of all first choices, and what the crow may get of those in legs that are not near. */
export const HAND = 0.6
export const CROW = 0.5

/** Whether running by habit gets nobody far on this form. */
export function sound(form: Form): boolean {
  const chart = chartOf(form.slits)
  const share = (habit: Habit, counts: (kind: Kind) => boolean): number => {
    const choices = chase(form, habit).end.walks.flatMap((walk, i) => {
      const { to, kind } = form.legs[i] as Form['legs'][number]
      return counts(kind) ? firstChoices(chart, walk, to) : []
    })
    return choices.filter((c) => c.right).length / Math.max(1, choices.length)
  }
  return share(crow, (kind) => kind !== 'near') <= CROW && share(left, () => true) <= HAND && share(right, () => true) <= HAND
}
