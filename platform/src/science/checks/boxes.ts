import { createRng } from '@/core/rng'
import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { observable } from '../calibration'
import type { StationId } from '../evidence'
import { facet, isFacetId, type FacetId } from '../taxonomy'
import { correlation, mean, ratio, shareBelow, sum, variance, Z95 } from './numbers'
import { heaps, type Result } from './results'
import { twice } from './retest'
import { answer, around, share, waiting, type Check, type Estimate } from './verdict'
import type { Noted } from './within'

/**
 * Agreement between places. The question behind all of it: do the places see skills, or only
 * themselves? Two places for one skill, met on different days, should agree; two skills met at two
 * places should agree less; and two skills that always go together are one.
 */

/** People it takes to tell an agreement of .32 from one of .10. */
const NEEDS = 300

/** The skills a thing speaks about: the one it asks for most, and any other that it asks for more than half as much. */
export function about(id: string): FacetId[] {
  const loads = Object.entries(observable(id).loads).map(([f, w]) => ({ f, size: Math.abs(w) }))
  const most = Math.max(...loads.map((l) => l.size))
  return loads.flatMap(({ f, size }) => (isFacetId(f) && size * 2 > most ? [f] : []))
}

/** The one skill a thing speaks about, or null when it speaks about several. */
export function speaksOf(id: string): FacetId | null {
  const [skill, another] = about(id)
  return skill && !another ? skill : null
}

/** The first visits of everybody, per person: one row for each thing noted at each place. */
function firstVisits(results: readonly Result[]): Map<string, Result[]> {
  return heaps(results.filter((r) => r.first), (r) => r.person)
}

/** How two results of one person may belong together. */
type BoxId = 'again' | 'together' | 'skill' | 'direction' | 'rest'

/** How closely results agree, box by box. Each number is a mean correlation, with its error counted by person. */
export interface Boxes {
  /** The same thing at the same place, four weeks or more later. */
  again: Estimate | null
  /** Two different skills, seen in one visit. */
  together: Estimate
  /** One skill, seen at two places on two days. */
  skill: Estimate
  /** Two skills that point in one direction of the compass, at two places on two days. */
  direction: Estimate | null
  /** Two skills that point in different directions, at two places on two days. */
  rest: Estimate
  /** One skill at two places, less two skills of different directions at two places: what the skill itself adds. */
  beyond: Estimate
  /** One skill at two places, less two skills in one visit. Below nothing, the place and the day speak louder than the skill. */
  ahead: Estimate
  /** Two skills of one direction, less two of different directions: what the direction itself adds. */
  nearer: Estimate | null
}

function boxOf(a: Result, b: Result): BoxId | null {
  const [p, q] = [speaksOf(a.observable), speaksOf(b.observable)]
  if (!p || !q) return null
  if (a.visit === b.visit) return p === q ? null : 'together'
  if (a.station === b.station || a.day === b.day) return null
  if (p === q) return 'skill'
  return facet(p).domain === facet(q).domain ? 'direction' : 'rest'
}

/** What the skill itself has to add before the places can be said to see skills. */
const ADDS = 0.1

const BOXES: Record<'fine' | 'louder' | 'open' | 'act', Text> = {
  fine: {
    en: 'One skill seen at two places agrees more ({skill}) than two skills seen at two places ({rest}) or even in one visit ({together}). The places see skills.',
    fr: 'Une même compétence vue dans deux lieux s’accorde davantage ({skill}) que deux compétences vues dans deux lieux ({rest}) ou même lors d’une seule visite ({together}). Les lieux voient des compétences.',
  },
  louder: {
    en: 'One skill seen at two places agrees more ({skill}) than two different skills do ({rest}), so the places do see skills. Two skills seen in one visit agree even more ({together}), because they share the place and the day. One place alone therefore never speaks for a skill.',
    fr: 'Une même compétence vue dans deux lieux s’accorde davantage ({skill}) que deux compétences différentes ({rest}) : les lieux voient bien des compétences. Deux compétences vues lors d’une même visite s’accordent encore plus ({together}), car elles partagent le lieu et le jour. Un lieu seul ne parle donc jamais pour une compétence.',
  },
  open: {
    en: 'One skill seen at two places agrees at {skill}, two different skills at {rest}. That is too close to say whether the places see skills or only themselves.',
    fr: 'Une même compétence vue dans deux lieux s’accorde à {skill}, deux compétences différentes à {rest}. C’est trop proche pour dire si les lieux voient des compétences ou seulement eux-mêmes.',
  },
  act: {
    en: 'One skill seen at two places agrees at {skill}, and two different skills agree as much ({rest}). So far the places only see themselves, and nothing may be said about skills.',
    fr: 'Une même compétence vue dans deux lieux s’accorde à {skill}, et deux compétences différentes autant ({rest}). Pour l’instant, les lieux ne voient qu’eux-mêmes, et rien ne peut être dit des compétences.',
  },
}

/** Sorts every pair of results of every person into its box and compares the boxes. */
export function boxes(results: readonly Result[]): Check<Boxes> {
  const scale = new Map<string, { mean: number; sd: number }>()
  const key = (r: Result, when: string): string => `${r.observable}@${r.edition}:${when}`
  const returns = [...heaps(results, (r) => `${r.person}:${r.observable}@${r.edition}`).values()].flatMap((own) => {
    const pair = twice(own)
    return pair ? [pair] : []
  })
  const learnScale = (rows: readonly Result[], when: string): void => {
    for (const [k, list] of heaps(rows, (r) => key(r, when))) if (list.length > 2) scale.set(k, { mean: mean(list.map((r) => r.at)), sd: Math.sqrt(variance(list.map((r) => r.at))) })
  }
  const everybody = firstVisits(results)
  learnScale([...everybody.values()].flat(), 'first')
  learnScale(returns.map(([a]) => a), 'before')
  learnScale(returns.map(([, b]) => b), 'after')
  const z = (r: Result, when: string): number | null => {
    const s = scale.get(key(r, when))
    return s && s.sd > 0 ? (r.at - s.mean) / s.sd : null
  }

  // Per box and person: the sum of products of standardised results, and how many pairs gave it.
  const found = new Map<BoxId, Map<string, [product: number, pairs: number]>>()
  const add = (box: BoxId, person: string, a: number | null, b: number | null): void => {
    if (a === null || b === null) return
    const own = found.get(box) ?? new Map<string, [number, number]>()
    const [product, pairs] = own.get(person) ?? [0, 0]
    found.set(box, own.set(person, [product + a * b, pairs + 1]))
  }
  for (const [person, rows] of everybody) {
    rows.forEach((a, i) => {
      for (const b of rows.slice(i + 1)) {
        const box = boxOf(a, b)
        if (box) add(box, person, z(a, 'first'), z(b, 'first'))
      }
    })
  }
  for (const [a, b] of returns) add('again', a.person, z(a, 'before'), z(b, 'after'))

  const of = (box: BoxId, person: string): [number, number] | undefined => found.get(box)?.get(person)
  const people = [...everybody.keys()].filter((p) => of('skill', p) && of('together', p) && of('rest', p))
  if (people.length < NEEDS) return waiting(people.length, NEEDS)
  const box = (id: BoxId, who: readonly string[] = people): ReturnType<typeof ratio> => ratio(who.map((p) => of(id, p) as [number, number]))
  const estimate = ({ value, error }: ReturnType<typeof ratio>): Estimate => around(value, error)
  // Two boxes over the same people, so that their difference is as sure as it can be.
  const less = (a: ReturnType<typeof ratio>, b: ReturnType<typeof ratio>): Estimate => around(a.value - b.value, Math.sqrt(sum(a.pull.map((p, i) => (p - (b.pull[i] as number)) ** 2))))
  const back = [...(found.get('again')?.keys() ?? [])]
  const near = people.filter((p) => of('direction', p))
  const [skill, together, rest] = [box('skill'), box('together'), box('rest')]
  const numbers: Boxes = {
    again: back.length < NEEDS ? null : estimate(box('again', back)),
    together: estimate(together),
    skill: estimate(skill),
    direction: near.length < NEEDS ? null : estimate(box('direction', near)),
    rest: estimate(rest),
    beyond: less(skill, rest),
    ahead: less(skill, together),
    nearer: near.length < NEEDS ? null : less(box('direction', near), box('rest', near)),
  }
  const { beyond, ahead } = numbers
  const kind = beyond.high < ADDS ? 'act' : beyond.low <= 0 ? 'open' : ahead.low > 0 ? 'fine' : 'louder'
  const says = trBoth(BOXES[kind], { skill: share(skill.value), together: share(together.value), rest: share(rest.value) })
  return answer(kind === 'fine' ? 'fine' : kind === 'act' ? 'act' : 'look', says, { have: people.length, needs: NEEDS, of: 'people' }, numbers)
}

/** Two places that speak of one skill. */
export interface Pair {
  skill: FacetId
  a: Noted
  b: Noted
}

/** Two places agree when they share at least a fifth of what they see. */
export const SHARED = 0.2

const PAIRS: Record<'fine' | 'look' | 'act', Text> = {
  fine: { en: 'These two places share {share} of what they see. They speak of the same thing.', fr: 'Ces deux lieux ont en commun {share} de ce qu’ils voient. Ils parlent de la même chose.' },
  look: { en: 'These two places share {share} of what they see. It takes {bar}, and we cannot say yet whether they get there.', fr: 'Ces deux lieux ont en commun {share} de ce qu’ils voient. Il en faut {bar}, et nous ne pouvons pas encore dire s’ils y arrivent.' },
  act: { en: 'These two places share only {share} of what they see. At least one of them speaks of something else, and somebody has to find out which.', fr: 'Ces deux lieux n’ont en commun que {share} de ce qu’ils voient. L’un des deux au moins parle d’autre chose, et quelqu’un doit trouver lequel.' },
}

/** Fisher's range for a correlation. */
export function correlated(r: number, people: number): Estimate {
  const reach = Z95 / Math.sqrt(people - 3)
  return { value: r, low: Math.tanh(Math.atanh(r) - reach), high: Math.tanh(Math.atanh(r) + reach) }
}

/** Every pair of places that claims the same skill, on people who met both on different days. */
export function pairs(results: readonly Result[]): Array<Pair & Check<{ agreement: Estimate }>> {
  const things = [...heaps(results.filter((r) => r.first && speaksOf(r.observable)), (r) => `${r.observable}@${r.edition}`).values()]
  const out: Array<Pair & Check<{ agreement: Estimate }>> = []
  things.forEach((rows, i) => {
    const a = rows[0] as Result
    const skill = speaksOf(a.observable) as FacetId
    const own = new Map(rows.map((r) => [r.person, r]))
    for (const others of things.slice(i + 1)) {
      const b = others[0] as Result
      if (b.station === a.station || speaksOf(b.observable) !== skill) continue
      const met = others.flatMap((r) => {
        const x = own.get(r.person)
        return x && x.day !== r.day ? [[x.at, r.at] as const] : []
      })
      const pair: Pair = { skill, a: noted(a), b: noted(b) }
      if (met.length < NEEDS) {
        out.push({ ...pair, ...waiting(met.length, NEEDS) })
        continue
      }
      const agreement = correlated(correlation(met.map((m) => m[0]), met.map((m) => m[1])), met.length)
      const verdict = agreement.value >= SHARED ? 'fine' : agreement.high < SHARED ? 'act' : 'look'
      out.push({ ...pair, ...answer(verdict, trBoth(PAIRS[verdict], { share: share(agreement.value), bar: share(SHARED) }), { have: met.length, needs: NEEDS, of: 'people' }, { agreement }) })
    }
  })
  return out
}

function noted(r: Result): Noted {
  return { station: r.station, edition: r.edition, observable: r.observable }
}

/** Two skills go together this closely or less, or they are told as one. Our own choice; the literature calls .8 to .9 marginal. */
export const ONE = 0.85
const RESAMPLES = 1000

const TWO: Record<'fine' | 'look' | 'act' | 'apart', Text> = {
  fine: { en: '“{a}” and “{b}” go together at {value}, where 1 would mean one and the same. They are two skills.', fr: '« {a} » et « {b} » vont ensemble à {value}, où 1 voudrait dire une seule et même chose. Ce sont deux compétences.' },
  look: { en: '“{a}” and “{b}” go together at {value}, where 1 would mean one and the same. We cannot say yet whether they are two skills.', fr: '« {a} » et « {b} » vont ensemble à {value}, où 1 voudrait dire une seule et même chose. Nous ne pouvons pas encore dire si ce sont deux compétences.' },
  act: { en: '“{a}” and “{b}” go together at {value}, where 1 would mean one and the same. Until people show otherwise they are told as one skill.', fr: '« {a} » et « {b} » vont ensemble à {value}, où 1 voudrait dire une seule et même chose. Tant que rien ne montre le contraire, on en parle comme d’une seule compétence.' },
  apart: { en: 'The places for “{a}” or those for “{b}” agree so little among themselves that the two skills cannot be compared yet.', fr: 'Les lieux pour « {a} » ou ceux pour « {b} » s’accordent si peu entre eux que les deux compétences ne peuvent pas encore être comparées.' },
}

/**
 * How closely two skills go together once the luck and the peculiarities of single places are taken
 * out: the mean agreement between their places, over what places of one skill reach among themselves
 * (Henseler, Ringle and Sarstedt). Only places at different stations are compared, because one visit
 * makes everything seen in it look alike.
 */
export function oneness(agreement: (a: number, b: number) => number, own: ReadonlyArray<readonly [number, number]>, other: ReadonlyArray<readonly [number, number]>, across: ReadonlyArray<readonly [number, number]>): number {
  const of = (list: ReadonlyArray<readonly [number, number]>): number => mean(list.map(([i, j]) => agreement(i, j)))
  const [a, b] = [of(own), of(other)]
  return a > 0 && b > 0 ? of(across) / Math.sqrt(a * b) : Number.POSITIVE_INFINITY
}

/** Every two skills that have two places or more each. The number is null while the places of one skill hardly agree among themselves. */
export function twoSkills(results: readonly Result[]): Array<{ a: FacetId; b: FacetId } & Check<{ together: Estimate | null }>> {
  const things = [...heaps(results.filter((r) => r.first && speaksOf(r.observable)), (r) => `${r.observable}@${r.edition}`).values()]
  const people = [...new Set(results.map((r) => r.person))]
  const seat = new Map(people.map((p, i) => [p, i]))
  const columns = things.map((rows) => {
    const c = new Float64Array(people.length).fill(Number.NaN)
    for (const r of rows) c[seat.get(r.person) as number] = r.at
    return c
  })
  const stationOf = (i: number): StationId => (things[i]?.[0] as Result).station
  const bySkill = [...heaps(things.map((_, i) => i), (i) => String(speaksOf((things[i]?.[0] as Result).observable)))].filter(([, list]) => new Set(list.map(stationOf)).size >= 2)
  const met = (i: number, j: number): number[] => people.map((_, p) => p).filter((p) => !Number.isNaN((columns[i] as Float64Array)[p]) && !Number.isNaN((columns[j] as Float64Array)[p]))
  const out: Array<{ a: FacetId; b: FacetId } & Check<{ together: Estimate | null }>> = []
  bySkill.forEach(([a, mine], n) => {
    for (const [b, theirs] of bySkill.slice(n + 1)) {
      if (!isFacetId(a) || !isFacetId(b)) continue
      const apart = (x: readonly number[], y: readonly number[]): Array<[number, number]> => x.flatMap((i) => y.filter((j) => (x === y ? j > i : true) && stationOf(i) !== stationOf(j)).map((j): [number, number] => [i, j]))
      const groups = [apart(mine, mine), apart(theirs, theirs), apart(mine, theirs)] as const
      const seen = new Map(groups.flat().map(([i, j]) => [`${i}:${j}`, met(i, j)]))
      const have = Math.min(...[...seen.values()].map((l) => l.length))
      if (have < NEEDS) {
        out.push({ a, b, ...waiting(have, NEEDS) })
        continue
      }
      const at = (weights: Uint16Array | null): number => oneness((i, j) => weighted(columns[i] as Float64Array, columns[j] as Float64Array, seen.get(`${i}:${j}`) as number[], weights), ...groups)
      const rng = createRng(`${a}:${b}`)
      const again = Array.from({ length: RESAMPLES }, () => {
        const drawn = new Uint16Array(people.length)
        for (let k = 0; k < people.length; k++) {
          const p = Math.floor(rng.next() * people.length)
          drawn[p] = (drawn[p] as number) + 1
        }
        return at(drawn)
      }).sort((x, y) => x - y)
      const together: Estimate = { value: at(null), low: shareBelow(again, 0.025), high: shareBelow(again, 0.975) }
      const kind = !Number.isFinite(together.high) ? 'apart' : together.high < ONE ? 'fine' : together.low > ONE ? 'act' : 'look'
      const says = trBoth(TWO[kind], { a: facet(a).name, b: facet(b).name, value: bothWays((l) => number(Math.min(1, together.value), 2, l)) })
      out.push({ a, b, ...answer(kind === 'apart' ? 'look' : kind, says, { have, needs: NEEDS, of: 'people' }, { together: kind === 'apart' ? null : together }) })
    }
  })
  return out
}

/** Correlation over some people, each counted as often as they were drawn. */
function weighted(x: Float64Array, y: Float64Array, who: readonly number[], weights: Uint16Array | null): number {
  let n = 0
  let sx = 0
  let sy = 0
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (const p of who) {
    const w = weights ? (weights[p] as number) : 1
    if (w === 0) continue
    const a = x[p] as number
    const b = y[p] as number
    n += w
    sx += w * a
    sy += w * b
    sxx += w * a * a
    syy += w * b * b
    sxy += w * a * b
  }
  return (sxy - (sx * sy) / n) / Math.sqrt((sxx - (sx * sx) / n) * (syy - (sy * sy) / n))
}
