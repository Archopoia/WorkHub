import { createRng, type Rng } from '@/core/rng'
import { sealed, type Evidence, type Fact, type Reading, type RecordFlag, type Sealed } from '@/science/evidence'
import { plural, type Text } from '@/i18n/text'
import { toneOf } from '../common'
import type { Band, Deal, Rules, Timed } from '../contract'

/**
 * The cistern: small water engines whose pipes run underground.
 * Levers push water into basins or draw it out; some basins also move by themselves.
 * The player works out what does what, draws it, then brings the water to the marks.
 *
 * Minimal complex systems after Greiff and Funke's MicroDYN, taken out of the laboratory:
 *   next level = own drift and siphons + sum over levers of (effect * notches)
 */

/** Marks on every gauge. */
export const FULL = 24
/** Notches a lever can be moved to either side. */
export const NOTCHES = 2
/** Half-width of the ribbons that mark where the water should stand. */
export const BAND = 1
/** Rounds to bring the water to the ribbons, once the plan is known. */
export const STEER_ROUNDS = 4
/** Water in the reservoir for trying things out. */
export const TRY_ROUNDS = 14

export type EngineKind = 'plain' | 'leak' | 'dense' | 'spring' | 'siphon' | 'twin'

export interface Engine {
  kind: EngineKind
  levers: number
  basins: number
  /** effect[basin][lever]: marks per notch, -1, 0 or 1. */
  effect: number[][]
  /** What a basin does alone: 1 stands still, below 1 leaks, above 1 is fed by a spring. */
  own: number[]
  /** Share of a basin that runs into another one every round. */
  siphon: { from: number; to: number; share: number } | null
  start: number[]
  target: number[]
  /** Lever settings that reach the target: proof that it can be done. */
  proof: number[][]
}

export interface Form {
  /** Worked through together with the keeper, not scored. */
  lesson: Engine
  engines: Engine[]
}

export type Own = 'still' | 'leaks' | 'rises'

/** What the player drew. */
export interface Plan {
  /** pipe[basin][lever]: -1 draws out, 1 fills. */
  pipe: number[][]
  own: Own[]
  joins: Array<{ from: number; to: number }>
}

export interface Round {
  levers: number[]
  before: number[]
  after: number[]
}

export interface EngineLog {
  tries: Round[]
  steering: Round[]
  plan: Plan
  seals: number | null
  /** Seconds at which the engine was first touched, its plan handed in, and its steering ended. */
  began: number
  planned: number | null
  ended: number | null
}

export interface State {
  at: number
  phase: 'try' | 'steer' | 'done'
  level: number[]
  logs: EngineLog[]
}

export type Action =
  | { do: 'ring'; levers: number[] }
  | { do: 'settle' }
  | { do: 'pipe'; basin: number; lever: number; sign: -1 | 0 | 1 }
  | { do: 'own'; basin: number; own: Own }
  | { do: 'join'; from: number; to: number; on: boolean }
  | { do: 'plan'; seals: number }
  | { do: 'next' }

const SHAPES: Record<EngineKind, { levers: number; basins: number; links: number }> = {
  plain: { levers: 3, basins: 2, links: 3 },
  leak: { levers: 3, basins: 2, links: 3 },
  dense: { levers: 3, basins: 3, links: 5 },
  spring: { levers: 3, basins: 3, links: 4 },
  siphon: { levers: 3, basins: 3, links: 4 },
  twin: { levers: 3, basins: 3, links: 5 },
}

const LEAK = 0.72
const SPRING = 1.3
const SIPHON = 0.25

/**
 * Which engines a visit holds, gentlest first, for each set of rules: in the first, basins leak or
 * fill by themselves; in the second, they run into one another.
 */
export const PROGRAMME: ReadonlyArray<Record<Band, readonly EngineKind[]>> = [
  { 1: ['plain', 'leak', 'dense'], 2: ['plain', 'leak', 'dense', 'spring'], 3: ['dense', 'leak', 'spring', 'spring'] },
  { 1: ['plain', 'dense', 'siphon'], 2: ['plain', 'dense', 'siphon', 'siphon'], 3: ['dense', 'siphon', 'siphon', 'twin'] },
]

/** Engines that free play never shows, and what stands there instead. */
const KEPT: Partial<Record<EngineKind, EngineKind>> = { spring: 'leak', twin: 'siphon' }

/** The engines of one visit, in order. */
export function programme({ band, family, free }: Pick<Deal, 'band' | 'family' | 'free'>): EngineKind[] {
  const list = (PROGRAMME[family % PROGRAMME.length] as Record<Band, readonly EngineKind[]>)[band]
  return list.map((kind) => (free ? (KEPT[kind] ?? kind) : kind))
}

/** Rungs of difficulty, by kind. */
export const RUNG: Record<EngineKind, number> = { plain: 1, leak: 2, dense: 3, spring: 4, siphon: 5, twin: 6 }

/** Water after one round. */
export function flow(e: Engine, level: readonly number[], levers: readonly number[]): number[] {
  const next = level.map((x, o) => {
    let v = x * (e.own[o] as number)
    const row = e.effect[o] as number[]
    for (let j = 0; j < e.levers; j++) v += (row[j] as number) * (levers[j] as number)
    return v
  })
  if (e.siphon) {
    const moved = (level[e.siphon.from] as number) * e.siphon.share
    next[e.siphon.from] = (next[e.siphon.from] as number) - moved
    next[e.siphon.to] = (next[e.siphon.to] as number) + moved
  }
  return next.map((v) => Math.round(Math.min(FULL, Math.max(0, v)) * 100) / 100)
}

export function reached(e: Engine, level: readonly number[]): boolean {
  return level.every((v, o) => Math.abs(v - (e.target[o] as number)) <= BAND + 1e-9)
}

/** Every setting of the levers. */
export function settings(levers: number): number[][] {
  let all: number[][] = [[]]
  for (let j = 0; j < levers; j++) all = all.flatMap((s) => Array.from({ length: NOTCHES * 2 + 1 }, (_, n) => [...s, n - NOTCHES]))
  return all
}

/** Total distance to the marks. */
export function gap(e: Engine, level: readonly number[]): number {
  return level.reduce((sum, v, o) => sum + Math.max(0, Math.abs(v - (e.target[o] as number)) - BAND), 0)
}

/** Somebody who knows the pipes but not that the water moves by itself. */
function blindPlayerSucceeds(e: Engine): boolean {
  const still: Engine = { ...e, own: e.own.map(() => 1), siphon: null }
  const all = settings(e.levers)
  let level = e.start
  for (let r = 0; r < STEER_ROUNDS; r++) {
    let best = all[0] as number[]
    let least = Infinity
    for (const u of all) {
      const g = gap(e, flow(still, level, u)) + 0.001 * u.reduce((s, v) => s + Math.abs(v), 0)
      if (g < least) {
        least = g
        best = u
      }
    }
    level = flow(e, level, best)
    if (reached(e, level)) return true
  }
  return false
}

function wire(rng: Rng, levers: number, basins: number, links: number): number[][] {
  for (;;) {
    const cells = rng.shuffle(Array.from({ length: levers * basins }, (_, i) => i)).slice(0, links)
    const effect = Array.from({ length: basins }, () => Array.from({ length: levers }, () => 0))
    for (const c of cells) (effect[Math.floor(c / levers)] as number[])[c % levers] = rng.chance(0.5) ? 1 : -1
    const columns = Array.from({ length: levers }, (_, j) => effect.map((row) => row[j] as number))
    const working = columns.filter((c) => c.some((v) => v !== 0))
    const alike = new Set(working.map((c) => c.join())).size < working.length
    if (effect.every((row) => row.some((v) => v !== 0)) && working.length >= 2 && !alike && effect.flat().some((v) => v < 0) && effect.flat().some((v) => v > 0)) return effect
  }
}

/** Draws an engine that measures what it should: solvable, never by doing nothing, by one stroke, or by overlooking what moves alone. */
export function drawEngine(rng: Rng, kind: EngineKind): Engine {
  const shape = SHAPES[kind]
  const moving = kind !== 'plain' && kind !== 'dense'
  for (;;) {
    const effect = wire(rng, shape.levers, shape.basins, shape.links)
    const own = Array.from({ length: shape.basins }, () => 1)
    let siphon: Engine['siphon'] = null
    const order = rng.shuffle(own.map((_, i) => i))
    if (kind === 'leak' || kind === 'twin') own[order[0] as number] = LEAK
    if (kind === 'spring') own[order[0] as number] = SPRING
    if (kind === 'siphon' || kind === 'twin') siphon = { from: order[1] as number, to: order[kind === 'twin' ? 2 : 0] as number, share: SIPHON }
    const start = own.map((a, o) => (a < 1 || siphon?.from === o ? rng.int(14, 18) : a > 1 ? rng.int(6, 9) : rng.int(8, 15)))
    const base: Engine = { kind, levers: shape.levers, basins: shape.basins, effect, own, siphon, start, target: start.slice(), proof: [] }

    let level = start
    const proof: number[][] = []
    const length = rng.int(3, STEER_ROUNDS)
    let inside = true
    for (let r = 0; r < length && inside; r++) {
      const u = Array.from({ length: shape.levers }, () => rng.int(-NOTCHES, NOTCHES))
      proof.push(u)
      level = flow(base, level, u)
      inside = level.every((v) => v > 2 && v < FULL - 2)
    }
    if (!inside) continue
    const engine: Engine = { ...base, target: level.map((v) => Math.round(v)), proof }
    if (!engine.proof.reduce<{ level: number[]; ok: boolean }>((s, u) => { const l = flow(engine, s.level, u); return { level: l, ok: s.ok || reached(engine, l) } }, { level: start, ok: false }).ok) continue
    if (gap(engine, start) < shape.basins * 1.5) continue

    let idle = start
    let lazy = reached(engine, start)
    for (let r = 0; r < STEER_ROUNDS; r++) {
      idle = flow(engine, idle, Array.from({ length: shape.levers }, () => 0))
      lazy ||= reached(engine, idle)
    }
    if (lazy || settings(shape.levers).some((u) => reached(engine, flow(engine, start, u)))) continue
    if (moving && blindPlayerSucceeds(engine)) continue
    return engine
  }
}

/** The engine worked through with the keeper: two levers, two basins, one of which leaks for all to see. */
function lesson(rng: Rng): Engine {
  const flip = rng.chance(0.5)
  return {
    kind: 'leak',
    levers: 2,
    basins: 2,
    effect: flip ? [[1, 0], [0, -1]] : [[0, 1], [-1, 0]],
    own: [1, LEAK],
    siphon: null,
    start: [8, 18],
    target: [12, 10],
    proof: [],
  }
}

export function blankPlan(e: Engine): Plan {
  return { pipe: Array.from({ length: e.basins }, () => Array.from({ length: e.levers }, () => 0)), own: Array.from({ length: e.basins }, (): Own => 'still'), joins: [] }
}

export function truePlan(e: Engine): Plan {
  return {
    pipe: e.effect.map((row) => row.slice()),
    own: e.own.map((a): Own => (a < 1 ? 'leaks' : a > 1 ? 'rises' : 'still')),
    joins: e.siphon ? [{ from: e.siphon.from, to: e.siphon.to }] : [],
  }
}

/** What a plan got right: pipes found and invented, and the same for what moves by itself. */
export function comparePlans(e: Engine, drawn: Plan): { pipes: number; found: number; invented: number; free: number; hidden: number; hiddenFound: number; hiddenInvented: number; exact: boolean } {
  const truth = truePlan(e)
  let pipes = 0
  let found = 0
  let invented = 0
  let free = 0
  truth.pipe.forEach((row, o) =>
    row.forEach((v, j) => {
      const d = drawn.pipe[o]?.[j] ?? 0
      if (v !== 0) pipes++
      else free++
      if (v !== 0 && d === v) found++
      else if (d !== 0) invented++
    }),
  )
  let hidden = 0
  let hiddenFound = 0
  let hiddenInvented = 0
  truth.own.forEach((own, o) => {
    const d = drawn.own[o] ?? 'still'
    if (own !== 'still') hidden++
    if (own !== 'still' && d === own) hiddenFound++
    else if (d !== 'still') hiddenInvented++
  })
  for (const j of truth.joins) {
    hidden++
    if (drawn.joins.some((d) => d.from === j.from && d.to === j.to)) hiddenFound++
  }
  hiddenInvented += drawn.joins.filter((d) => !truth.joins.some((j) => j.from === d.from && j.to === d.to)).length
  return { pipes, found, invented, free, hidden, hiddenFound, hiddenInvented, exact: found === pipes && invented === 0 && hiddenFound === hidden && hiddenInvented === 0 }
}

/** Rounds from which something can be learned about one lever alone. */
export function isolated(levers: readonly number[]): number | null {
  let one = -1
  for (let j = 0; j < levers.length; j++) {
    if (levers[j] === 0) continue
    if (one >= 0) return null
    one = j
  }
  return one >= 0 ? one : null
}

function freshLog(e: Engine, t: number): EngineLog {
  return { tries: [], steering: [], plan: blankPlan(e), seals: null, began: t, planned: null, ended: null }
}

function withLog(s: State, change: (log: EngineLog) => EngineLog): State {
  const logs = s.logs.slice()
  logs[s.at] = change(logs[s.at] as EngineLog)
  return { ...s, logs }
}

export const rules: Rules<Form, State, Action> = {
  deal: (deal: Deal): Form => {
    const rng = createRng(deal.seed).fork('cistern')
    return { lesson: lesson(rng.fork('lesson')), engines: programme(deal).map((kind, i) => drawEngine(rng.fork(i), kind)) }
  },

  begin: (form) => {
    const first = form.engines[0] as Engine
    return { at: 0, phase: 'try', level: first.start.slice(), logs: [freshLog(first, 0)] }
  },

  act: (form, s, a, t) => {
    const e = form.engines[s.at]
    const log = s.logs[s.at]
    if (!e || !log || s.phase === 'done') return s
    switch (a.do) {
      case 'ring': {
        const legal = a.levers.length === e.levers && a.levers.every((u) => Number.isInteger(u) && Math.abs(u) <= NOTCHES)
        if (!legal) return s
        const round: Round = { levers: a.levers.slice(), before: s.level, after: flow(e, s.level, a.levers) }
        if (s.phase === 'try') {
          if (log.tries.length >= TRY_ROUNDS) return s
          return { ...withLog(s, (l) => ({ ...l, tries: [...l.tries, round] })), level: round.after }
        }
        if (log.steering.length >= STEER_ROUNDS || log.ended !== null) return s
        const over = reached(e, round.after) || log.steering.length + 1 === STEER_ROUNDS
        return { ...withLog(s, (l) => ({ ...l, steering: [...l.steering, round], ended: over ? t : null })), level: round.after }
      }
      case 'settle':
        return s.phase === 'try' ? { ...s, level: e.start.slice() } : s
      case 'pipe': {
        if (s.phase !== 'try' || !(a.basin in e.effect) || a.lever < 0 || a.lever >= e.levers || log.plan.pipe[a.basin]?.[a.lever] === a.sign) return s
        return withLog(s, (l) => ({ ...l, plan: { ...l.plan, pipe: l.plan.pipe.map((row, o) => (o === a.basin ? row.map((v, j) => (j === a.lever ? a.sign : v)) : row)) } }))
      }
      case 'own':
        if (s.phase !== 'try' || a.basin < 0 || a.basin >= e.basins || log.plan.own[a.basin] === a.own) return s
        return withLog(s, (l) => ({ ...l, plan: { ...l.plan, own: l.plan.own.map((v, o) => (o === a.basin ? a.own : v)) } }))
      case 'join': {
        const there = log.plan.joins.some((j) => j.from === a.from && j.to === a.to)
        if (s.phase !== 'try' || a.from === a.to || a.from < 0 || a.to < 0 || a.from >= e.basins || a.to >= e.basins || there === a.on) return s
        const others = log.plan.joins.filter((j) => j.from !== a.from || j.to !== a.to)
        return withLog(s, (l) => ({ ...l, plan: { ...l.plan, joins: a.on ? [...others, { from: a.from, to: a.to }] : others } }))
      }
      case 'plan':
        if (s.phase !== 'try') return s
        return { ...withLog(s, (l) => ({ ...l, seals: a.seals, planned: t })), phase: 'steer', level: e.start.slice() }
      case 'next': {
        if (s.phase !== 'steer' || log.ended === null) return s
        const next = form.engines[s.at + 1]
        if (!next) return { ...s, at: s.at + 1, phase: 'done' }
        return { at: s.at + 1, phase: 'try', level: next.start.slice(), logs: [...s.logs, freshLog(next, t)] }
      }
    }
  },

  over: (_form, s) => s.phase === 'done',

  progress: (form, s) => Math.min(1, (s.at + (s.phase === 'steer' ? 0.7 : 0)) / form.engines.length),

  read: (form, record) => readRecord(form, record),
}

/** Share of the way covered to the marks, full only when the water stands between the ribbons. */
function closeness(e: Engine, log: EngineLog): number {
  const end = log.steering.at(-1)?.after ?? e.start
  let sum = 0
  e.target.forEach((target, o) => {
    const left = Math.abs((end[o] as number) - target)
    const first = Math.abs((e.start[o] as number) - target)
    sum += left <= BAND + 1e-9 ? 1 : first <= BAND ? 0 : 0.6 * Math.max(0, 1 - left / first)
  })
  return sum / e.basins
}

function readRecord(form: Form, record: readonly Timed<Action>[]): Reading {
  let s = rules.begin(form)
  for (const { t, a } of record) s = rules.act(form, s, a, t)

  const evidence: Evidence[] = []
  const measures: Record<string, number> = {}
  const seals: Sealed[] = []
  const flags: RecordFlag[] = []
  let pipes = 0
  let found = 0
  let invented = 0
  let hidden = 0
  let hiddenFound = 0
  let steered = 0
  let onMark = 0
  let clean = 0
  let planned = 0
  let lucky = 0
  let rushed = 0

  s.logs.forEach((log, i) => {
    const e = form.engines[i] as Engine
    const key = `engine${i + 1}`
    const kept = e.kind in KEPT
    const known = new Set(log.tries.map((r) => isolated(r.levers)).filter((j) => j !== null))
    const isolating = known.size / e.levers
    const still = log.tries.some((r) => r.levers.every((u) => u === 0))
    measures[`${key}.tries`] = log.tries.length
    measures[`${key}.isolated`] = isolating
    measures[`${key}.waited`] = still ? 1 : 0
    if (log.tries.length > 0) {
      evidence.push({ observable: 'cistern.isolate', episode: i, level: 1, hits: known.size, of: e.levers })
      if (e.own.some((a) => a !== 1) || e.siphon) evidence.push({ observable: 'cistern.wait', episode: i, level: 1, hits: still ? 1 : 0, of: 1 })
    }
    if (log.planned === null) return
    planned++
    const c = comparePlans(e, log.plan)
    const quality = Math.max(0, c.found / c.pipes - Math.min(1, (c.invented + (c.hidden === 0 ? c.hiddenInvented : 0)) / Math.max(1, c.free)))
    evidence.push({ observable: 'cistern.pipes', episode: i, level: RUNG[e.kind], hits: Math.round(quality * 300) / 100, of: 3, kept })
    if (c.hidden > 0) {
      const right = Math.max(0, c.hiddenFound - 0.5 * c.hiddenInvented) / c.hidden
      evidence.push({ observable: 'cistern.drift', episode: i, level: RUNG[e.kind], hits: Math.round(right * 100) / 100, of: 1, kept })
    }
    if (log.seals !== null) seals.push(sealed(log.seals, c.exact))
    measures[`${key}.plan`] = quality
    measures[`${key}.exact`] = c.exact ? 1 : 0
    measures[`${key}.trySeconds`] = Math.round(log.planned - log.began)
    pipes += c.pipes
    found += c.found
    invented += c.invented + c.hiddenInvented
    hidden += c.hidden
    hiddenFound += c.hiddenFound
    if (isolating === 1) clean++
    if (c.exact && isolating < 0.5 && e.kind !== 'plain') lucky++
    if (log.tries.length < 3 && log.planned - log.began < 25) rushed++
    if (log.ended === null) return
    steered++
    const share = closeness(e, log)
    const there = reached(e, log.steering.at(-1)?.after ?? e.start)
    if (there) onMark++
    evidence.push({ observable: 'cistern.steer', episode: i, level: RUNG[e.kind], hits: Math.round(share * 200) / 100, of: 2, kept })
    measures[`${key}.steer`] = share
    measures[`${key}.steerRounds`] = log.steering.length
  })

  if (s.phase !== 'done') flags.push({ id: 'left-early', text: { en: `Left after ${planned} of ${form.engines.length} engines.`, fr: `Départ après ${planned} machine${planned > 1 ? 's' : ''} sur ${form.engines.length}.` } })
  if (planned > 0 && rushed / planned > 0.5) flags.push({ id: 'too-fast', text: { en: 'Most plans were drawn after fewer than three tries, within seconds.', fr: 'La plupart des plans ont été dessinés après moins de trois essais, en quelques secondes.' } })
  if (lucky >= 2) flags.push({ id: 'known-answer', text: { en: 'Two or more plans were exactly right without the tests that would show it.', fr: 'Au moins deux plans étaient exacts sans les essais qui permettent de le savoir.' } })

  return { evidence, facts: tell({ pipes, found, invented, hidden, hiddenFound, steered, onMark, clean, planned }), flags, sealed: seals, measures }
}

interface Tally {
  pipes: number
  found: number
  invented: number
  hidden: number
  hiddenFound: number
  steered: number
  onMark: number
  clean: number
  planned: number
}

function tell(t: Tally): Fact[] {
  const facts: Fact[] = []
  if (t.planned === 0) return facts
  const extra: Text =
    t.invented === 0
      ? { en: 'and drew none that was not there', fr: 'sans en dessiner de trop' }
      : { en: `and drew ${t.invented} that ${plural(t.invented, 'was', 'were')} not there`, fr: `et ${t.invented} en trop` }
  facts.push({
    id: 'cistern.pipes',
    facet: 'cause',
    text: { en: `Found ${t.found} of the ${t.pipes} hidden pipes of an unknown engine, ${extra.en}.`, fr: `A trouvé ${t.found} des ${t.pipes} conduites cachées d’une machine inconnue, ${extra.fr}.` },
    tone: toneOf(t.found / t.pipes - t.invented / (t.pipes + 4)),
  })
  facts.push({
    id: 'cistern.isolate',
    facet: 'cause',
    text: { en: `Tried every lever on its own on ${t.clean} of ${t.planned} engines.`, fr: `A essayé chaque levier séparément sur ${t.clean} machine${t.clean > 1 ? 's' : ''} sur ${t.planned}.` },
    tone: 'plain',
  })
  if (t.hidden > 0)
    facts.push({
      id: 'cistern.drift',
      facet: 'systems',
      text: { en: `Noticed ${t.hiddenFound} of ${t.hidden} things the water did by itself (leaks, springs, siphons).`, fr: `A remarqué ${t.hiddenFound} des ${t.hidden} mouvements que l’eau faisait seule (fuites, sources, siphons).` },
      tone: toneOf(t.hiddenFound / t.hidden),
    })
  if (t.steered > 0)
    facts.push({
      id: 'cistern.steer',
      facet: 'systems',
      text: { en: `With the plan in hand, brought ${t.onMark} of ${t.steered} engines exactly to the marks within ${STEER_ROUNDS} rounds.`, fr: `Plan en main, a amené ${t.onMark} machine${t.onMark > 1 ? 's' : ''} sur ${t.steered} exactement aux repères en ${STEER_ROUNDS} coups au plus.` },
      tone: toneOf(t.onMark / t.steered),
    })
  return facts
}
