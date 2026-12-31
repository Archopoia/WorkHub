import { createRng, type Rng } from '@/core/rng'
import kit from '@/data/interview.json'
import type { Text } from '@/i18n/text'
import type { Moment } from './model'

/**
 * Two scenes from the quest to talk about at the end of an interview. They come out only after the
 * last rating, they hold no number and no verdict, and everybody gets two.
 */

/** Asked in place of a moment that is missing, so that this part is equally long for everybody. */
const INSTEAD: readonly Text[] = kit.instead

const ORDER = ['strong', 'plain', 'open'] as const

/**
 * One strong and one open moment, from two places. The seed decides among several, so nobody
 * picks. A plain scene stands in for a tone that is missing. Two strong or two open ones are never
 * taken, because they would paint a one-sided picture; then one comes back, or none.
 */
export function pickMoments(moments: readonly Moment[], seed: number): Moment[] {
  const mixed = shuffled(moments, createRng(seed))
  const pairs = mixed.flatMap((first, i) => mixed.slice(i + 1).map((second) => [first, second] as const))
  // What counts first is one of each, then two different places.
  const unlike = ([a, b]: readonly [Moment, Moment]): number => (a.tone === b.tone ? (a.tone === 'plain' ? 4 : Infinity) : a.tone === 'plain' || b.tone === 'plain' ? 2 : 0) + (a.station === b.station ? 1 : 0)
  const best = pairs.reduce<readonly [Moment, Moment] | null>((held, pair) => (unlike(pair) < (held ? unlike(held) : Infinity) ? pair : held), null)
  return (best ? [...best] : mixed.slice(0, 1)).toSorted((a, b) => ORDER.indexOf(a.tone) - ORDER.indexOf(b.tone))
}

/** What to talk about in this part: always exactly two things, moments first, then a general question where there are fewer. */
export function talkingPoints(moments: readonly Moment[], seed: number): Text[] {
  const picked = pickMoments(moments, seed).map((m) => m.text)
  return [...picked, ...INSTEAD].slice(0, 2)
}

/** The same moments in whatever order they were sent give the same choice. */
function shuffled(moments: readonly Moment[], rng: Rng): Moment[] {
  const key = (m: Moment): string => `${m.station}/${m.facet}/${m.tone}/${m.text.en}`
  return rng.shuffle(moments.toSorted((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0)))
}
