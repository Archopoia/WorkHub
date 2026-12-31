import type { Evidence, Reading, RecordFlag } from '@/science/evidence'
import { plural } from '@/i18n/text'
import { leftEarly, round } from '../common'
import type { Timed } from '../contract'
import type { CrewKind } from './crews'
import { act, atHome, begin, bestWays, lineOf, over, waving, worth, type Action, type Crew, type Form, type Help, type PullLog, type State } from './pull'
import { neediest, type Line, type LineKind } from './song'
import { tell, type LineSeen, type PullSeen, type Where } from './telling'

/** Rungs of difficulty, by kind of crew. */
export const RUNG: Record<CrewKind, number> = { plain: 1, tempting: 2, knotted: 3 }

/** What a line of the song speaks about, and its rung there. */
export const SPEAKS: Record<LineKind, { observable: 'mast.need' | 'mast.watch'; level: number }> = {
  one: { observable: 'mast.need', level: 1 },
  both: { observable: 'mast.need', level: 2 },
  two: { observable: 'mast.need', level: 3 },
  lure: { observable: 'mast.watch', level: 1 },
  late: { observable: 'mast.watch', level: 2 },
}

/** Lines in which help has to have been somewhere before a pull says anything about helping. */
const ENOUGH = 2

/** What happens in a pull and leaves no trace in the state. */
interface Trace {
  /** been[person][work]: stood there in this pull. */
  been: boolean[][]
  /** To how many works they had not tried somebody was led, by person. */
  led: number[]
  /** People of the crew at works nobody had seen them at when the song began. */
  untried: number
  /** Hands on a rope that was tight. */
  tight: number
  lines: LineSeen[]
}

/** Turns a record into what it says. Whatever was not reached is left out. */
export function readRecord(form: Form, record: readonly Timed<Action>[]): Reading {
  const traces = form.crews.map((): Trace => ({ been: form.can.map((row) => row.map(() => false)), led: form.can.map(() => 0), untried: 0, tight: 0, lines: [] }))
  const s = follow(form, record, traces)
  const evidence: Evidence[] = []
  const measures: Record<string, number> = {}
  const seen: PullSeen[] = []
  const began = record[0]?.t ?? 0
  let idle = 0
  s.logs.forEach((log, k) => {
    const crew = form.crews[k] as Crew
    const trace = traces[k] as Trace
    if (!log.stood) return
    const { most, ways } = bestWays(form, crew)
    const points = Math.max(0, 2 - (most - worth(form, log.stood)))
    Object.assign(measures, measured(form, log, trace, k + 1, points, began))
    // Whoever only watches leaves nothing to read.
    const helped = trace.lines.filter((line) => line.at !== 'nowhere').length >= ENOUGH
    if (!helped && log.ended !== null) idle++
    if (!helped && log.changes === 0) return
    const first: Pick<Evidence, 'moments'> = k === 0 ? { moments: ['first'] } : {}
    evidence.push({ observable: 'mast.plan', episode: 2 * k, level: RUNG[crew.kind], hits: points, of: 2, ...(crew.kind === 'knotted' ? { kept: true } : {}), ...first })
    if (helped) evidence.push(...ofLines(trace.lines, 2 * k + 1, first))
    seen.push({ ...stoodSo(form, crew, log.stood, ways, trace), changes: log.changes, lines: helped ? trace.lines : [] })
  })
  return { evidence, facts: tell(form.law, seen), flags: remarks(form, s, idle), commitments: [], measures }
}

/** Plays a record once more and writes down what no state keeps. */
function follow(form: Form, record: readonly Timed<Action>[], traces: readonly Trace[]): State {
  let s = begin(form)
  /** Where help was when the late rope of this line ran out; undefined as long as none has. */
  let before: Help | null | undefined
  for (const { t, a } of record) {
    const next = act(form, s, a, t)
    if (next === s) continue
    const trace = traces[s.at] as Trace
    const line = lineOf(form, s)
    for (const [work, who] of s.posts.entries()) (trace.been[who] as boolean[])[work] = true
    if (a.do === 'lead' && !s.shown[a.who]?.[a.work]) trace.led[a.who] = (trace.led[a.who] as number) + 1
    if (a.do === 'raise') trace.untried = s.posts.reduce((sum, who) => sum + (s.shown[who] as boolean[]).filter((there) => !there).length, 0)
    if ((a.do === 'hand' || a.do === 'lend') && a.rope !== null && s.out[a.rope] === 0) trace.tight++
    if (a.do === 'slip') before = s.help
    if (a.do === 'heave' && line) {
      trace.lines.push(seenIn(line, s, before))
      before = undefined
    }
    s = next
  }
  return s
}

/** What one line of the song came to. */
function seenIn(line: Line, s: State, before: Help | null | undefined): LineSeen {
  const at = (help: Help | null): Where => (help === null ? 'nowhere' : help.rope === neediest(line) ? 'most' : (s.out[help.rope] as number) > 0 ? 'less' : 'tight')
  const { help } = s
  return {
    kind: line.kind,
    at: at(help),
    waved: help !== null && waving(line, s).includes(help.rope),
    before: before === undefined ? null : at(before),
    moved: before !== undefined && before?.rope !== help?.rope,
    spared: help === null || help.from === null || help.rope === line.free ? null : help.from === line.free,
  }
}

/** The lines of one pull, one entry for every kind there was. */
function ofLines(lines: readonly LineSeen[], episode: number, first: Pick<Evidence, 'moments'>): Evidence[] {
  const sums = new Map<string, Evidence>()
  const add = (observable: string, level: number, hit: boolean, more: Pick<Evidence, 'moments'>): void => {
    const key = `${observable} ${level}`
    const so = sums.get(key) ?? { observable, episode, level, hits: 0, of: 0, ...more }
    sums.set(key, { ...so, hits: so.hits + (hit ? 1 : 0), of: so.of + 1 })
  }
  for (const { kind, at, spared } of lines) {
    const { observable, level } = SPEAKS[kind]
    // Learning quickly helps with what one is able to do. Helping where nobody calls is a habit one brings along.
    add(observable, level, at === 'most', observable === 'mast.watch' ? first : {})
    if (spared !== null) add('mast.spare', 1, spared, first)
  }
  return [...sums.values()]
}

/** How a crew stood when the song began, for whoever tells of it. */
function stoodSo(form: Form, { who }: Crew, stood: readonly number[], ways: readonly number[][], { been, led }: Trace): Omit<PullSeen, 'changes' | 'lines'> {
  const brings = (person: number, work: number): number => form.can[person]?.[work] ?? 0
  const alone = (person: number, work: number): boolean => who.every((other) => other === person || brings(other, work) < brings(person, work))
  return {
    best: ways.some((way) => way.every((person, work) => person === stood[work])),
    parted: stood.some((person, now) => stood.some((_, work) => been[person]?.[work] === true && alone(person, work) && brings(person, now) < brings(person, work))),
    watched: led.some((works) => works >= 2),
    barren: stood.some((person, work) => brings(person, work) === 0),
  }
}

/** Kept for research. Nobody is judged by any of it. */
function measured(form: Form, log: PullLog, trace: Trace, n: number, points: number, began: number): Record<string, number> {
  return {
    [`pull${n}.changes`]: log.changes,
    [`pull${n}.untried`]: trace.untried,
    [`pull${n}.strongest`]: asStrongestLeaves(form, log.stood ?? []) ? 1 : 0,
    [`pull${n}.points`]: points,
    [`pull${n}.tight`]: trace.tight,
    [`pull${n}.rise`]: log.rise,
    // The clock already runs during the practice, of which nothing is recorded.
    [`pull${n}.placeSeconds`]: round((log.raised ?? 0) - Math.max(log.began, began), 0),
  }
}

/** Whether this is where "the strongest haul first, then the strongest of what is left" can end. */
export function asStrongestLeaves({ can }: Form, posts: readonly number[]): boolean {
  let left = posts.map((_, work) => work)
  while (left.length > 0) {
    const brings = (own: number, work: number): number => can[posts[own] as number]?.[work] ?? 0
    const most = Math.max(...left.flatMap((work) => left.map((own) => brings(own, work))))
    const next = left.find((work) => brings(work, work) === most)
    if (next === undefined) return false
    left = left.filter((work) => work !== next)
  }
  return true
}

function remarks(form: Form, s: State, idle: number): RecordFlag[] {
  const flags: RecordFlag[] = []
  const pulls = form.crews.length
  const done = s.logs.filter((log) => log.ended !== null).length
  if (!over(form, s))
    flags.push(leftEarly(`Left after ${done} of ${pulls} pulls.`, done === 0 ? 'Départ avant la fin de la première levée.' : `Départ après ${done} ${plural(done, 'levée', 'levées', 'fr')} sur ${pulls}.`))
  if (idle > 0)
    flags.push({
      id: 'idle',
      text: { en: `In ${idle} of ${done} pulls hardly any rope was held, so nothing is said about helping there.`, fr: `Lors de ${idle} ${plural(idle, 'levée', 'levées', 'fr')} sur ${done}, presque aucune corde n’a été retenue : rien n’est dit de l’aide apportée là.` },
    })
  if (done === pulls && s.logs.every((log, k) => straight(form, form.crews[k] as Crew, log)))
    flags.push({ id: 'known-answer', text: { en: 'Every crew was led straight to the places where it brings in most, without a single trial.', fr: 'Chaque équipe a été menée tout droit aux places où elle ramène le plus, sans un seul essai.' } })
  return flags
}

/** Whether a crew stood as well as it could after no more changes than it takes to get there. */
function straight(form: Form, crew: Crew, { stood, changes }: PullLog): boolean {
  if (!stood || worth(form, stood) < bestWays(form, crew).most) return false
  const home = atHome(form, crew)
  const met = new Set<number>()
  let rings = 0
  for (const start of home.keys()) {
    if (met.has(start)) continue
    rings++
    for (let work = start; !met.has(work); work = home.indexOf(stood[work] as number)) met.add(work)
  }
  // People who change places in a ring of n need n - 1 changes of two.
  return changes === home.length - rings
}
