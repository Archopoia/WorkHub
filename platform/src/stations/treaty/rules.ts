import type { Rules } from '../contract'
import { deal, type Ford, type Form } from './dealing'
import { alike, CAMPS, HALTS, hurts, thingsOf, willing, type Camp, type Halt, type Thing } from './elders'
import { compare, isChoice, type Shown } from './listening'
import { read } from './reading'

/**
 * The carpet: two camps, four things on sledges, ten cups of tea. A cup set at a thing brings an elder there,
 * who compares it with the one they were at and stays with the dearer of the two. Things are hauled to where
 * both could live with them, and a cup on either side of the carpet tells whether they can. When the traveller
 * has drunk their own, what stands, stands.
 */

/** Full cups on the tray at every ford, one for a question to an elder. */
export const CUPS = 10
/** What it takes to bring both elders onto the carpet. */
export const MEETING = 2

export interface FordLog {
  /** What the elder of each camp has shown, in the order in which it was seen. */
  shown: readonly (readonly Shown[])[]
  /** Arrangements the two have sat over, and who of them could live with it. */
  meetings: readonly { halts: readonly Halt[]; stay: readonly boolean[] }[]
  /** Cups that are still full. */
  cups: number
  /** Second of the first action. */
  began: number | null
  /** The first proposal: the first time the elders look at things that no longer stand as they were found, or the last cup if there was none before it. `told` is how much each camp had shown by then. */
  first: { t: number; halts: readonly Halt[]; told: readonly number[] } | null
  /** How everything stood when the traveller drank. */
  end: readonly Halt[] | null
}

export interface State {
  at: number
  halts: readonly Halt[]
  /** The thing each elder has a hand on, or has come from. */
  stands: readonly Thing[]
  logs: readonly FordLog[]
}

export type Action =
  | { do: 'cup'; camp: Camp; thing: Thing }
  | { do: 'set'; thing: Thing; halt: Halt }
  | { do: 'meet' }
  | { do: 'last' }

/**
 * Who sits on the carpet: whoever could live with things standing just like this when they were last asked.
 * So a haul makes them get up, and undoing it lets them sit down again, without another cup.
 */
export function seated({ at, halts, logs }: State): readonly boolean[] {
  return logs[at]?.meetings.find((m) => alike(m.halts, halts))?.stay ?? CAMPS.map(() => false)
}

/** Whether the two have sat over exactly this before. Then there is nothing new to drink over. */
export function metOver({ at, halts, logs }: State): boolean {
  return logs[at]?.meetings.some((m) => alike(m.halts, halts)) ?? false
}

/** Whether the traveller's own cup stands there: both sit, or there is not enough tea for another meeting. */
export function served(s: State): boolean {
  const log = s.logs[s.at]
  return log !== undefined && log.end === null && (log.cups < MEETING || seated(s).every(Boolean))
}

function blank(): FordLog {
  return { shown: CAMPS.map(() => []), meetings: [], cups: CUPS, began: null, first: null, end: null }
}

/** The first moment at the first of a list of fords. */
export function arrive(list: readonly Ford[]): State {
  const ford = list[0] as Ford
  return { at: 0, halts: ford.start, stands: ford.hold, logs: [blank()] }
}

/** The rules of a single ford; the practice is played by the same ones, only nobody keeps its record. */
export function actOn(list: readonly Ford[], s: State, a: Action, t: number): State {
  const ford = list[s.at]
  const log = s.logs[s.at]
  if (!ford || !log || log.end) return s
  const things = thingsOf(ford)
  /** The state with this ford's log changed. The first thing done there starts its clock. */
  const noted = (change: Partial<FordLog>, rest: Partial<State> = {}): State => ({ ...s, ...rest, logs: s.logs.with(s.at, { ...log, began: log.began ?? t, ...change }) })
  /** What the elders see now is the first proposal, unless there was one or everything stands as it was found. */
  const first = log.first ?? (alike(s.halts, ford.start) ? null : { t, halts: s.halts, told: log.shown.map((x) => x.length) })
  switch (a.do) {
    case 'cup': {
      const from = s.stands[a.camp]
      const stake = ford.stake[a.camp]
      if (from === undefined || !stake || !things.includes(a.thing) || a.thing === from || log.cups < 1) return s
      const choice = compare(stake, from, a.thing)
      // The same two things again: the same answer, and the cup stays full.
      const old = log.shown[a.camp]?.some((x) => isChoice(x) && x.dear === choice.dear && x.less === choice.less)
      if (old && choice.dear === from) return s
      const stands = s.stands.with(a.camp, choice.dear)
      return old ? noted({}, { stands }) : noted({ cups: log.cups - 1, shown: log.shown.map((x, camp) => (camp === a.camp ? [...x, choice] : x)) }, { stands })
    }
    case 'set':
      if (!things.includes(a.thing) || !HALTS.includes(a.halt) || s.halts[a.thing] === a.halt) return s
      return noted({}, { halts: s.halts.with(a.thing, a.halt) })
    case 'meet': {
      if (log.cups < MEETING || metOver(s)) return s
      const stay = willing(ford, s.halts)
      const pulls = CAMPS.map((camp) => (stay[camp] ? null : hurts(ford, camp, s.halts)))
      const shown = log.shown.map((x, camp) => (pulls[camp] == null ? x : [...x, { halts: s.halts, hurts: pulls[camp] }]))
      return noted({ cups: log.cups - MEETING, meetings: [...log.meetings, { halts: s.halts, stay }], shown, first }, { stands: s.stands.map((from, camp) => pulls[camp] ?? from) })
    }
    case 'last': {
      if (!served(s)) return s
      const next = list[s.at + 1]
      const closed = noted({ first, end: s.halts })
      return next ? { at: s.at + 1, halts: next.start, stands: next.hold, logs: [...closed.logs, blank()] } : closed
    }
  }
}

export const rules: Rules<Form, State, Action> = {
  deal,
  begin: (form) => arrive(form.fords),
  act: (form, s, a, t) => actOn(form.fords, s, a, t),
  over: (form, s) => s.logs[form.fords.length - 1]?.end != null,
  progress: (form, s) => {
    const log = s.logs[s.at] as FordLog
    return (s.at + (log.end ? 1 : Math.min(0.9, (CUPS - log.cups) / CUPS))) / form.fords.length
  },
  read: (form, record) => read(form, record.reduce((s, { t, a }) => rules.act(form, s, a, t), rules.begin(form)).logs),
}
