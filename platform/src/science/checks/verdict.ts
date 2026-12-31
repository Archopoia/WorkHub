import { bothWays, number, percent } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { Z95 } from './numbers'

/** What a check says: all is well, have a look, do something, or too few people to say anything. */
export type Verdict = 'fine' | 'look' | 'act' | 'not-enough-data'

/** A number and the range that would hold the truth 95 times out of 100. */
export interface Estimate {
  value: number
  low: number
  high: number
}

/** What is counted before a check may speak. */
export type Unit = 'people' | 'group' | 'returns' | 'visits' | 'results'

/** What every check returns. */
export interface Check<Numbers> {
  verdict: Verdict
  /** The same in one sentence, for a visitor who has never heard of any of this. */
  says: Text
  /** How many people stand behind it. */
  people: number
  /** What has come together so far, and what it takes before anything is said. */
  counted: { have: number; needs: number; of: Unit }
  /** Null as long as too few people have come, so that nothing can be quoted that means nothing. */
  numbers: Numbers | null
}

/** Below this many people even a count is told as "fewer than". */
export const FEW = 10

const WAITING: Record<Unit, Text> = {
  people: { en: 'Not enough data yet: {have} people so far, and it takes {needs}.', fr: 'Pas encore assez de données : {have} personnes à ce jour, et il en faut {needs}.' },
  group: { en: 'Not enough data yet: it takes {needs} people in each group, and the smallest has {have}.', fr: 'Pas encore assez de données : il faut {needs} personnes dans chaque groupe, et le plus petit en compte {have}.' },
  returns: { en: 'Not enough data yet: {have} people have come back so far, and it takes {needs}.', fr: 'Pas encore assez de données : {have} personnes sont revenues à ce jour, et il en faut {needs}.' },
  visits: { en: 'Not enough data yet: {have} first visits so far, and it takes {needs}.', fr: 'Pas encore assez de données : {have} premières visites à ce jour, et il en faut {needs}.' },
  results: { en: 'Not enough data yet: {have} results so far, and it takes {needs}.', fr: 'Pas encore assez de données : {have} résultats à ce jour, et il en faut {needs}.' },
}

/** A number of people as it may be told: exactly from ten on, and never below. */
export function headcount(people: number): Text {
  return people < FEW ? { en: `fewer than ${FEW}`, fr: `moins de ${FEW}` } : bothWays((l) => number(people, 0, l))
}

/** The answer while too few people have come. */
export function waiting(have: number, needs: number, of: Unit = 'people', people = have): Check<never> {
  const says = trBoth(WAITING[of], { have: headcount(have), needs: headcount(needs) })
  return { verdict: 'not-enough-data', says, people, counted: { have, needs, of }, numbers: null }
}

/** The answer once enough people have come. */
export function answer<Numbers>(verdict: Exclude<Verdict, 'not-enough-data'>, says: Text, counted: Check<Numbers>['counted'], numbers: Numbers, people = counted.have): Check<Numbers> {
  return { verdict, says, people, counted, numbers }
}

/** Where a range lies against a bar it should clear: above it, below it, or across. */
export function clears(range: Estimate, bar: number): 'fine' | 'look' | 'act' {
  if (range.low >= bar) return 'fine'
  return range.high < bar ? 'act' : 'look'
}

/** A number with its standard error, as a range. */
export function around(value: number, error: number): Estimate {
  return { value, low: value - Z95 * error, high: value + Z95 * error }
}

/** A share of the differences between people, as a visitor reads it. Never below nothing. */
export function share(value: number): Text {
  return bothWays((l) => percent(Math.max(0, value), l))
}
