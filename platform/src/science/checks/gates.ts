import { bothWays, number, percent } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import type { Foretold } from './foretell'
import { quantile, ratio, sum } from './numbers'
import { heaps } from './results'
import { answer, around, headcount, waiting, type Check, type Estimate } from './verdict'

/**
 * Before each place the model writes down what it expects. Four gates decide what may be made of
 * that: the ranges hold what they promise, no forecast claims more than comes true, the forecasts
 * help at places the person has never seen, and all of it is still so with new people a quarter
 * later. Coming back to a known place is easy to foretell and proves nothing, so only first visits count.
 */

/** Result by result at places a person sees for the first time. Their very first visit is left out: nothing was known then. */
export function news(rows: readonly Foretold[]): Foretold[] {
  return rows.filter((r) => r.fresh && r.visit > 0)
}

/** One entry per person: what `of` adds up to over their rows, top and bottom. */
function byPerson(rows: readonly Foretold[], of: (r: Foretold) => readonly [number, number]): Array<[number, number]> {
  return [...heaps(rows, (r) => r.person).values()].map((own) => {
    const parts = own.map(of)
    return [sum(parts.map((p) => p[0])), sum(parts.map((p) => p[1]))]
  })
}

/** Visits and people behind some rows. */
function crowd(rows: readonly Foretold[]): { visits: number; people: number } {
  return { visits: new Set(rows.map((r) => `${r.person}:${r.visit}`)).size, people: new Set(rows.map((r) => r.person)).size }
}

/** Ranges are drawn so that eight results out of ten fall inside. */
const INSIDE = 0.8

/** What became of the ranges that were written down beforehand. */
export interface Ranges {
  /** Share of results that fell inside the range. */
  inside: Estimate
  /** Where results fall on average among those held possible: one half when neither side is favoured. */
  middle: Estimate
  /** Share of results in each tenth of what was held possible, lowest first. Ten equal shares mean that the model knows how little it knows. All ten ranges hold together. */
  tenths: Estimate[]
}

const RANGES: Record<'fine' | 'look' | 'aside' | 'narrow' | 'wide', Text> = {
  fine: { en: 'Before each new place we wrote down a range that should hold {bar} of the results. It held {share}.', fr: 'Avant chaque nouveau lieu, nous avons noté une fourchette qui devait contenir {bar} des résultats. Elle en a contenu {share}.' },
  look: { en: 'Our ranges should hold {bar} of the results. So far they held {share}, and we cannot say yet whether they are right.', fr: 'Nos fourchettes doivent contenir {bar} des résultats. Pour l’instant, elles en ont contenu {share}, et nous ne pouvons pas encore dire si elles sont justes.' },
  aside: { en: 'Our ranges held {share} of the results, and {bar} was the aim. But people land on one side of them more often than on the other, so some places are not as hard as we think.', fr: 'Nos fourchettes ont contenu {share} des résultats, pour {bar} attendus. Mais les personnes tombent plus souvent d’un côté que de l’autre : certains lieux n’ont donc pas la difficulté que nous pensons.' },
  narrow: { en: 'Our ranges should hold {bar} of the results and held only {share}. They are too narrow and have to be widened before anybody sees them.', fr: 'Nos fourchettes doivent contenir {bar} des résultats et n’en ont contenu que {share}. Elles sont trop étroites et doivent être élargies avant d’être montrées.' },
  wide: { en: 'Our ranges should hold {bar} of the results and held {share}. They are wider than they need to be.', fr: 'Nos fourchettes doivent contenir {bar} des résultats et en ont contenu {share}. Elles sont plus larges que nécessaire.' },
}

/** Do the ranges hold what they promise? */
export function ranges(rows: readonly Foretold[], needs = 1000): Check<Ranges> {
  const fresh = news(rows)
  const { visits, people } = crowd(fresh)
  if (visits < needs) return waiting(visits, needs, 'visits', people)
  const held = ratio(byPerson(fresh, (r) => [r.fell > (1 - INSIDE) / 2 && r.fell < (1 + INSIDE) / 2 ? 1 : 0, 1]))
  const inside = around(held.value, held.error)
  // Ten questions at once: each range is wide enough for all ten to be right 95 times out of 100.
  const reach = quantile(1 - 0.05 / 20)
  const tenths = Array.from({ length: 10 }, (_, k): Estimate => {
    const { value, error } = ratio(byPerson(fresh, (r) => [Math.min(9, Math.floor(r.fell * 10)) === k ? 1 : 0, 1]))
    return { value, low: value - reach * error, high: value + reach * error }
  })
  const side = ratio(byPerson(fresh, (r) => [r.fell, 1]))
  const middle = around(side.value, side.error)
  const kind = inside.high < INSIDE - 0.05 ? 'narrow' : inside.low > INSIDE + 0.05 ? 'wide' : middle.high < 0.45 || middle.low > 0.55 ? 'aside' : inside.low >= INSIDE - 0.05 && inside.high <= INSIDE + 0.05 ? 'fine' : 'look'
  const says = trBoth(RANGES[kind], { bar: bothWays((l) => percent(INSIDE, l)), share: bothWays((l) => percent(inside.value, l)) })
  return answer(kind === 'narrow' ? 'act' : kind === 'fine' ? 'fine' : 'look', says, { have: visits, needs, of: 'visits' }, { inside, middle, tenths }, people)
}

const SLOPE: Record<'fine' | 'look' | 'less' | 'more', Text> = {
  fine: { en: 'Where we expected one step more of somebody, they were {slope} steps ahead. Our forecasts claim neither too much nor too little.', fr: 'Là où nous attendions un pas de plus de quelqu’un, il y en a eu {slope}. Nos prévisions n’annoncent ni trop ni trop peu.' },
  look: { en: 'Where we expected one step more of somebody, they were {slope} steps ahead. It should be close to 1, and we cannot say yet whether it is.', fr: 'Là où nous attendions un pas de plus de quelqu’un, il y en a eu {slope}. Il en faut environ 1, et nous ne pouvons pas encore dire si c’est le cas.' },
  less: { en: 'Where we expected one step more of somebody, they were only {slope} steps ahead. Our forecasts claim too much about the differences between people.', fr: 'Là où nous attendions un pas de plus de quelqu’un, il n’y en a eu que {slope}. Nos prévisions exagèrent les écarts entre les personnes.' },
  more: { en: 'Where we expected one step more of somebody, they were {slope} steps ahead. Our forecasts are more cautious than they need to be.', fr: 'Là où nous attendions un pas de plus de quelqu’un, il y en a eu {slope}. Nos prévisions sont plus prudentes que nécessaire.' },
}

/** Do the differences that were foretold come true at their full size? */
export function steps(rows: readonly Foretold[], needs = 2100): Check<{ slope: Estimate }> {
  const fresh = news(rows)
  const { visits, people } = crowd(fresh)
  if (visits < needs) return waiting(visits, needs, 'visits', people)
  // Within one thing at a time, and weighted by how sharp each forecast was, so that a wrong difficulty does not pass for a wrong slope.
  const usual = new Map(
    [...heaps(fresh, (r) => `${r.observable}@${r.edition}`)].map(([thing, own]) => {
      const w = sum(own.map((r) => r.spread ** -2))
      return [thing, { expected: sum(own.map((r) => (r.expected - r.usual) / r.spread ** 2)) / w, seen: sum(own.map((r) => (r.seen - r.usual) / r.spread ** 2)) / w }]
    }),
  )
  const { value, error } = ratio(
    byPerson(fresh, (r) => {
      const u = usual.get(`${r.observable}@${r.edition}`) as { expected: number; seen: number }
      const x = r.expected - r.usual - u.expected
      return [(x * (r.seen - r.usual - u.seen)) / r.spread ** 2, (x * x) / r.spread ** 2]
    }),
  )
  const slope = around(value, error)
  const kind = slope.high < 1 && value < 0.8 ? 'less' : slope.low > 1 && value > 1.2 ? 'more' : slope.low >= 0.8 && slope.high <= 1.2 && slope.low <= 1 && slope.high >= 1 ? 'fine' : 'look'
  return answer(kind === 'less' ? 'act' : kind === 'fine' ? 'fine' : 'look', trBoth(SLOPE[kind], { slope: bothWays((l) => number(value, 2, l)) }), { have: visits, needs, of: 'visits' }, { slope }, people)
}

/** How much the forecasts are worth at new places. */
export interface Use {
  /** How much better a chance the forecasts gave to what came than somebody who only knows this person's ease with games: per new place, in logs. */
  beyondEase: Estimate
  /** ...and than somebody who knows nothing about the person. */
  beyondAverage: Estimate
}

const USE: Record<'fine' | 'look' | 'act', Text> = {
  fine: { en: 'What we saw at some places helped to forecast what people did at others, beyond their ease with games.', fr: 'Ce que nous avons vu dans certains lieux a aidé à prévoir ce que les personnes ont fait dans d’autres, au-delà de leur aisance avec les jeux.' },
  look: { en: 'At a new place our forecasts are not better yet than those of somebody who only knows how at ease a person is with games.', fr: 'Dans un nouveau lieu, nos prévisions ne sont pas encore meilleures que celles de quelqu’un qui saurait seulement si la personne est à l’aise avec les jeux.' },
  act: { en: 'At a new place our forecasts are worse than those of somebody who only knows how at ease a person is with games. Nothing may be said about skills until this is repaired.', fr: 'Dans un nouveau lieu, nos prévisions sont moins justes que celles de quelqu’un qui saurait seulement si la personne est à l’aise avec les jeux. Rien ne peut être dit des compétences avant réparation.' },
}

/** Do the forecasts help at places the person has never seen? */
export function use(rows: readonly Foretold[], needs = 1232): Check<Use> {
  const fresh = news(rows)
  const { visits, people } = crowd(fresh)
  if (visits < needs) return waiting(visits, needs, 'visits', people)
  // Per visit: the things seen in one visit are told one after the other, so their logs add up.
  const gain = (of: (r: Foretold) => number): Estimate => {
    const { value, error } = ratio(byPerson(fresh, (r) => [of(r), r.leading ? 1 : 0]))
    return around(value, error)
  }
  const beyondEase = gain((r) => r.beyondEase)
  const verdict = beyondEase.low > 0 ? 'fine' : beyondEase.high < 0 ? 'act' : 'look'
  return answer(verdict, USE[verdict], { have: visits, needs, of: 'visits' }, { beyondEase, beyondAverage: gain((r) => r.beyondAverage) }, people)
}

/** Days in a quarter. */
const QUARTER = 91

/** The four gates, and the one sentence they open. */
export interface Gates {
  ranges: Check<Ranges>
  steps: Check<{ slope: Estimate }>
  use: Check<Use>
  /** The same three on the people who began later than everybody above. */
  lasting: Check<{ people: number }>
  /** What may be written once all four are passed. Null before. */
  mayWrite: Text | null
}

const LASTING: Record<'fine' | 'look', Text> = {
  fine: { en: 'With new people, a quarter later, the ranges, the steps and the help at new places are all still right.', fr: 'Avec de nouvelles personnes, un trimestre plus tard, les fourchettes, les écarts et l’aide dans de nouveaux lieux sont toujours justes.' },
  look: { en: 'With new people, a quarter later, not everything holds. We look for what has changed.', fr: 'Avec de nouvelles personnes, un trimestre plus tard, tout ne tient plus. Nous cherchons ce qui a changé.' },
}

const MAY: Text = {
  en: 'In tests with {people} people, what we saw in some places helped to forecast what they did in others.',
  fr: 'Lors d’essais avec {people} personnes, ce que nous avons vu dans certains lieux a aidé à prévoir ce qu’elles ont fait dans d’autres.',
}

/** The people who came first, and those who began a quarter or more after the first of them. */
export function quarters(rows: readonly Foretold[]): { early: Foretold[]; late: Foretold[] } {
  const began = new Map([...heaps(rows, (r) => r.person)].map(([person, own]) => [person, Math.min(...own.map((r) => r.day))]))
  const opening = [...began.values()].reduce((first, day) => Math.min(first, day), Number.POSITIVE_INFINITY)
  const late = (r: Foretold): boolean => (began.get(r.person) as number) >= opening + QUARTER
  return { early: rows.filter((r) => !late(r)), late: rows.filter(late) }
}

/** All four gates. The last one asks people who began later. */
export function gates(rows: readonly Foretold[]): Gates {
  const { early, late } = quarters(rows)
  const three = { ranges: ranges(early), steps: steps(early), use: use(early) }
  const lasting = still([ranges(late), steps(late), use(late)])
  const passed = [three.ranges, three.steps, three.use, lasting].every((c) => c.verdict === 'fine')
  return { ...three, lasting, mayWrite: passed ? trBoth(MAY, { people: headcount(three.steps.people + lasting.people) }) : null }
}

/** One answer out of three: the slowest of them decides when anything can be said at all. */
function still(again: ReadonlyArray<Check<unknown>>): Check<{ people: number }> {
  const slowest = again.reduce((a, b) => (b.counted.needs > a.counted.needs ? b : a))
  const { have, needs, of } = slowest.counted
  if (have < needs) return waiting(have, needs, of, slowest.people)
  const verdict = again.every((c) => c.verdict === 'fine') ? 'fine' : 'look'
  return answer(verdict, LASTING[verdict], slowest.counted, { people: slowest.people }, slowest.people)
}
