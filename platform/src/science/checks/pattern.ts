import { trBoth, type Text } from '@/i18n/text'
import { wilson } from '../interval'
import type { Foretold } from './foretell'
import { betaPart, chiSquareTail, sum } from './numbers'
import { heaps } from './results'
import { answer, headcount, waiting, type Check, type Estimate } from './verdict'

/**
 * Do the results of one person hang together at all? When they do not, the first suspects are a
 * broken build, a child at the keyboard, or a rule that was misunderstood. The answer is always the
 * same: hold the estimate, look for a fault, offer a free visit. It is never a verdict on the person.
 */

/** Results it takes before one record can be told from another. */
const RESULTS = 8
/** Rarer than once in a thousand records, or it is not worth disturbing anybody. */
const RARE = 0.001

/** The chance that a record is at least this uneven when the model is right about the person. */
export function unevenness(surprises: readonly number[]): number {
  return chiSquareTail(sum(surprises.map((s) => s * s)), surprises.length)
}

const ONE: Record<'fine' | 'look', Text> = {
  fine: { en: 'These results hang together the way results usually do.', fr: 'Ces résultats vont ensemble comme d’habitude.' },
  look: { en: 'These results do not hang together the way results usually do. We hold the estimate, look for a technical fault and offer a free visit.', fr: 'Ces résultats ne vont pas ensemble comme d’habitude. Nous suspendons l’estimation, cherchons un défaut technique et proposons une visite libre.' },
}

/** One person's record. */
export function pattern(own: readonly Foretold[]): Check<{ chance: number }> {
  if (own.length < RESULTS) return waiting(own.length, RESULTS, 'results', 1)
  const chance = unevenness(own.map((r) => r.surprise))
  const verdict = chance < RARE ? 'look' : 'fine'
  return answer(verdict, ONE[verdict], { have: own.length, needs: RESULTS, of: 'results' }, { chance }, 1)
}

/** People it takes to say whether unusual records are as rare as they should be. */
const PEOPLE = 100

const ALL: Record<'fine' | 'act', Text> = {
  fine: { en: 'Of {people} records, {unusual} do not hang together the way records usually do. That is about as many as chance gives.', fr: 'Sur {people} parcours, {unusual} ne se tiennent pas comme d’habitude. C’est à peu près ce que donne le hasard.' },
  act: { en: 'Of {people} records, {unusual} do not hang together the way records usually do. That is more than chance gives, so we look for a fault that touches many people.', fr: 'Sur {people} parcours, {unusual} ne se tiennent pas comme d’habitude. C’est plus que ce que donne le hasard : nous cherchons un défaut qui touche beaucoup de monde.' },
}

/** Everybody's records together: are the unusual ones as rare as they should be? `uneven` is the share of records that chance alone would make so uneven one time in twenty. */
export function patterns(rows: readonly Foretold[]): Check<{ unusual: number; chance: number; uneven: Estimate }> {
  const long = [...heaps(rows, (r) => r.person).values()].filter((own) => own.length >= RESULTS)
  if (long.length < PEOPLE) return waiting(long.length, PEOPLE)
  const chances = long.map((own) => unevenness(own.map((r) => r.surprise)))
  const unusual = chances.filter((c) => c < RARE).length
  const twentieth = chances.filter((c) => c < 0.05).length
  // Twice the nominal rate: the belief is kept in a slightly simplified form, and that alone can double so rare an event.
  const chance = unusual === 0 ? 1 : betaPart(unusual, long.length - unusual + 1, 2 * RARE)
  const verdict = chance < 0.01 ? 'act' : 'fine'
  const says = trBoth(ALL[verdict], { unusual: headcount(unusual), people: headcount(long.length) })
  return answer(verdict, says, { have: long.length, needs: PEOPLE, of: 'people' }, { unusual, chance, uneven: { value: twentieth / long.length, ...wilson(twentieth, long.length) } })
}
