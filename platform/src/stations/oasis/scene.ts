import { createRng } from '@/core/rng'
import type { Text } from '@/i18n/text'
import { flow, HOLLOWS, RIPENS, start, within, type Life, type Look } from './moons'
import { PARTIES, party } from './story'

/** What the garden and the page without a world share: who is on the road, and the practice. */

/** Which party each group of guests in a life belongs to, by their place in the list; the practice is life -1. */
export function roadOf(seed: number, life: number): number[] {
  return createRng(seed).fork(`road:${life}`).shuffle(PARTIES.map((_, i) => i))
}

/** Everybody on the road who eats in a moon, and until then sits beside the row that is ripe in it. */
export function guestsAt({ parties }: Life, moon: number, road: readonly number[]): Text | null {
  const there = parties.flatMap((p, i) => (moon >= p.first && moon < p.first + p.rows ? [party(road[i] as number, p.count)] : []))
  if (there.length === 0) return null
  const list = (language: keyof Text, and: string): string => there.map((x) => x[language]).reduce((all, x, i) => `${all}${i === there.length - 1 ? ` ${and} ` : ', '}${x}`)
  return { en: list('en', 'and'), fr: list('fr', 'et') }
}

/** A garden to practise in. Its rows hold exactly what is eaten: it neither gives away nor punishes what counts later. */
function lesson(guests: boolean, plait: number, beside: number): Life {
  const people = guests ? 2 : 3
  return { kind: guests ? 'guest' : 'hollow', people, plait, way: [people, people, people], change: null, parties: guests ? [{ first: RIPENS, rows: 1, count: beside }] : [], thing: null }
}

/** What Basket shows first, and the two gardens the traveller puts right: a plait that is far too long, and one that is too short. */
export function lessonOf(guests: boolean): { shown: Life; tries: readonly [Life, Life] } {
  return { shown: lesson(guests, 3, 1), tries: [lesson(guests, 9, 1), lesson(guests, 4, 2)] }
}

/** What Basket plants at the sight of a short plait. */
export const FULL = HOLLOWS

/** Four moons at one sitting: `plants` go into the bare row, and Basket plants the next three with as many as there are people. */
export function sitting(l: Life, plants: number): Look[] {
  const looks = [start(l)]
  for (let k = 0; k < RIPENS; k++) looks.push(flow(l, looks[k] as Look, k === 0 ? plants : l.people))
  return looks
}

/** The proof of the practice: when the traveller's own row has come down, hands reach the plait and goats do not. */
export const passes = (l: Life, plants: number): boolean => within((sitting(l, plants)[RIPENS] as Look).plait)
