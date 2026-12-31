import { trBoth, type Text } from '@/i18n/text'
import { PRACTICE } from '../practice'
import { fQuantile, mean, variance } from './numbers'
import { heaps, type Result } from './results'
import { answer, around, clears, share, waiting, type Check, type Estimate } from './verdict'
import { HALF, type Noted } from './within'

/**
 * Agreement between visits: whoever does well today should do about as well in a month. The second
 * visit is dealt another form, and the usual gain from knowing the place is taken off before.
 */
export interface Retest {
  /** Share of the differences between people that is still there, the level included. */
  lasting: Estimate
  /** The same when only the order of people matters: it stays high when everybody gains the same. */
  order: number
  /** What is left of the gain between the two visits, in standard deviations, once the usual practice is taken off. */
  left: Estimate
}

/** People who have to come back to know a share of .60 within ten points (Bonett). */
export const RETURNS = 159

const SAYS: Record<'fine' | 'look' | 'act', Text> = {
  fine: { en: 'After four weeks or more, {share} of the differences between people are still there. This place sees something that lasts.', fr: 'Après quatre semaines ou plus, {share} des écarts entre les personnes sont toujours là. Ce lieu voit quelque chose qui dure.' },
  look: { en: 'After four weeks or more, {share} of the differences between people are still there. It takes half, and we cannot say yet whether this place gets there.', fr: 'Après quatre semaines ou plus, {share} des écarts entre les personnes sont toujours là. Il en faut la moitié, et nous ne pouvons pas encore dire si ce lieu y arrive.' },
  act: { en: 'After four weeks or more, only {share} of the differences between people are still there. This place stays out of every estimate until it is repaired.', fr: 'Après quatre semaines ou plus, seuls {share} des écarts entre les personnes sont encore là. Ce lieu reste en dehors de toute estimation jusqu’à sa réparation.' },
}

/**
 * Intraclass correlations of a table with one row per person and one column per visit: with the
 * level, as in ICC(2,1), and for the order alone, as in ICC(3,1). The range belongs to the first
 * (McGraw and Wong).
 */
export function sameness(table: ReadonlyArray<readonly number[]>): { level: Estimate; order: number } {
  const n = table.length
  const k = (table[0] as readonly number[]).length
  const rows = table.map(mean)
  const columns = Array.from({ length: k }, (_, j) => mean(table.map((r) => r[j] as number)))
  const middle = mean(rows)
  const people = (k * rows.reduce((s, m) => s + (m - middle) ** 2, 0)) / (n - 1)
  const visits = (n * columns.reduce((s, m) => s + (m - middle) ** 2, 0)) / (k - 1)
  let left = 0
  table.forEach((r, i) => r.forEach((v, j) => (left += (v - (rows[i] as number) - (columns[j] as number) + middle) ** 2)))
  left /= (n - 1) * (k - 1)
  const value = (people - left) / (people + (k - 1) * left + (k * (visits - left)) / n)
  const a = (k * value) / (n * (1 - value))
  const b = 1 + (k * value * (n - 1)) / (n * (1 - value))
  const df = (a * visits + b * left) ** 2 / ((a * visits) ** 2 / (k - 1) + (b * left) ** 2 / ((n - 1) * (k - 1)))
  const down = fQuantile(0.975, n - 1, df)
  const up = fQuantile(0.975, df, n - 1)
  const rest = k * visits + (k * n - k - n) * left
  return {
    level: { value, low: (n * (people - down * left)) / (down * rest + n * people), high: (n * (up * people - left)) / (rest + n * up * people) },
    order: (people - left) / (people + (k - 1) * left),
  }
}

/** The first visit of a person and the next one that lies far enough away. */
export function twice(rows: readonly Result[]): [Result, Result] | null {
  const [first, ...later] = rows
  const second = first && later.find((r) => r.day - first.day >= PRACTICE.rest)
  return first && second ? [first, second] : null
}

/** Checks everything that is noted anywhere, on people who came back. */
export function retest(results: readonly Result[]): Array<Noted & Check<Retest>> {
  return [...heaps(results, (r) => `${r.observable}@${r.edition}`).values()].map((rows) => {
    const { station, edition, observable } = rows[0] as Result
    const pairs = [...heaps(rows, (r) => r.person).values()].flatMap((own) => twice(own) ?? []).map((r) => r.at)
    const table = Array.from({ length: pairs.length / 2 }, (_, i) => [pairs[2 * i] as number, pairs[2 * i + 1] as number])
    if (table.length < RETURNS) return { station, edition, observable, ...waiting(table.length, RETURNS, 'returns') }
    const { level: lasting, order } = sameness(table)
    const gains = table.map(([a, b]) => (b as number) - (a as number))
    const left = around(mean(gains), Math.sqrt(variance(gains) / gains.length))
    const verdict = clears(lasting, HALF)
    return { station, edition, observable, ...answer(verdict, trBoth(SAYS[verdict], { share: share(lasting.value) }), { have: table.length, needs: RETURNS, of: 'returns' }, { lasting, order, left }) }
  })
}
