import { createRng, type Rng } from '@/core/rng'
import { trBoth, type Text } from '@/i18n/text'
import type { StationId } from '../evidence'
import { correlation, mean, shareBelow, sum, Z95 } from './numbers'
import { heaps, type Result } from './results'
import { answer, clears, share, waiting, type Check, type Estimate } from './verdict'

/**
 * Agreement within one visit: does one half of it tell the same story as the other? This is the
 * kindest of the checks on certainty, because both halves share the place and the day. Agreement
 * between visits and between places is always told beside it.
 */
export interface Within {
  /** Share of the differences between people that is more than luck, from halves of the episodes. */
  halves: Estimate
  /** How far that number moves with the way the episodes are halved: the middle 95% of all splits. */
  splits: [low: number, high: number]
  /** The same share worked out from three parts that need not count the same. Null when the parts contradict one another. */
  omega: number | null
}

/** One thing noted at one place, in one edition of its rules. */
export interface Noted {
  station: StationId
  edition: number
  observable: string
}

const NEEDS = 100
/** A place enters an estimate when at least half of what it sees is more than luck. */
export const HALF = 0.5
const SPLITS = 1000

const SAYS: Record<'fine' | 'look' | 'act', Text> = {
  fine: { en: 'In one visit, {share} of the differences between people are more than luck. That is enough to listen to.', fr: 'Au cours d’une visite, {share} des écarts entre les personnes tiennent à autre chose qu’au hasard. C’est assez pour en tenir compte.' },
  look: { en: 'In one visit, {share} of the differences between people are more than luck. It takes half, and we cannot say yet whether this place gets there.', fr: 'Au cours d’une visite, {share} des écarts entre les personnes tiennent à autre chose qu’au hasard. Il en faut la moitié, et nous ne pouvons pas encore dire si ce lieu y arrive.' },
  act: { en: 'In one visit, only {share} of the differences between people are more than luck. This place has to give more chances before it says anything.', fr: 'Au cours d’une visite, seuls {share} des écarts entre les personnes tiennent à autre chose qu’au hasard. Ce lieu doit donner plus d’occasions avant de dire quoi que ce soit.' },
}

/** What a test this many times as long would reach (Spearman and Brown). */
export function lengthened(agreement: number, times: number): number {
  return (times * agreement) / (1 + (times - 1) * agreement)
}

/**
 * Halves everybody's episodes at random, again and again, and correlates the halves. Episodes are
 * split, never single chances, because the chances of one episode share their luck.
 * `shuffle` puts the episodes of one person in a new order, in place.
 */
export function splitHalf(people: ReadonlyArray<readonly number[]>, shuffle: (order: number[]) => void, splits: number): { half: number; splits: [number, number]; times: number } {
  const orders = people.map((e) => e.map((_, i) => i))
  const a = new Float64Array(people.length)
  const b = new Float64Array(people.length)
  const found = Array.from({ length: splits }, () => {
    people.forEach((episodes, p) => {
      const order = orders[p] as number[]
      shuffle(order)
      const h = Math.floor(episodes.length / 2)
      let first = 0
      let second = 0
      for (let i = 0; i < h; i++) {
        first += episodes[order[i] as number] as number
        second += episodes[order[h + i] as number] as number
      }
      a[p] = first
      b[p] = second
    })
    return correlation(a, b)
  }).sort((x, y) => x - y)
  // With an odd number of episodes one is left out of the halves, but it does count in the whole.
  const times = sum(people.map((e) => e.length)) / sum(people.map((e) => Math.floor(e.length / 2)))
  return { half: shareBelow(found, 0.5), splits: [lengthened(shareBelow(found, 0.025), times), lengthened(shareBelow(found, 0.975), times)], times }
}

/** Fisher and Yates, in place: a thousand splits of hundreds of people are too many for fresh lists. */
function shuffler(rng: Rng): (order: number[]) => void {
  return (order) => {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1))
      const held = order[i] as number
      order[i] = order[j] as number
      order[j] = held
    }
  }
}

/** McDonald's omega from three parts, each allowed to say as much about the common thing as it does. */
export function omega(parts: ReadonlyArray<readonly [number, number, number]>): number | null {
  const m = [0, 1, 2].map((k) => mean(parts.map((p) => p[k] as number)))
  const cov = (j: number, k: number): number => sum(parts.map((p) => ((p[j] as number) - (m[j] as number)) * ((p[k] as number) - (m[k] as number)))) / (parts.length - 1)
  const [ab, ac, bc] = [cov(0, 1), cov(0, 2), cov(1, 2)]
  if (ab <= 0 || ac <= 0 || bc <= 0) return null
  const common = Math.sqrt((ab * ac) / bc) + Math.sqrt((ab * bc) / ac) + Math.sqrt((ac * bc) / ab)
  return common ** 2 / (cov(0, 0) + cov(1, 1) + cov(2, 2) + 2 * (ab + ac + bc))
}

/** Checks everything that is noted anywhere, on the first visit of each person. */
export function within(results: readonly Result[]): Array<Noted & Check<Within>> {
  return [...heaps(results.filter((r) => r.first), (r) => `${r.observable}@${r.edition}`).values()].map((rows) => {
    const { station, edition, observable } = rows[0] as Result
    const usable = rows.filter((r) => r.pieces.length >= 2)
    if (usable.length < NEEDS) return { station, edition, observable, ...waiting(usable.length, NEEDS) }
    // What a level gives on average is taken off, so that nobody looks better for having met easier cases.
    const usual = new Map([...heaps(usable.flatMap((r) => r.pieces), (e) => String(e.level))].map(([level, pieces]) => [level, sum(pieces.map((e) => e.hits)) / sum(pieces.map((e) => e.of))]))
    const over = usable.map((r) => r.pieces.map((e) => e.hits - e.of * (usual.get(String(e.level)) as number)))
    const { half, splits, times } = splitHalf(over, shuffler(createRng(`${observable}@${edition}`)), SPLITS)
    const spread = Z95 / Math.sqrt(usable.length - 3)
    const halves: Estimate = { value: lengthened(half, times), low: lengthened(Math.tanh(Math.atanh(half) - spread), times), high: lengthened(Math.tanh(Math.atanh(half) + spread), times) }
    const thirds = over.filter((e) => e.length >= 3).map((e) => [0, 1, 2].map((k) => sum(e.filter((_, i) => i % 3 === k))) as [number, number, number])
    const verdict = clears(halves, HALF)
    return { station, edition, observable, ...answer(verdict, trBoth(SAYS[verdict], { share: share(halves.value) }), { have: usable.length, needs: NEEDS, of: 'people' }, { halves, splits, omega: thirds.length >= NEEDS ? omega(thirds) : null }) }
  })
}
