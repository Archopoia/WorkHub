import { createRng } from '@/core/rng'
import type { Law } from './crews'
import { act, begin, bestWays, hauled, worth, type Form, type State } from './pull'
import { neediest, type Line } from './song'
import { PEDLARS, type Pedlar } from './story'

/** What the landscape and the page without a world share: who is who, and the small pole by the road. */

/** The seven pedlars in the order in which they come to haul: pedlarsOf(seed)[person]. */
export function pedlarsOf(seed: number): Pedlar[] {
  return createRng(seed).fork('pedlars').shuffle(PEDLARS)
}

/** The small pole has a long rope, a winch and a cart, and three who practise: Ladle, Colander, Tray. */
const LADLE = 0
const WINCH = 1

/** The song of the practice: one kind of line a time, first without a wave where help is needed, then with one, then a second rope. */
const VERSE: readonly Line[] = [
  { kind: 'one', runs: [{ rope: 1, by: 2, late: false }], waves: [2], free: null },
  { kind: 'both', runs: [{ rope: 0, by: 2, late: false }], waves: [0, 1], free: null },
  { kind: 'late', runs: [{ rope: 1, by: 1, late: false }, { rope: 2, by: 2, late: true }], waves: [1], free: null },
]
/** Second set: whose rope is wound round its post, line by line. */
const FREE = [0, 2, 0] as const

/**
 * The practice, a form of its own with one crew. Everybody stands where they do two knots' worth of work, and
 * the pole stands after seventeen knots: three times six, less the one that nobody can save in the last line.
 */
export const PRACTICE: Record<Law, Form> = {
  all: small('all', 17, VERSE),
  least: small('least', 5, VERSE.map((line, i) => ({ ...line, free: FREE[i] as number }))),
}

function small(law: Law, rest: number, lines: Line[] | readonly Line[]): Form {
  return { law, likes: [0, 1, 2], can: [[2, 3, 1], [0, 2, 0], [2, 2, 2]], crews: [{ kind: 'plain', who: [0, 1, 2], rest, lines: [...lines] }] }
}

/** The line Hinge sings and runs for herself, before she is out of breath. */
export const HINGES_LINE: Record<Law, Line> = {
  all: { kind: 'one', runs: [{ rope: 2, by: 2, late: false }], waves: [0], free: null },
  least: { kind: 'one', runs: [{ rope: 1, by: 2, late: false }], waves: [0], free: 2 },
}

/** The small pole as Hinge leaves it: Ladle at the winch she is fond of, and Colander at the long rope. */
export function demonstrated(law: Law): State {
  const form = PRACTICE[law]
  return act(form, begin(form), { do: 'lead', who: LADLE, work: WINCH }, 0)
}

/** Another go: people and wares stay where they are. */
export function again(form: Form, { posts, shown }: State): State {
  return { ...begin(form), posts, shown }
}

/** Whether the last pull reached its prop. Only the small pole can do that without a queue. */
export function stands(form: Form, s: State): boolean {
  return (s.logs.at(-1)?.rise ?? 0) >= (form.crews[s.at]?.rest ?? 0)
}

/** Where everybody looks when the small pole has come down again: at one rope, with what there was to see at it. */
export interface Look {
  work: number
  /** Nothing or little comes in there; or the rope was left hanging; or its person had been fetched away. */
  why: 'nothing' | 'little' | 'hanging' | 'left'
}

export function lookedAt(form: Form, s: State): Look | null {
  const crew = form.crews[s.at]
  if (!crew) return null
  if (worth(form, s.posts) < bestWays(form, crew).most) {
    const each = hauled(form, { ...s, out: s.posts.map(() => 0), help: null })
    const least = Math.min(...each)
    return { work: each.indexOf(least), why: least === 0 ? 'nothing' : 'little' }
  }
  const helped = s.logs.at(-1)?.helped ?? []
  for (const [i, line] of [...crew.lines.entries()].reverse()) {
    const help = helped[i] ?? null
    if (help?.rope !== neediest(line)) return { work: neediest(line), why: 'hanging' }
    if (help.from !== null && help.from !== line.free) return { work: help.from, why: 'left' }
  }
  return null
}
