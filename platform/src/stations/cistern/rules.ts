import { createRng, type Rng } from '@/core/rng'
import type { Evidence, Fact, Reading, RecordFlag } from '@/science/evidence'
import { plural, type Text } from '@/i18n/text'
import { toneOf } from '../common'
import type { Band, Deal, Rules, Timed } from '../contract'

/**
 * The cistern: a hanging garden of stepped pools, fed through gates by pipes that lie under the sand.
 * One stroke of the pump sends water through every gate that stands open; some pools also change by
 * themselves. The player finds out what feeds what, shows it with ropes, a sapling and a fish, has the
 * pipes dug up, and then brings the water to the step where the turtles wait.
 *
 * Minimal complex systems after Greiff and Funke's MicroDYN, in whole steps of water:
 *   next level = level + own movement + sum over open gates of their notches
 */

/** Steps of every pool. Its level is the number of steps under water. */
export const STEPS = 8
/** How far the rope of a gate can be hauled. */
export const NOTCHES = 2
/** Strokes to bring the water to the turtles, once the pipes lie open. */
export const STEER_STROKES = 4
/** Strokes the tower holds for trying things out. */
export const TRY_STROKES = 14

export type TerraceKind = 'plain' | 'leak' | 'dense' | 'spring' | 'siphon' | 'knot'

export interface Terrace {
  kind: TerraceKind
  gates: number
  pools: number
  /** pipe[pool][gate]: whether a pipe runs there. */
  pipe: boolean[][]
  /** What a pool does by itself at every stroke: -1 seeps away, 1 is fed by a spring of its own. */
  own: number[]
  /** At every stroke one step of water runs over from one pool into another. */
  siphon: { from: number; to: number } | null
  /** Where the water stands before anybody touches anything. */
  rest: number[]
  /** The step on which the turtles of each pool wait. */
  wish: number[]
  /** Gate settings that bring the water there: proof that it can be done. */
  proof: number[][]
}

export interface Form {
  /** Pools of this garden may run into one another, so ropes can also be led from pool to pool. */
  siphons: boolean
  /** Worked through together with the keeper, not scored. */
  lesson: Terrace
  terraces: Terrace[]
}

/** What the player marked in the garden. */
export interface Plan {
  /** pipe[pool][gate]: a rope leads there. */
  pipe: boolean[][]
  /** Pool that loses water by itself: the sapling was planted there, where the ground is damp. */
  seeps: number | null
  /** Pool that fills by itself: the fish was put there, where fresh water wells up. */
  wells: number | null
  /** Ropes from pool to pool. */
  joins: Array<{ from: number; to: number }>
}

export interface Stroke {
  gates: number[]
  before: number[]
  after: number[]
}

export interface TerraceLog {
  tries: Stroke[]
  steering: Stroke[]
  plan: Plan
  /** Seconds at which the terrace was reached, its pipes were dug up, and its steering ended. */
  began: number
  dug: number | null
  ended: number | null
}

export interface State {
  at: number
  phase: 'try' | 'steer'
  level: number[]
  logs: TerraceLog[]
}

export type Action =
  | { do: 'stroke'; gates: number[] }
  | { do: 'pipe'; pool: number; gate: number; on: boolean }
  | { do: 'mark'; what: 'seeps' | 'wells'; pool: number | null }
  | { do: 'join'; from: number; to: number; on: boolean }
  | { do: 'dig' }
  | { do: 'climb' }

const SHAPES: Record<TerraceKind, { pools: number; links: number }> = {
  plain: { pools: 2, links: 3 },
  leak: { pools: 2, links: 3 },
  dense: { pools: 3, links: 5 },
  spring: { pools: 3, links: 4 },
  siphon: { pools: 3, links: 4 },
  knot: { pools: 3, links: 5 },
}
const GATES = 3

/**
 * Which terraces a visit holds, gentlest first, for each set of rules: in the first, pools seep away
 * or fill by themselves; in the second, they run into one another.
 */
export const PROGRAMME: ReadonlyArray<Record<Band, readonly TerraceKind[]>> = [
  { 1: ['plain', 'leak', 'dense'], 2: ['leak', 'dense', 'spring'], 3: ['leak', 'spring', 'spring'] },
  { 1: ['plain', 'dense', 'siphon'], 2: ['dense', 'siphon', 'siphon'], 3: ['siphon', 'siphon', 'knot'] },
]

/** Terraces that free play never shows, and what stands there instead. */
const KEPT: Partial<Record<TerraceKind, TerraceKind>> = { spring: 'leak', knot: 'siphon' }

/** The terraces of one visit, in order. */
export function programme({ band, family, free }: Pick<Deal, 'band' | 'family' | 'free'>): TerraceKind[] {
  const list = (PROGRAMME[family % PROGRAMME.length] as Record<Band, readonly TerraceKind[]>)[band]
  return list.map((kind) => (free ? (KEPT[kind] ?? kind) : kind))
}

/** Rungs of difficulty, by kind. */
export const RUNG: Record<TerraceKind, number> = { plain: 1, leak: 2, dense: 3, spring: 4, siphon: 5, knot: 6 }

/** Water after one stroke, before anything spills over the brim. */
export function pour(t: Terrace, level: readonly number[], gates: readonly number[]): number[] {
  const next = level.map((v, o) => {
    let sum = v + (t.own[o] as number)
    const row = t.pipe[o] as boolean[]
    for (let j = 0; j < t.gates; j++) if (row[j]) sum += gates[j] as number
    return sum
  })
  if (t.siphon && (level[t.siphon.from] as number) > 0) {
    next[t.siphon.from] = (next[t.siphon.from] as number) - 1
    next[t.siphon.to] = (next[t.siphon.to] as number) + 1
  }
  return next.map((v) => Math.max(0, v))
}

/** While things are tried out, a pool that runs over is drunk down to its old waterline by the stone eel at its brim. */
export function tried(t: Terrace, level: readonly number[], gates: readonly number[]): number[] {
  return pour(t, level, gates).map((v, o) => (v > STEPS ? (t.rest[o] as number) : v))
}

/** While the water is brought to the turtles, what runs over is lost. */
export function steered(t: Terrace, level: readonly number[], gates: readonly number[]): number[] {
  return pour(t, level, gates).map((v) => Math.min(STEPS, v))
}

export function reached(t: Terrace, level: readonly number[]): boolean {
  return level.every((v, o) => v === t.wish[o])
}

/** Every pool within one step of its turtles. */
export function near(t: Terrace, level: readonly number[]): boolean {
  return level.every((v, o) => Math.abs(v - (t.wish[o] as number)) <= 1)
}

/** Steps missing or too many, over all pools. */
export function gap(t: Terrace, level: readonly number[]): number {
  return level.reduce((sum, v, o) => sum + Math.abs(v - (t.wish[o] as number)), 0)
}

/** Every setting of the gates. */
export function settings(gates: number): number[][] {
  let all: number[][] = [[]]
  for (let j = 0; j < gates; j++) all = all.flatMap((s) => Array.from({ length: NOTCHES + 1 }, (_, n) => [...s, n]))
  return all
}

export const shut = (gates: number): number[] => Array.from({ length: gates }, () => 0)

/** The same terrace as somebody sees it who overlooks what the water does by itself. */
export function still(t: Terrace): Terrace {
  return { ...t, own: t.own.map(() => 0), siphon: null }
}

/** Best next setting for somebody with a certain picture of the terrace who corrects from stroke to stroke. */
function greedy(picture: Terrace, level: readonly number[]): number[] {
  let best = shut(picture.gates)
  let least = Infinity
  for (const u of settings(picture.gates)) {
    const g = gap(picture, steered(picture, level, u)) + 0.001 * u.reduce((s, v) => s + v, 0)
    if (g < least) {
      least = g
      best = u
    }
  }
  return best
}

function reachedBy(t: Terrace, choose: (level: readonly number[]) => number[]): boolean {
  let level: number[] = t.rest
  for (let r = 0; r < STEER_STROKES; r++) {
    level = steered(t, level, choose(level))
    if (reached(t, level)) return true
  }
  return false
}

/** All levels that can be reached without wetting a step too many, each with the shortest way there. */
function reachable(t: Terrace, strokes: number): Map<string, { level: number[]; way: number[][] }> {
  const found = new Map([[t.rest.join(), { level: t.rest, way: [] as number[][] }]])
  let edge = [...found.values()]
  const all = settings(t.gates)
  for (let r = 0; r < strokes; r++) {
    const next: typeof edge = []
    for (const { level, way } of edge) {
      for (const u of all) {
        const after = pour(t, level, u)
        const key = after.join()
        if (found.has(key) || after.some((v) => v > STEPS)) continue
        const entry = { level: after, way: [...way, u] }
        found.set(key, entry)
        next.push(entry)
      }
    }
    edge = next
  }
  return found
}

function wire(rng: Rng, gates: number, pools: number, links: number): boolean[][] {
  for (;;) {
    const cells = new Set(rng.shuffle(Array.from({ length: gates * pools }, (_, i) => i)).slice(0, links))
    const pipe = Array.from({ length: pools }, (_, o) => Array.from({ length: gates }, (_, j) => cells.has(o * gates + j)))
    const columns = Array.from({ length: gates }, (_, j) => pipe.map((row) => (row[j] ? 1 : 0)).join(''))
    const working = columns.filter((c) => c.includes('1'))
    if (pipe.every((row) => row.some(Boolean)) && working.length >= 2 && new Set(working).size === working.length) return pipe
  }
}

/** Draws a terrace that measures what it should: solvable, never by waiting, by one stroke, or by overlooking what moves alone. */
export function drawTerrace(rng: Rng, kind: TerraceKind): Terrace {
  const { pools, links } = SHAPES[kind]
  const moving = kind !== 'plain' && kind !== 'dense'
  for (;;) {
    const pipe = wire(rng, GATES, pools, links)
    const own = Array.from({ length: pools }, () => 0)
    const order = rng.shuffle(own.map((_, i) => i))
    if (kind === 'leak') own[order[0] as number] = -1
    if (kind === 'spring') own[order[0] as number] = 1
    const siphon = kind === 'siphon' || kind === 'knot' ? { from: order[0] as number, to: order[1] as number } : null
    const rest = own.map((a, o) => (a < 0 || siphon?.from === o ? rng.int(4, 5) : a > 0 || siphon?.to === o ? rng.int(1, 2) : rng.int(2, 3)))
    const bare: Terrace = { kind, gates: GATES, pools, pipe, own, siphon, rest, wish: rest, proof: [] }
    const ways = rng.shuffle([...reachable(bare, 3).values()].filter(({ level, way }) => way.length >= 2 && level.every((v) => v >= 1 && v < STEPS)))
    for (const { level, way } of ways.slice(0, 40)) {
      const t: Terrace = { ...bare, wish: level, proof: way }
      if (t.wish.filter((v, o) => v !== t.rest[o]).length < 2) continue
      let idle: number[] = t.rest
      let lazy = near(t, idle)
      for (let r = 0; r < STEER_STROKES; r++) {
        idle = steered(t, idle, shut(GATES))
        lazy ||= near(t, idle)
      }
      if (lazy) continue
      if (moving && reachedBy(t, (l) => greedy(still(t), l))) continue
      return t
    }
  }
}

/** The terrace worked through with the keeper: every kind of thing the garden can do, one of each, plain to see. */
function lesson(rng: Rng, siphons: boolean): Terrace {
  const [a, b, c] = rng.shuffle([0, 1, 2]) as [number, number, number]
  const own = [0, 0, 0]
  if (!siphons) {
    own[a] = -1
    own[b] = 1
  }
  const rest = [3, 3, 3]
  rest[a] = 5
  rest[b] = 1
  const pipe = [0, 1, 2].map((o) => [o === c, o === a])
  const base: Terrace = { kind: siphons ? 'siphon' : 'leak', gates: 2, pools: 3, pipe, own, siphon: siphons ? { from: a, to: b } : null, rest, wish: rest, proof: [] }
  const proof = [[2, 0], [1, 1]]
  return { ...base, wish: proof.reduce((level, u) => pour(base, level, u), rest), proof }
}

export function blankPlan(t: Terrace): Plan {
  return { pipe: Array.from({ length: t.pools }, () => Array.from({ length: t.gates }, () => false)), seeps: null, wells: null, joins: [] }
}

export function truePlan(t: Terrace): Plan {
  const seeps = t.own.indexOf(-1)
  const wells = t.own.indexOf(1)
  return { pipe: t.pipe.map((row) => row.slice()), seeps: seeps < 0 ? null : seeps, wells: wells < 0 ? null : wells, joins: t.siphon ? [{ ...t.siphon }] : [] }
}

/** Two pools joined, whichever way round the rope was led: the water itself shows which way it runs. */
export function samePair(a: { from: number; to: number }, b: { from: number; to: number }): boolean {
  return (a.from === b.from && a.to === b.to) || (a.from === b.to && a.to === b.from)
}

/** What a plan got right: pipes found and invented, and the same for what the water does by itself. */
export function comparePlans(t: Terrace, plan: Plan): { pipes: number; found: number; invented: number; free: number; hidden: number; hiddenFound: number; hiddenInvented: number; exact: boolean } {
  const truth = truePlan(t)
  const sum = { pipes: 0, found: 0, invented: 0, free: 0, hidden: 0, hiddenFound: 0, hiddenInvented: 0 }
  truth.pipe.forEach((row, o) =>
    row.forEach((there, j) => {
      const drawn = plan.pipe[o]?.[j] ?? false
      sum[there ? 'pipes' : 'free']++
      if (drawn) sum[there ? 'found' : 'invented']++
    }),
  )
  for (const what of ['seeps', 'wells'] as const) {
    if (truth[what] !== null) sum.hidden++
    if (plan[what] !== null) sum[plan[what] === truth[what] ? 'hiddenFound' : 'hiddenInvented']++
  }
  for (const j of truth.joins) {
    sum.hidden++
    if (plan.joins.some((p) => samePair(p, j))) sum.hiddenFound++
  }
  sum.hiddenInvented += plan.joins.filter((p) => !truth.joins.some((j) => samePair(p, j))).length
  return { ...sum, exact: sum.found === sum.pipes && sum.invented === 0 && sum.hiddenFound === sum.hidden && sum.hiddenInvented === 0 }
}

/** The gate of a stroke that tells something about one gate alone. */
export function isolated(gates: readonly number[]): number | null {
  const open = gates.flatMap((u, j) => (u > 0 ? [j] : []))
  return open.length === 1 ? (open[0] as number) : null
}

function freshLog(t: Terrace, began: number): TerraceLog {
  return { tries: [], steering: [], plan: blankPlan(t), began, dug: null, ended: null }
}

function withLog(s: State, change: (log: TerraceLog) => TerraceLog): State {
  const logs = s.logs.slice()
  logs[s.at] = change(logs[s.at] as TerraceLog)
  return { ...s, logs }
}

/** The rules of a single terrace; the lesson is played by the same ones, only nobody keeps its record. */
export function actOn(list: readonly Terrace[], s: State, a: Action, at: number): State {
  const t = list[s.at]
  const log = s.logs[s.at]
  if (!t || !log) return s
  const pool = (o: number): boolean => Number.isInteger(o) && o >= 0 && o < t.pools
  switch (a.do) {
    case 'stroke': {
      if (a.gates.length !== t.gates || !a.gates.every((u) => Number.isInteger(u) && u >= 0 && u <= NOTCHES)) return s
      const move = s.phase === 'try' ? tried : steered
      const stroke: Stroke = { gates: a.gates.slice(), before: s.level, after: move(t, s.level, a.gates) }
      if (s.phase === 'try') {
        if (log.tries.length >= TRY_STROKES) return s
        return { ...withLog(s, (l) => ({ ...l, tries: [...l.tries, stroke] })), level: stroke.after }
      }
      if (log.ended !== null) return s
      const over = reached(t, stroke.after) || log.steering.length + 1 === STEER_STROKES
      return { ...withLog(s, (l) => ({ ...l, steering: [...l.steering, stroke], ended: over ? at : null })), level: stroke.after }
    }
    case 'pipe':
      if (s.phase !== 'try' || !pool(a.pool) || !(a.gate in shut(t.gates)) || log.plan.pipe[a.pool]?.[a.gate] === a.on) return s
      return withLog(s, (l) => ({ ...l, plan: { ...l.plan, pipe: l.plan.pipe.map((row, o) => (o === a.pool ? row.map((v, j) => (j === a.gate ? a.on : v)) : row)) } }))
    case 'mark':
      if (s.phase !== 'try' || (a.pool !== null && !pool(a.pool)) || log.plan[a.what] === a.pool) return s
      return withLog(s, (l) => ({ ...l, plan: { ...l.plan, [a.what]: a.pool } }))
    case 'join': {
      const there = log.plan.joins.some((j) => samePair(j, a))
      if (s.phase !== 'try' || a.from === a.to || !pool(a.from) || !pool(a.to) || there === a.on) return s
      return withLog(s, (l) => ({ ...l, plan: { ...l.plan, joins: a.on ? [...l.plan.joins, { from: a.from, to: a.to }] : l.plan.joins.filter((j) => !samePair(j, a)) } }))
    }
    case 'dig':
      if (s.phase !== 'try') return s
      return { ...withLog(s, (l) => ({ ...l, dug: at })), phase: 'steer', level: t.rest }
    case 'climb': {
      const next = list[s.at + 1]
      if (s.phase !== 'steer' || log.ended === null || !next) return s
      return { at: s.at + 1, phase: 'try', level: next.rest, logs: [...s.logs, freshLog(next, at)] }
    }
  }
}

/** First moment on a list of terraces. */
export function arrive(list: readonly Terrace[]): State {
  const first = list[0] as Terrace
  return { at: 0, phase: 'try', level: first.rest, logs: [freshLog(first, 0)] }
}

export const rules: Rules<Form, State, Action> = {
  deal: (deal: Deal): Form => {
    const rng = createRng(deal.seed).fork('cistern')
    const siphons = deal.family % PROGRAMME.length === 1
    return { siphons, lesson: lesson(rng.fork('lesson'), siphons), terraces: programme(deal).map((kind, i) => drawTerrace(rng.fork(i), kind)) }
  },
  begin: (form) => arrive(form.terraces),
  act: (form, s, a, t) => actOn(form.terraces, s, a, t),
  over: (form, s) => s.at === form.terraces.length - 1 && s.logs[s.at]?.ended !== null,
  progress: (form, s) => {
    const log = s.logs[s.at] as TerraceLog
    return Math.min(1, (s.at + (log.ended !== null ? 1 : s.phase === 'steer' ? 0.7 : 0)) / form.terraces.length)
  },
  read: (form, record) => readRecord(form, record),
}

function readRecord(form: Form, record: readonly Timed<Action>[]): Reading {
  let s = rules.begin(form)
  for (const { t, a } of record) s = rules.act(form, s, a, t)

  const evidence: Evidence[] = []
  const measures: Record<string, number> = {}
  const flags: RecordFlag[] = []
  const sum: Tally = { pipes: 0, found: 0, invented: 0, hidden: 0, hiddenFound: 0, steered: 0, exact: 0, clean: 0, dug: 0 }
  let lucky = 0
  let rushed = 0
  // The clock already runs during the practice, of which nothing is recorded.
  const first = record[0]?.t ?? 0

  s.logs.forEach((log, i) => {
    const t = form.terraces[i] as Terrace
    const began = Math.max(log.began, first)
    const key = `terrace${i + 1}`
    const kept = t.kind in KEPT
    const level = RUNG[t.kind]
    const moving = t.siphon !== null || t.own.some((v) => v !== 0)
    const known = new Set(log.tries.map((r) => isolated(r.gates)).filter((j) => j !== null))
    const quiet = log.tries.some((r) => r.gates.every((u) => u === 0))
    measures[`${key}.tries`] = log.tries.length
    measures[`${key}.isolated`] = known.size / t.gates
    measures[`${key}.waited`] = quiet ? 1 : 0
    if (log.tries.length > 0) {
      evidence.push({ observable: 'cistern.isolate', episode: i, level: 1, hits: known.size, of: t.gates })
      if (moving) evidence.push({ observable: 'cistern.wait', episode: i, level: 1, hits: quiet ? 1 : 0, of: 1 })
    }
    if (log.dug === null) return
    sum.dug++
    const c = comparePlans(t, log.plan)
    const quality = Math.max(0, c.found / c.pipes - Math.min(1, (c.invented + (c.hidden === 0 ? c.hiddenInvented : 0)) / Math.max(1, c.free)))
    evidence.push({ observable: 'cistern.pipes', episode: i, level, hits: Math.round(quality * 300) / 100, of: 3, kept })
    if (c.hidden > 0) {
      const right = Math.max(0, c.hiddenFound - 0.5 * c.hiddenInvented) / c.hidden
      evidence.push({ observable: 'cistern.drift', episode: i, level, hits: Math.round(right * 100) / 100, of: 1, kept })
    }
    measures[`${key}.plan`] = quality
    measures[`${key}.exact`] = c.exact ? 1 : 0
    measures[`${key}.trySeconds`] = Math.round(log.dug - began)
    sum.pipes += c.pipes
    sum.found += c.found
    sum.invented += c.invented + c.hiddenInvented
    sum.hidden += c.hidden
    sum.hiddenFound += c.hiddenFound
    if (known.size === t.gates) sum.clean++
    if (c.exact && known.size < 2 && t.kind !== 'plain') lucky++
    if (log.tries.length < 3 && log.dug - began < 25) rushed++
    if (log.ended === null) return
    sum.steered++
    const end = log.steering.at(-1)?.after ?? t.rest
    const exact = reached(t, end)
    if (exact) sum.exact++
    evidence.push({ observable: 'cistern.steer', episode: i, level, hits: exact ? 2 : near(t, end) ? 1 : 0, of: 2, kept })
    measures[`${key}.steer`] = exact ? 1 : near(t, end) ? 0.5 : 0
    measures[`${key}.steerStrokes`] = log.steering.length
  })

  const all = form.terraces.length
  if (!rules.over(form, s)) flags.push({ id: 'left-early', text: { en: `Left after ${sum.steered} of ${all} terraces.`, fr: `Départ après ${sum.steered} terrasse${sum.steered > 1 ? 's' : ''} sur ${all}.` } })
  if (sum.dug > 0 && rushed / sum.dug > 0.5) flags.push({ id: 'too-fast', text: { en: 'Most terraces were dug up after fewer than three strokes, within seconds.', fr: 'La plupart des terrasses ont été creusées après moins de trois coups de pompe, en quelques secondes.' } })
  if (lucky >= 2) flags.push({ id: 'known-answer', text: { en: 'Two or more terraces were marked exactly right without the tests that would show it.', fr: 'Au moins deux terrasses étaient balisées sans aucune erreur, sans les essais qui permettent de le savoir.' } })
  return { evidence, facts: tell(sum), flags, commitments: [], measures }
}

interface Tally {
  pipes: number
  found: number
  invented: number
  hidden: number
  hiddenFound: number
  steered: number
  exact: number
  clean: number
  dug: number
}

function tell(t: Tally): Fact[] {
  const facts: Fact[] = []
  if (t.dug === 0) return facts
  const extra: Text =
    t.invented === 0
      ? { en: 'and marked none that was not there', fr: 'sans en baliser de trop' }
      : { en: `and marked ${t.invented} that ${plural(t.invented, 'was', 'were')} not there`, fr: `et ${t.invented} en trop` }
  facts.push({
    id: 'cistern.pipes',
    facet: 'cause',
    text: { en: `Found ${t.found} of the ${t.pipes} hidden pipes of an unknown water garden, ${extra.en}.`, fr: `A trouvé ${t.found} des ${t.pipes} conduites cachées d’un jardin d’eau inconnu, ${extra.fr}.` },
    tone: toneOf(t.found / t.pipes - t.invented / (t.pipes + 4)),
  })
  facts.push({
    id: 'cistern.isolate',
    facet: 'cause',
    text: { en: `Tried every gate on its own on ${t.clean} of ${t.dug} terraces.`, fr: `A essayé chaque vanne séparément sur ${t.clean} terrasse${t.clean > 1 ? 's' : ''} sur ${t.dug}.` },
    tone: 'plain',
  })
  if (t.hidden > 0)
    facts.push({
      id: 'cistern.drift',
      facet: 'systems',
      text: { en: `Noticed ${t.hiddenFound} of ${t.hidden} things the water did by itself (seeping away, welling up, running into the next pool).`, fr: `A remarqué ${t.hiddenFound} des ${t.hidden} mouvements que l’eau faisait seule (s’infiltrer, jaillir, couler dans le bassin voisin).` },
      tone: toneOf(t.hiddenFound / t.hidden),
    })
  if (t.steered > 0)
    facts.push({
      id: 'cistern.steer',
      facet: 'systems',
      text: { en: `With the pipes laid bare, brought ${t.exact} of ${t.steered} terraces exactly to the wished level in at most ${STEER_STROKES} strokes.`, fr: `Conduites à découvert, a amené ${t.exact} terrasse${t.exact > 1 ? 's' : ''} sur ${t.steered} exactement au niveau voulu en ${STEER_STROKES} coups de pompe au plus.` },
      tone: toneOf(t.exact / t.steered),
    })
  return facts
}
