import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import type { StationId } from '../evidence'
import { phi } from '../gaussian'
import { LAYOUT } from '../measure'
import { PRACTICE } from '../practice'
import { crowd, weighed, type Crowd } from './apart'
import { common, explained, GRID, inUse, likelihood, mixture } from './mirror'
import { mean, shareBelow, solve, sum, Z95 } from './numbers'
import { batches, heaps, type Result } from './results'
import { RETURNS } from './retest'
import { answer, waiting, type Check, type Estimate } from './verdict'

/**
 * What coming back gives. Simply holding second visits against first ones is wrong: people come back
 * more often after an unlucky day, and would have done better without any practice. So everybody's
 * second visit is held against what their own first result lets one expect.
 */
export interface Gain {
  /** What knowing a place by heart gives, in standard deviations. */
  gain: Estimate
  /** What the model takes off for it today. */
  assumed: number
  /** The same two as cases out of 100 in which somebody who knows the place by heart beats their own first visit. One half is no gain at all. */
  beats: { found: Estimate; assumed: number }
}

/** First visits before anything is said. Those who come back are fewer. */
const NEEDS = 1500
/** A gain that is surely off by more than this has to be changed, and so does any gain known this well. */
const NARROW = 0.1
/** A range wider than this on either side says little, even when what we assume lies in it. */
const WIDE = 0.25

const HERE = { en: 'this place', fr: 'ce lieu' }
const ANYWHERE = { en: 'a place', fr: 'un lieu' }

const SAYS: Record<'fine' | 'open' | 'look' | 'act', Text> = {
  fine: {
    en: 'Knowing {place} by heart helps about as much as we thought. Somebody who does would beat their own first visit {found} times out of 100, and we take off what gives {assumed}.',
    fr: 'Connaître {place} par cœur aide à peu près autant que nous le pensions. La personne ferait alors mieux qu’à sa première visite {found} fois sur 100, et nous retirons ce qui donne {assumed}.',
  },
  open: {
    en: 'We cannot say yet how much it helps to know {place} by heart. Somebody who does could beat their own first visit anything from {low} to {high} times out of 100, and we take off what gives {assumed}.',
    fr: 'Nous ne pouvons pas encore dire à quel point connaître {place} par cœur aide. La personne pourrait alors faire mieux qu’à sa première visite de {low} à {high} fois sur 100, et nous retirons ce qui donne {assumed}.',
  },
  look: {
    en: 'Knowing {place} by heart may help {how} than we thought. Somebody who does would beat their own first visit {found} times out of 100, and we take off what gives {assumed}. It takes more people to be sure.',
    fr: 'Connaître {place} par cœur aide peut-être {how} que nous le pensions. La personne ferait alors mieux qu’à sa première visite {found} fois sur 100, et nous retirons ce qui donne {assumed}. Il faut plus de monde pour en être sûrs.',
  },
  act: {
    en: 'Knowing {place} by heart helps {how} than we thought. Somebody who does would beat their own first visit {found} times out of 100, and we take off what gives {assumed}. We have to change what we take off.',
    fr: 'Connaître {place} par cœur aide {how} que nous le pensions. La personne ferait alors mieux qu’à sa première visite {found} fois sur 100, et nous retirons ce qui donne {assumed}. Nous devons changer ce que nous retirons.',
  },
}

/** A number, and how far each person moves it. */
interface Pulled {
  value: number
  pull: Map<string, number>
}

/** One thing noted at a place: everybody's first visit, the crowd they make, and the second visit of those who came back. */
interface Thing {
  station: StationId
  first: Result[]
  start: Crowd
  second: Result[]
}

/**
 * The gain at one thing. Second visits, seen through their few chances, are held against all that
 * the first visit foretold (`beside` are the things noted with it, this one included). Whoever comes
 * back because of an unlucky first day is then compared with people who had the same day.
 */
export function comeback(thing: Thing, beside: readonly Thing[]): Pulled {
  const { start, second } = thing
  const { observable } = second[0] as Result
  const back = second.map((r) => ({
    person: r.person,
    row: [...beside.map((t) => (t.start.pull.get(r.person) ?? 0) * t.first.length), r.familiar],
    // Nothing is taken off here: the whole gain is what is being looked for.
    at: explained(likelihood(observable, inUse, batches(r.pieces), 0)),
  }))
  const size = beside.length + 1
  const b: number[] = [...beside.map((t) => (t === thing ? 0.5 : 0)), PRACTICE.gain]
  let left = 1.5
  let scores: Array<{ value: number; weight: number }> = []
  const information = new Float64Array(size * size)
  const over = (of: (score: { value: number; weight: number }) => number): number[] => b.map((_, k) => sum(back.map(({ row }, i) => of(scores[i] as { value: number; weight: number }) * (row[k] as number))))
  for (let round = 0; round < 200; round++) {
    let square = 0
    scores = back.map(({ row, at }) => {
      const usual = start.mean + sum(row.map((v, k) => v * (b[k] as number)))
      let [s0, s1, s2] = [0, 0, 0]
      for (let k = 0; k < GRID.length; k++) {
        const u = (GRID[k] as number) - usual
        const w = (at[k] as number) * Math.exp((-0.5 * u * u) / left)
        s0 += w
        s1 += w * u
        s2 += w * u * u
      }
      square += s2 / s0
      return { value: s1 / s0 / left, weight: (1 - (s2 / s0 - (s1 / s0) ** 2) / left) / left }
    })
    information.fill(0)
    back.forEach(({ row }, i) => row.forEach((v, j) => row.forEach((w, k) => (information[j * size + k] = (information[j * size + k] as number) + (scores[i] as { weight: number }).weight * v * w))))
    const step = solve(information, over((s) => s.value))
    step.forEach((v, k) => (b[k] = (b[k] as number) + v))
    const next = square / back.length
    if (Math.abs(step[size - 1] as number) + Math.abs(next - left) < 1e-5) break
    left = next
  }
  // Where the crowd started from is only known from the first visits, and that is part of the error.
  const ofStart = solve(information, over((s) => s.weight))[size - 1] as number
  const pull = new Map<string, number>()
  beside.forEach((t, k) => t.start.pull.forEach((v, person) => pull.set(person, (pull.get(person) ?? 0) + ofStart * ((b[k] as number) - (t === thing ? 1 : 0)) * v)))
  const towards = solve(information, b.map((_, k) => (k === size - 1 ? 1 : 0)))
  back.forEach(({ person, row }, i) => pull.set(person, (pull.get(person) ?? 0) + (scores[i] as { value: number }).value * sum(row.map((v, k) => v * (towards[k] as number)))))
  return { value: b[size - 1] as number, pull }
}

/** Several answers to one question, the surer ones counting more. People who gave several are still one person. */
function together(parts: readonly Pulled[]): Estimate {
  const weights = parts.map((p) => 1 / sum([...p.pull.values()].map((v) => v * v)))
  const all = sum(weights)
  const value = sum(parts.map((p, i) => (weights[i] as number) * p.value)) / all
  const pull = new Map<string, number>()
  parts.forEach((p, i) => p.pull.forEach((v, person) => pull.set(person, (pull.get(person) ?? 0) + ((weights[i] as number) * v) / all)))
  const reach = Z95 * Math.sqrt(sum([...pull.values()].map((v) => v * v)))
  return { value, low: value - reach, high: value + reach }
}

/** What coming back gives, place by place, and over all places first. */
export function practice(results: readonly Result[]): Array<{ station: StationId | null } & Check<Gain>> {
  const things = [...heaps(results, (r) => `${r.observable}@${r.edition}`).values()].flatMap((rows): Thing[] => {
    const first = rows.filter((r) => r.first)
    const [one] = first
    if (!one) return []
    const { along } = mixture(one.observable, one.station, 0)
    const start = crowd(weighed(first), common(along, along))
    return [{ station: one.station, first, start, second: [...heaps(rows.filter((r) => !r.first && start.pull.has(r.person)), (r) => r.person).values()].map((own) => own[0] as Result) }]
  })
  return [null, ...new Set(things.map((t) => t.station))].map((station) => {
    const all = things.filter((t) => station === null || t.station === station)
    const visits = new Set(all.flatMap((t) => t.first.map((r) => `${r.person}:${r.station}`))).size
    const here = all.filter((t) => t.second.length > 0)
    const back = new Set(here.flatMap((t) => t.second.map((r) => r.person))).size
    if (visits < NEEDS) return { station, ...waiting(visits, NEEDS, 'visits', new Set(all.flatMap((t) => t.first.map((r) => r.person))).size) }
    if (back < RETURNS) return { station, ...waiting(back, RETURNS, 'returns') }
    const gain = together(here.map((t) => comeback(t, things.filter((o) => o.station === t.station))))
    const assumed = PRACTICE.gain
    const luck = shareBelow(here.flatMap((t) => t.second.map((r) => r.luck)).sort((a, b) => a - b), 0.5)
    const form = mean(here.map((t) => (mixture((t.second[0] as Result).observable, t.station, 0).along.find(([i]) => i === LAYOUT.form)?.[1] ?? 0) ** 2))
    const often = (g: number): number => phi(g / Math.sqrt(2 * (form + luck)))
    const beats = { found: { value: often(gain.value), low: often(gain.low), high: often(gain.high) }, assumed: often(assumed) }
    const holds = gain.low <= assumed && gain.high >= assumed
    const width = (gain.high - gain.low) / 2
    const kind = holds ? (width <= WIDE ? 'fine' : 'open') : width <= NARROW || gain.low > assumed + NARROW || gain.high < assumed - NARROW ? 'act' : 'look'
    const of100 = (share: number): Text => bothWays((l) => number(100 * share, 0, l))
    const says = trBoth(SAYS[kind], { place: station === null ? ANYWHERE : HERE, how: gain.value > assumed ? { en: 'more', fr: 'plus' } : { en: 'less', fr: 'moins' }, found: of100(beats.found.value), low: of100(beats.found.low), high: of100(beats.found.high), assumed: of100(beats.assumed) })
    return { station, ...answer(kind === 'open' ? 'look' : kind, says, { have: visits, needs: NEEDS, of: 'visits' }, { gain, assumed, beats }, back) }
  })
}
