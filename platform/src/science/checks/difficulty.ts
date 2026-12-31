import { trBoth, type Text } from '@/i18n/text'
import { observable, type Calibration } from '../calibration'
import type { StationId } from '../evidence'
import { logistic } from '../gaussian'
import type { Study } from '../study'
import { FACETS, facet, type FacetId } from '../taxonomy'
import { walk, type Foretold } from './foretell'
import { news, ranges, steps, type Ranges } from './gates'
import { groupings, versus, type Versus } from './groups'
import { common, GRID, inUse, mixture, type Numbers } from './mirror'
import { mean, ratio, solve, sum } from './numbers'
import { countedVisits, heaps } from './results'
import { answer, around, FEW, headcount, waiting, type Check, type Estimate } from './verdict'

/**
 * How hard a place is, learned from the people who played it. Our first guess counts as much as
 * thirty people would, so that a few odd visits cannot carry it away. What was learned from one half
 * of the people is tried on the other half, and offered only when it foretells them better and moves
 * no group against another. Even then nothing changes by itself: a named person puts it in place.
 */
export interface Learned {
  station: StationId
  edition: number
  was: Calibration
  now: Calibration
  /** The learned difficulty of each level, in standard deviations. */
  difficulty: Estimate[]
  /** How sharply success depends on skill. Null while too few people came to learn it. */
  slope: Estimate | null
}

/** First visits from which it is learned how hard a place is, and from which the slope is learned as well. */
const HARD_FROM = 100
const SLOPE_FROM = 300
/** People our first guess counts for. */
const GUESS = 30

/** Chances and successes at every standing on the grid, at one level. */
interface Table {
  /** How much the level leans on each step: a level between two steps leans on both. */
  lean: number[]
  /** Filled in by the thirty invented people instead of the real ones. */
  guessed: boolean
  hits: Float64Array
  of: Float64Array
}

/**
 * Expectation and maximisation. Guess where everybody stands from what they did and from what was
 * known of them before, count the successes at every standing, move the curve towards the counts, and
 * begin again. The thirty invented people do exactly what our first guess says. They hold the steps
 * between levels and the slope, never the place as a whole, because how hard it is overall shows
 * soonest and surest.
 */
export function learned(rows: readonly Foretold[], was: Calibration, source: Calibration['source']): Learned {
  const { observable: id, station, edition } = rows[0] as Foretold
  const { guess } = observable(id)
  const levels = was.difficulty.length
  const sharp = rows.length >= SLOPE_FROM
  const met = [...new Set(rows.flatMap((r) => r.batches.map((b) => b.level)))]
  const nodes = GRID.length
  const leaning = (level: number): number[] => was.difficulty.map((_, i) => Math.max(0, 1 - Math.abs(Math.min(Math.max(level - 1, 0), levels - 1) - i)))
  const table = (lean: number[], guessed: boolean): Table => ({ lean, guessed, hits: new Float64Array(nodes), of: new Float64Array(nodes) })
  const real = met.map((level) => table(leaning(level), false))
  const people = rows.map((r) => ({
    // Everybody on one scale: usual practice is added to where they were believed to stand.
    prior: Float64Array.from(GRID, (u) => Math.exp((-0.5 * (u - r.before.mean - r.shift) ** 2) / r.before.variance)),
    seen: r.batches.map((b) => ({ ...b, at: met.indexOf(b.level) })),
  }))

  // What is looked for: the difficulty of each step, the slope, and how much harder the whole place is than we guessed.
  const [size, SLOPE, WHOLE] = [levels + 2, levels, levels + 1]
  const b = [...was.difficulty, was.slope, 0]
  const at = (i: number): number => b[i] as number
  const reach = (t: Table): number => sum(t.lean.map((w, i) => w * at(i))) - (t.guessed ? at(WHOLE) : 0)
  const curve = (slope: number, difficulty: number): Float64Array => Float64Array.from(GRID, (u) => guess + (1 - guess) * logistic(slope * (u - difficulty)))
  /** How fast a chance of success answers to its logit, over its variance. */
  const rise = (q: number): number => ((q - guess) * (1 - (q - guess) / (1 - guess))) / (q * (1 - q))
  const towards = (t: Table, u: number, difficulty: number): number[] => [...t.lean.map((w) => -at(SLOPE) * w), sharp ? u - difficulty : 0, t.guessed ? at(SLOPE) : 0]

  // The invented people are as different from each other as the model says, and have the chances a real visit has.
  const { along } = mixture(id, station, 0)
  const crowd = Float64Array.from(GRID, (u) => Math.exp((-0.5 * u * u) / common(along, along)))
  const chances = mean(rows.flatMap((r) => r.batches.map((x) => x.of)))
  const invented = was.difficulty.map((d, i): Table => {
    const q = curve(was.slope, d)
    const of = crowd.map((w) => (GUESS * chances * w) / sum(crowd))
    return { lean: was.difficulty.map((_, j) => (i === j ? 1 : 0)), guessed: true, of, hits: of.map((n, k) => n * (q[k] as number)) }
  })

  /** Where one person stands, as chances on the grid, after what they did. */
  const posterior = (p: (typeof people)[number], yes: Float64Array[], no: Float64Array[]): Float64Array => {
    const w = new Float64Array(nodes)
    for (const x of p.seen) {
      const [y, n] = [yes[x.at] as Float64Array, no[x.at] as Float64Array]
      for (let k = 0; k < nodes; k++) w[k] = (w[k] as number) + x.hits * (y[k] as number) + (x.of - x.hits) * (n[k] as number)
    }
    const top = w.reduce((a, v) => Math.max(a, v), Number.NEGATIVE_INFINITY)
    let all = 0
    for (let k = 0; k < nodes; k++) all += w[k] = (p.prior[k] as number) * Math.exp((w[k] as number) - top)
    for (let k = 0; k < nodes; k++) w[k] = (w[k] as number) / all
    return w
  }
  const curves = (): { q: Float64Array[]; yes: Float64Array[]; no: Float64Array[] } => {
    const q = real.map((t) => curve(at(SLOPE), reach(t)))
    return { q, yes: q.map((c) => c.map(Math.log)), no: q.map((c) => c.map((v) => Math.log(1 - v))) }
  }

  for (let round = 0; round < 200; round++) {
    const { yes, no } = curves()
    for (const t of real) t.hits.fill(0), t.of.fill(0)
    for (const p of people) {
      const w = posterior(p, yes, no)
      for (const x of p.seen) {
        const { hits, of } = real[x.at] as Table
        for (let k = 0; k < nodes; k++) {
          hits[k] = (hits[k] as number) + x.hits * (w[k] as number)
          of[k] = (of[k] as number) + x.of * (w[k] as number)
        }
      }
    }
    const score = new Array<number>(size).fill(0)
    const information = held(size, sharp)
    for (const t of [...real, ...invented]) {
      const difficulty = reach(t)
      const q = curve(at(SLOPE), difficulty)
      for (let k = 0; k < nodes; k++) {
        const c = q[k] as number
        const n = t.of[k] as number
        const r = rise(c)
        const way = towards(t, GRID[k] as number, difficulty)
        for (let i = 0; i < size; i++) {
          score[i] = (score[i] as number) + ((t.hits[k] as number) - n * c) * r * (way[i] as number)
          for (let j = 0; j < size; j++) information[i * size + j] = (information[i * size + j] as number) + n * c * (1 - c) * r * r * (way[i] as number) * (way[j] as number)
        }
      }
    }
    const step = solve(information, score)
    step.forEach((v, i) => (b[i] = at(i) + v))
    if (Math.max(...step.map(Math.abs)) < 1e-3) break
  }

  // How sure: from how differently single people pull at the answer.
  const information = held(size, sharp)
  const add = (way: readonly number[], weight: number): void => {
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) information[i * size + j] = (information[i * size + j] as number) + weight * (way[i] as number) * (way[j] as number)
  }
  const { q, yes, no } = curves()
  const rises = q.map((c) => c.map(rise))
  for (const p of people) {
    const w = posterior(p, yes, no)
    const pull = new Array<number>(size).fill(0)
    for (const x of p.seen) {
      const t = real[x.at] as Table
      const [c, r] = [q[x.at] as Float64Array, rises[x.at] as Float64Array]
      let more = 0
      let far = 0
      for (let k = 0; k < nodes; k++) {
        const v = (w[k] as number) * (x.hits - x.of * (c[k] as number)) * (r[k] as number)
        more += v
        far += v * (GRID[k] as number)
      }
      // The way is a straight line in the standing, so the whole crowd of nodes pulls like one at its centre.
      towards(t, far / more, reach(t)).forEach((s, i) => (pull[i] = (pull[i] as number) + more * s))
    }
    add(pull, 1)
  }
  for (const t of invented) {
    const difficulty = reach(t)
    curve(at(SLOPE), difficulty).forEach((c, k) => add(towards(t, GRID[k] as number, difficulty), (t.of[k] as number) * c * (1 - c) * rise(c) ** 2))
  }
  const error = (i: number): number => Math.sqrt(solve(information, b.map((_, j) => (i === j ? 1 : 0)))[i] as number)
  const plain = (v: number): number => Math.round(v * 1000) / 1000
  return {
    station,
    edition,
    was,
    now: { observable: id, source, n: rows.length, slope: plain(at(SLOPE)), difficulty: was.difficulty.map((_, i) => plain(at(i))) },
    difficulty: was.difficulty.map((_, i) => around(at(i), error(i))),
    slope: sharp ? around(at(SLOPE), error(SLOPE)) : null,
  }
}

/** An empty table of what is known about each number. While the slope is held, it knows itself and nothing else. */
function held(size: number, sharp: boolean): Float64Array {
  const m = new Float64Array(size * size)
  if (!sharp) m[(size - 2) * size + size - 2] = 1
  return m
}

/** Reads records with a proposal where there is one, and with the numbers in use everywhere else. */
export function trying(proposal: readonly Learned[], otherwise: Numbers = inUse): Numbers {
  const now = new Map(proposal.map((l) => [l.now.observable, l.now]))
  return (id) => now.get(id) ?? otherwise(id)
}

/** Everything these people can teach about difficulty, for every place that at least a hundred of them have seen for the first time. */
export function propose(study: Study, numbers: Numbers = inUse): Learned[] {
  let proposal: Learned[] = []
  // Twice, because a wrong difficulty at one place first misleads us about the people we meet at the next.
  for (let round = 0; round < 2; round++) {
    const reading = trying(proposal, numbers)
    const fresh = study.people.flatMap((p) => walk(p.person, p.visits, reading).foretold.filter((r) => r.fresh))
    proposal = [...heaps(fresh, (r) => r.observable)].flatMap(([id, own]) => {
      // Rules that changed ask for new people. Only the latest edition is learned.
      const latest = own.reduce((last, r) => Math.max(last, r.edition), 0)
      const rows = own.filter((r) => r.edition === latest)
      return rows.length < HARD_FROM ? [] : [learned(rows, numbers(id), study.source === 'synthetic' ? 'simulated' : 'human')]
    })
  }
  return proposal
}

/** How far one group would move against another. */
export interface Moved extends Versus {
  skill: FacetId
  /** In standard deviations of the skill. */
  by: number
}

/** What came of trying learned numbers on people who had no part in them. */
export interface Trial {
  learned: Learned[]
  /** How much better a chance the learned numbers give to what the other half did: per person, in logs. */
  gain: Estimate
  /** The first two gates, read with the learned numbers. */
  ranges: Check<Ranges>
  steps: Check<{ slope: Estimate }>
  /** The largest move of any group against another, or null when there is only one group. */
  moved: Moved | null
}

/** Visits to new places in the other half, as many as the two gates need. */
const NEEDS = 2100
/** No group may move further than this against another. */
const STILL = 0.1

const SAYS: Record<'same' | 'better' | 'moves' | 'narrow', Text> = {
  same: {
    en: 'We learned from {people} people how hard the places are. That does not foretell what {others} other people did any better than the numbers in use, so nothing changes.',
    fr: 'Nous avons appris auprès de {people} personnes à quel point les lieux sont difficiles. Cela ne prévoit pas mieux ce qu’ont fait {others} autres personnes que les chiffres en usage : rien ne change.',
  },
  better: {
    en: 'We learned from {people} people how hard the places are. That foretells better what {others} other people did, and moves no group against another. A named person can now put the new numbers in place.',
    fr: 'Nous avons appris auprès de {people} personnes à quel point les lieux sont difficiles. Cela prévoit mieux ce qu’ont fait {others} autres personnes, et ne déplace aucun groupe par rapport à un autre. Une personne désignée peut maintenant mettre les nouveaux chiffres en place.',
  },
  moves: {
    en: 'We learned from {people} people how hard the places are, and that foretells others better. But it would move {group} against {against} in “{skill}”. The numbers stay as they are until somebody has found out why.',
    fr: 'Nous avons appris auprès de {people} personnes à quel point les lieux sont difficiles, et cela prévoit mieux ce que font les autres. Mais cela changerait l’écart entre {group} et {against} pour « {skill} ». Les chiffres restent tels quels jusqu’à ce que quelqu’un ait trouvé pourquoi.',
  },
  narrow: {
    en: 'We learned from {people} people how hard the places are, and that foretells others better. But our ranges would then claim more than they hold, so the numbers stay as they are.',
    fr: 'Nous avons appris auprès de {people} personnes à quel point les lieux sont difficiles, et cela prévoit mieux ce que font les autres. Mais nos fourchettes promettraient alors plus qu’elles ne tiennent : les chiffres restent tels quels.',
  },
}

/** Learns from one half of the people and tries it on the other half, who had no part in it. */
export function trial(half: Study, other: Study, numbers: Numbers = inUse): Check<Trial> {
  const before = other.people.map((p) => walk(p.person, p.visits, numbers))
  const visits = new Set(news(before.flatMap((w) => w.foretold)).map((r) => `${r.person}:${r.visit}`)).size
  if (visits < NEEDS) return waiting(visits, NEEDS, 'visits', other.people.length)
  const found = propose(half, numbers)
  const after = other.people.map((p) => walk(p.person, p.visits, trying(found, numbers)))
  const told = (w: { foretold: Foretold[] }): number => sum(w.foretold.map((r) => r.score))
  const { value, error } = ratio(after.map((w, i) => [told(w) - told(before[i] as (typeof before)[number]), 1]))
  const gain = around(value, error)
  const rows = after.flatMap((w) => w.foretold)
  const gates = { ranges: ranges(rows), steps: steps(rows, NEEDS) }
  const moved = furthest(other, before.map((w, i) => (after[i] as (typeof after)[number]).belief.mean.map((m, f) => m - (w.belief.mean[f] as number))))
  const kind = gain.low <= 0 ? 'same' : moved && moved.by > STILL ? 'moves' : gates.ranges.verdict === 'act' || gates.steps.verdict === 'act' ? 'narrow' : 'better'
  const says = trBoth(SAYS[kind], {
    people: headcount(half.people.length),
    others: headcount(other.people.length),
    ...(moved && { group: moved.group.called, against: moved.against.called, skill: facet(moved.skill).name }),
  })
  return answer<Trial>(kind === 'same' ? 'fine' : kind === 'better' ? 'act' : 'look', says, { have: visits, needs: NEEDS, of: 'visits' }, { learned: found, gain, ...gates, moved }, half.people.length + other.people.length)
}

/** The largest move of one group of people against another, over all skills. */
function furthest(study: Study, moves: ReadonlyArray<Float64Array>): Moved | null {
  const people = study.people.flatMap(({ visits, background }, i) => countedVisits(visits).slice(0, 1).map(({ conditions }) => ({ conditions, background, by: moves[i] as Float64Array })))
  const all = groupings(people).flatMap((grouping) => {
    const groups = [...heaps(people.filter((p) => grouping.of(p) !== null), (p) => String(grouping.of(p)))].filter(([, own]) => own.length >= FEW)
    return groups.flatMap(([group, own]) => groups.flatMap(([against, others]) => (group === against ? [] : FACETS.map((f): Moved => ({ ...versus(grouping, group, against), skill: f.id, by: mean(own.map((p) => p.by[f.index] as number)) - mean(others.map((p) => p.by[f.index] as number)) })))))
  })
  return all.reduce<Moved | null>((most, m) => (most === null || m.by > most.by ? m : most), null)
}
