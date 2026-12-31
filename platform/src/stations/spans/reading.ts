import type { Evidence, Reading, RecordFlag } from '@/science/evidence'
import { leftEarly } from '../common'
import type { Action, Form, State } from './rules'
import { tell, type Turn } from './telling'

/** Pots after a fall that are still a break: one willow. */
export const BREAK = 3
/**
 * So many steps of the stair gone under since anything was touched are a minute or longer. Whoever lets them go
 * by until the cloud comes has sat the bay out, and that says neither that they went back nor that they went over.
 */
export const STILL = 4

/** One act of a record, with how things stood before it and after. */
export interface Step {
  before: State
  a: Action
  after: State
}

interface Seen {
  turns: Turn[]
  /** The end at which somebody began, for every crack at which they chose one. */
  ends: Array<{ bay: number; wide: boolean }>
  /** Bays that were sat out. */
  still: Set<number>
}

/** What a record says. `end` is how things stood when it stopped. */
export function read(form: Form, steps: readonly Step[], end: State): Reading {
  const seen = follow(steps)
  return {
    evidence: weigh(form, end, seen),
    facts: tell({ set: form.family === 0 ? 'old' : 'leaning', turns: seen.turns, over: end.logs.map((log) => log.over), ends: seen.ends.map((x) => x.wide) }),
    flags: remarks(form, end, seen),
    commitments: [],
    measures: measure(end, seen),
  }
}

/** Every fall and every new beginning with what came next, and the ends that were chosen. */
function follow(steps: readonly Step[]): Seen {
  const seen: Seen = { turns: [], ends: [], still: new Set() }
  /** Rows that held at the farthest fall of this bay. */
  let best = 0
  /** Steps of the stair gone under since anything was touched. */
  let since = 0
  for (const { before, a, after } of steps) {
    const { bay, logs } = before
    const { gold } = before.site
    const last = seen.turns.at(-1)
    const open = last?.next === null ? last : null
    since = a.do === 'rise' ? since + 1 : 0
    switch (a.do) {
      case 'arrive': {
        const log = logs.at(-1)
        best = 0
        // Whoever sat the bay before out was not turned away by it, so this one asks nothing of them yet.
        if (log?.tried && !log.over && !seen.still.has(bay - 1)) seen.turns.push({ bay, level: 3, gold: 0, pots: 0, next: null, went: null })
        break
      }
      case 'pot':
        if (open && ++open.pots > BREAK) open.went = false
        break
      case 'stand':
        if (open) Object.assign(open, { next: 'back', went: open.went ?? true })
        if (after.site.gold > gold) break
        seen.turns.push({ bay, level: gold > best ? 1 : 2, gold, pots: 0, next: null, went: null })
        best = Math.max(best, gold)
        break
      case 'rise':
        if (after.at === 'bay') break
        if (since >= STILL) seen.still.add(bay)
        if (open) open.next = since >= STILL ? 'still' : 'late'
        break
      case 'end':
        seen.ends.push({ bay, wide: a.wide })
    }
  }
  return seen
}

function weigh(form: Form, { logs }: State, { turns, ends }: Seen): Evidence[] {
  const evidence: Evidence[] = []
  form.bays.forEach(({ kind }, bay) => {
    for (const level of [1, 2, 3]) {
      const settled = turns.filter((x) => x.bay === bay && x.level === level && x.went !== null)
      if (settled.length > 0) evidence.push({ observable: 'spans.back', episode: bay, level, hits: settled.filter((x) => x.went).length, of: settled.length, ...(kind === 'slanted' ? { kept: true } : {}) })
    }
  })
  for (const { bay, wide } of ends) {
    const log = logs[bay]
    evidence.push({ observable: 'spans.harder', episode: form.bays.length + bay, level: log?.tried && !log.over ? 2 : 1, hits: wide ? 1 : 0, of: 1 })
  }
  return evidence
}

function remarks({ bays }: Form, { at, bay, logs }: State, { still }: Seen): RecordFlag[] {
  const flags: RecordFlag[] = []
  const all = bays.length
  const closed = at === 'way' || at === 'bay' ? bay : bay + 1
  if (at !== 'done') flags.push(leftEarly(`Left after ${closed} of ${all} spans.`, `Départ après ${closed} travée${closed > 1 ? 's' : ''} sur ${all}.`))
  if (still.size >= 2) flags.push({ id: 'idle', text: { en: `At ${still.size} of ${all} spans nothing was touched for a minute or longer before the time was up.`, fr: `Devant ${still.size} travées sur ${all}, rien n’a été touché pendant une minute ou plus avant la fin du temps.` } })
  const clean = logs.filter((log) => log.over && log.falls === 0).length
  if (clean >= 2) flags.push({ id: 'known-answer', text: { en: `${clean} spans were crossed without a fall, although nothing shows which pile bears.`, fr: `${clean} travées ont été franchies sans une chute, alors que rien ne montre quel pieu tient.` } })
  return flags
}

/** For research: how each bay went, and after how many pots people come back, so that the limit of a break can still be moved. */
function measure({ logs }: State, { turns, ends }: Seen): Record<string, number> {
  const measures: Record<string, number> = {}
  logs.forEach((log, bay) => {
    const key = `bay${bay + 1}`
    measures[`${key}.falls`] = log.falls
    measures[`${key}.rows`] = log.gold
    measures[`${key}.pots`] = log.pots
    measures[`${key}.over`] = log.over ? 1 : 0
  })
  for (const { bay, wide } of ends) measures[`crack${bay + 1}.wide`] = wide ? 1 : 0
  for (const { pots, next, went } of turns) {
    const key = next === 'back' ? `back.after${Math.min(pots, 9)}` : went === false ? 'back.never' : `back.${next ?? 'left'}`
    measures[key] = (measures[key] ?? 0) + 1
  }
  return measures
}
