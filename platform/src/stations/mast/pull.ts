import type { CrewKind, Law } from './crews'
import type { Line, Run } from './song'

/**
 * What can be done at the mast, and what comes of it. Four ropes, four people: the traveller changes them
 * about until the whole crew brings in as much as it can, and then, while they sing and haul, helps at the
 * rope that has lost most. After every pull one of them sits down, a newcomer gets up, and everybody runs
 * back to the work they like.
 *
 * Works and their ropes are numbered along the arc: the long rope, the winch, the cart, the crane. The small
 * mast of the practice has three of them and is a form of its own, played by the same rules.
 */
export interface Crew {
  kind: CrewKind
  /** Who hauls in this pull. Everybody begins at the work they like. */
  who: number[]
  /** Knots to the next prop (second set: to the next peg). */
  rest: number
  lines: Line[]
}

export interface Form {
  law: Law
  /** likes[person]: the work they run to. */
  likes: number[]
  /** can[person][work]: knots they bring in there. */
  can: number[][]
  crews: Crew[]
}

/** The rope that is held, and in the second set the one its helper was taken from. */
export interface Help {
  rope: number
  from: number | null
}

export interface PullLog {
  /** Changes of place before the song. */
  changes: number
  /** stood[work]: who stood there when the song began. */
  stood: number[] | null
  /** Where help was at every heave. */
  helped: Array<Help | null>
  /** Knots all heaves brought in together. */
  rise: number
  /** Seconds at which the crew stood ready, the song began, and the last heave was done. */
  began: number
  raised: number | null
  ended: number | null
}

export interface State {
  at: number
  phase: 'place' | 'pull'
  /** posts[work]: who stands there. */
  posts: number[]
  /** shown[person][work]: what they brought in there still hangs on the rope. */
  shown: boolean[][]
  line: number
  /** out[rope]: knots that have run out in this line. */
  out: number[]
  help: Help | null
  logs: PullLog[]
}

export type Action =
  /** They change places with whoever stands there. */
  | { do: 'lead'; who: number; work: number }
  /** The song begins. */
  | { do: 'raise' }
  /** First set: one's own hands on a rope, or off it. */
  | { do: 'hand'; rope: number | null }
  /** Second set: somebody lent to another rope, or sent back. */
  | { do: 'lend'; who: number; rope: number | null }
  /** Sent by the song, by no hand: a rope runs out late, and the crew hauls. */
  | { do: 'slip' }
  | { do: 'heave' }

/** What a crew brings in when each of them brings in so much. */
export function together(law: Law, each: readonly number[]): number {
  return law === 'all' ? each.reduce((a, b) => a + b, 0) : Math.min(...each)
}

/** What a crew brings in if these people stand at these works and no rope runs out. */
export function worth({ law, can }: Form, posts: readonly number[]): number {
  return together(law, posts.map((who, work) => can[who]?.[work] ?? 0))
}

/** Every way to spread these people over as many works. */
export function everyWay(who: readonly number[]): number[][] {
  return who.length < 2 ? [[...who]] : who.flatMap((first, i) => everyWay(who.toSpliced(i, 1)).map((rest) => [first, ...rest]))
}

/** The ways that bring in most, from the form alone. */
export function bestWays(form: Form, { who }: Crew): { most: number; ways: number[][] } {
  const all = everyWay(who).map((posts) => ({ posts, brings: worth(form, posts) }))
  const most = Math.max(...all.map(({ brings }) => brings))
  return { most, ways: all.flatMap(({ posts, brings }) => (brings === most ? [posts] : [])) }
}

/** Everybody at the work they like. */
export function atHome({ likes }: Form, { who }: Crew): number[] {
  return who.toSorted((a, b) => (likes[a] as number) - (likes[b] as number))
}

export function lineOf(form: Form, s: State): Line | undefined {
  return s.phase === 'pull' ? form.crews[s.at]?.lines[s.line] : undefined
}

/** What still has to run out in this line. */
export function toCome(line: Line, s: State): Run | undefined {
  return line.runs.find((run) => run.late && s.out[run.rope] === 0)
}

/** Whose people wave at this moment; whoever loses knots late does not wave before. */
export function waving(line: Line, s: State): number[] {
  return line.waves.filter((rope) => rope !== toCome(line, s)?.rope)
}

/**
 * What every rope brings in at a heave, as things stand. Slack has to come in first, unless somebody holds
 * it; and a rope whose person was fetched away brings in nothing, unless it is wound round its post.
 */
export function hauled(form: Form, s: State): number[] {
  const free = lineOf(form, s)?.free ?? null
  return s.posts.map((who, rope) => {
    if (s.help?.from === rope && rope !== free) return 0
    return Math.max(0, (form.can[who]?.[rope] ?? 0) - (s.help?.rope === rope ? 0 : (s.out[rope] as number)))
  })
}

const ropes = (s: State): number[] => s.posts.map(() => 0)
const logOf = (s: State): PullLog => s.logs.at(-1) as PullLog
const withLog = (s: State, change: Partial<PullLog>): State => ({ ...s, logs: s.logs.with(-1, { ...logOf(s), ...change }) })

/** Ties up the wares of whoever stands somewhere for the first time. */
function hung(shown: readonly boolean[][], posts: readonly number[]): boolean[][] {
  return shown.map((row, who) => row.map((there, work) => there || posts[work] === who))
}

/** The next crew runs to the works it likes. What was hung up before still hangs. */
function arrive(form: Form, at: number, shown: readonly boolean[][], logs: readonly PullLog[], t: number): State {
  const posts = atHome(form, form.crews[at] as Crew)
  const log: PullLog = { changes: 0, stood: null, helped: [], rise: 0, began: t, raised: null, ended: null }
  return { at, phase: 'place', posts, shown: hung(shown, posts), line: 0, out: posts.map(() => 0), help: null, logs: [...logs, log] }
}

export function begin(form: Form): State {
  return arrive(form, 0, form.can.map((row) => row.map(() => false)), [], 0)
}

/** A line begins: whatever does not run out late runs out now. */
function sing(form: Form, s: State, line: number): State {
  const runs = form.crews[s.at]?.lines[line]?.runs ?? []
  return { ...s, phase: 'pull', line, help: null, out: ropes(s).map((_, rope) => runs.find((run) => run.rope === rope && !run.late)?.by ?? 0) }
}

/** Everybody hauls once. The next line begins, or the next crew runs up, or the mast stands. */
function heave(form: Form, s: State, t: number): State {
  const { helped, rise } = logOf(s)
  const done = withLog(s, { helped: [...helped, s.help], rise: rise + together(form.law, hauled(form, s)) })
  if (form.crews[s.at]?.lines[s.line + 1]) return sing(form, done, s.line + 1)
  const ended = withLog(done, { ended: t })
  if (form.crews[s.at + 1]) return arrive(form, s.at + 1, s.shown, ended.logs, t)
  return { ...ended, line: s.line + 1, out: ropes(s), help: null }
}

export function over(form: Form, s: State): boolean {
  return s.at === form.crews.length - 1 && logOf(s).ended !== null
}

export function act(form: Form, s: State, a: Action, t: number): State {
  const line = lineOf(form, s)
  const there = (rope: number): boolean => Number.isInteger(rope) && rope >= 0 && rope < s.posts.length
  switch (a.do) {
    case 'lead': {
      const from = s.posts.indexOf(a.who)
      if (s.phase !== 'place' || from < 0 || !there(a.work) || from === a.work) return s
      const posts = s.posts.with(from, s.posts[a.work] as number).with(a.work, a.who)
      return { ...withLog(s, { changes: logOf(s).changes + 1 }), posts, shown: hung(s.shown, posts) }
    }
    case 'raise':
      return s.phase === 'place' ? sing(form, withLog(s, { stood: s.posts, raised: t }), 0) : s
    case 'hand':
      if (!line || form.law !== 'all' || (a.rope === null ? s.help === null : !there(a.rope) || a.rope === s.help?.rope)) return s
      return { ...s, help: a.rope === null ? null : { rope: a.rope, from: null } }
    case 'lend': {
      const from = s.posts.indexOf(a.who)
      const same = s.help?.from === from
      if (!line || form.law !== 'least' || from < 0) return s
      if (a.rope === null) return same ? { ...s, help: null } : s
      return !there(a.rope) || a.rope === from || (same && a.rope === s.help?.rope) ? s : { ...s, help: { rope: a.rope, from } }
    }
    case 'slip': {
      const late = line && toCome(line, s)
      return late ? { ...s, out: s.out.with(late.rope, late.by) } : s
    }
    case 'heave':
      return line && !toCome(line, s) ? heave(form, s, t) : s
  }
}
