import { createRng } from '@/core/rng'
import { plural } from '@/i18n/text'
import type { Evidence, Reading, RecordFlag } from '@/science/evidence'
import { count, leftEarly, median, round } from '../common'
import type { Timed } from '../contract'
import { actOn, arrive, BEAT, isDone, isUp, type Action, type Camp, type Hat, type Part, type State } from './camp'
import { costs, NEARLY, RUN, share, STAKE, WALK, worth, type Choice, type Open, type Sight } from './cost'
import type { Form } from './dealing'
import { metres } from './layout'
import { levelOf } from './observables'
import { tell, type Seen, type Weighed } from './telling'
import { bestOf, play, sightOf, steady } from './ways'

/** Metres a second for whoever has walked too few ways in a part to have a pace of their own. */
const USUAL = 4.7
const LEAST_WAYS = 3
/** Seconds a hand needs to finish what it is doing. Only after that does going on with a hat mean staying with it. */
const FINISHING = 1.5
/** Chances a part is worth, and choices that count without which it says nothing, for each set of rules. */
const WORTH = { raised: { of: 4, least: 3 }, climbing: { of: 2, least: 2 } } as const
/** Parts played by drawing lots, whose mean is the zero of what was kept. */
const LOTS = 20
/** Seconds in which nobody can have looked at ten hats, let alone hauled them down. Only on paper can one be that quick. */
const RUSHED = 20

/** A hat came up while a loop was in hand, and it was either finished or let go. */
interface Turn {
  sight: Sight
  left: boolean
}

/** What the record tells about one part. */
interface Log {
  choices: Choice[]
  turns: Turn[]
  /** Metres a second on each way. */
  paces: number[]
  began: number
  /** Null if it was left before its end. */
  ended: number | null
}

/** Follows one part and notes what somebody could see whenever they chose. */
class Follower {
  readonly log: Log
  /** When the last gust came. */
  private gust: number
  /** Since when hands are free, and what there was to choose from then and after every gust since. */
  private since = 0
  private looks: { t: number; sight: Sight }[] = []
  /** Taken, but nothing hauled yet: a rope that is only touched is no choice. */
  private waiting: Choice | null = null
  private last: number | null = null
  private turn: { t: number; sight: Sight } | null = null

  constructor(
    private readonly part: Part,
    t: number,
  ) {
    this.gust = t
    this.log = { choices: [], turns: [], paces: [], began: t, ended: null }
  }

  hear({ t, a }: Timed<Action>, before: Camp, after: Camp): void {
    switch (a.do) {
      case 'start':
        this.free(t, after)
        break
      case 'take':
        this.settle(true)
        if (before.hands !== null) this.free(t, before)
        this.take(t, a.hat, a.pace, before)
        break
      case 'halt':
        if (this.waiting) this.log.choices.push(this.waiting)
        this.waiting = null
        this.last = before.hands
        if (this.turn && t - this.turn.t >= FINISHING) this.settle(false)
        this.comesUp(t, before, after)
        if (after.hands === null) this.free(t, after)
        break
      case 'leave':
        this.waiting = null
        this.settle(true)
        this.free(t, after)
        break
      case 'gust':
        this.gust = t
        this.comesUp(t, before, after)
        if (after.hands === null) this.looks.push({ t, sight: this.look(t, after) })
    }
    if (isDone(after)) this.log.ended = t
  }

  private look(t: number, c: Camp): Sight {
    return sightOf(this.part, c, null, c.wind ? (t - this.gust) / BEAT : 0)
  }

  private free(t: number, c: Camp): void {
    this.turn = null
    this.since = t
    this.looks = [{ t, sight: this.look(t, c) }]
  }

  /** A choice is made when the feet set off, among what was up then. */
  private take(t: number, hat: number, pace: number | null, c: Camp): void {
    if (pace) this.log.paces.push(pace)
    const off = pace ? Math.max(this.since, t - metres(c.here, hat, c.halts[hat] as number) / pace) : t
    const has = ({ sight }: { sight: Sight }): boolean => sight.open.some((x) => x.hat === hat)
    const then = this.looks.findLast((look) => look.t <= off) ?? this.looks[0]
    // A hat that came up on the way was chosen at that moment and not before.
    const seen = then && has(then) ? { ...then.sight, gone: Math.min(NEARLY, then.sight.gone + (c.wind ? (off - then.t) / BEAT : 0)) } : this.looks.find(has)?.sight
    this.waiting = seen && seen.open.length > 1 && hat !== this.last ? { ...seen, chosen: hat } : null
  }

  private comesUp(t: number, before: Camp, after: Camp): void {
    if (after.hands === null) return
    const isNew = ({ at }: Hat, hat: number): boolean => at > before.jolts && isUp(this.part, after, hat)
    if (this.part.hats.some(isNew)) this.turn = { t, sight: { ...this.look(t, after), hands: after.hands } }
  }

  private settle(left: boolean): void {
    if (this.turn) this.log.turns.push({ sight: this.turn.sight, left })
    this.turn = null
  }
}

/** Plays a record again, part by part. */
function follow(form: Form, record: readonly Timed<Action>[]): { logs: Log[]; end: State } {
  const logs: Log[] = []
  let s = arrive(form.parts)
  let follower: Follower | null = null
  for (const { t, a } of record) {
    const next = actOn(form.parts, s, a)
    if (next === s) continue
    if (a.do === 'start') {
      follower = new Follower(form.parts[s.at] as Part, t)
      logs.push(follower.log)
    }
    follower?.hear({ t, a }, s.camps[s.at] as Camp, next.camps[s.at] as Camp)
    s = next
  }
  return { logs, end: s }
}

/** Whether staying with the hat in hand or leaving it was the better, where it made a difference. */
function wasBetter({ sight, left }: Turn, pace: number | null): boolean | null {
  const held = sight.open.findIndex((x) => x.hat === sight.hands)
  const hat = sight.open[held] as Open
  // The last halt takes less time than any way.
  if (hat.halts < 2) return null
  const all = costs(sight, pace)
  const gain = (all[held] as number) - Math.min(...all.filter((_, j) => j !== held))
  return Math.abs(gain) < (hat.joints === null ? STAKE.raised : STAKE.climbing) ? null : gain > 0 === left
}

/** Where the loss of a whole part lies between drawing lots, 0, and the best that can be done at the same pace, 1. */
function kept(part: Part, { wind, lost }: Camp, pace: number | null): number | null {
  const rng = createRng(JSON.stringify(part.hats))
  const loss = (choose: (sight: Sight) => number): number => play(part, wind === true, steady(choose, pace ?? RUN)).lost
  const lots = Array.from({ length: LOTS }, () => loss((sight) => rng.pick(sight.open).hat)).reduce((a, b) => a + b, 0) / LOTS
  const best = loss((sight) => bestOf(sight, pace))
  return lots > best ? Math.min(1, Math.max(0, (lots - lost) / (lots - best))) : null
}

/** What a part that was played to its end says. */
interface Told {
  evidence: Evidence[]
  measures: Record<string, number>
  /** Null if too few choices counted. */
  seen: Seen | null
}

function readPart({ climbing, parts }: Form, i: number, { choices, turns, paces, began, ended }: Log, camp: Camp): Told {
  const part = parts[i] as Part
  const wind = camp.wind === true
  const { of, least } = climbing ? WORTH.climbing : WORTH.raised
  const pace = !wind ? null : paces.length < LEAST_WAYS ? USUAL : Math.min(RUN, Math.max(WALK, median(paces)))
  const weighed = choices.flatMap((c): Weighed[] => {
    const w = worth(c, pace)
    return w ? [{ ...c, ...w }] : []
  })
  const name = `part${i + 1}`
  const measures = { [`${name}.seconds`]: round((ended ?? began) - began, 1), [`${name}.lost`]: camp.lost, [`${name}.choices`]: weighed.length, ...(pace === null ? {} : { [`${name}.pace`]: round(pace) }) }
  if (weighed.length < least) return { evidence: [], measures, seen: null }

  const about = { episode: i, level: levelOf(climbing, part.kind), ...(part.kind === 'flurry' ? { kept: true } : {}) }
  const evidence: Evidence[] = [{ observable: wind ? 'storm.wind' : 'storm.before', ...about, hits: round(of * share(weighed)), of, ...(i === 0 ? { moments: ['first'] } : {}) }]
  const stood = turns.map((turn) => wasBetter(turn, pace)).filter((x) => x !== null)
  if (stood.length > 0) evidence.push({ observable: 'storm.turn', ...about, ...stood.reduce(count, { hits: 0, of: 0 }) })
  const whole = kept(part, camp, pace)
  if (whole !== null) evidence.push({ observable: 'storm.kept', ...about, hits: round(whole), of: 1 })
  return { evidence, measures, seen: { part, wind, choices: weighed } }
}

/** Turns a record into what was counted. A part that was not played to its end is left out. */
export function read(form: Form, record: readonly Timed<Action>[]): Reading {
  const { logs, end } = follow(form, record)
  const told = logs.flatMap((log, i) => (log.ended === null ? [] : [readPart(form, i, log, end.camps[i] as Camp)]))
  const seen = told.flatMap((x) => x.seen ?? [])
  return { evidence: told.flatMap((x) => x.evidence), facts: tell(seen), flags: flagsOf(form, logs, told.length - seen.length), commitments: [], measures: Object.assign({}, ...told.map((x) => x.measures)) as Record<string, number> }
}

function flagsOf({ parts }: Form, logs: readonly Log[], idle: number): RecordFlag[] {
  const all = parts.length
  const done = logs.filter((log) => log.ended !== null)
  const flags: RecordFlag[] = done.length === all ? [] : [leftEarly(`Left after ${done.length} of ${all} parts.`, `Départ après ${done.length} ${plural(done.length, 'partie', 'parties', 'fr')} sur ${all}.`)]
  if (idle > 0) flags.push({ id: 'idle', text: { en: `In ${idle} of ${all} parts too few hats were brought down for anything to be counted.`, fr: `Dans ${idle} ${plural(idle, 'partie', 'parties', 'fr')} sur ${all}, trop peu de chapeaux ont été ramenés pour que quelque chose puisse être compté.` } })
  const rushed = done.filter((log) => (log.ended ?? 0) - log.began < RUSHED).length
  if (rushed > 0) flags.push({ id: 'too-fast', text: { en: `${rushed} of ${all} parts, with ten hats each, took less than ${RUSHED} seconds.`, fr: `${rushed} ${plural(rushed, 'partie', 'parties', 'fr')} sur ${all}, de dix chapeaux chacune, en moins de ${RUSHED} secondes.` } })
  return flags
}
