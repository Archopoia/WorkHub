import { createRng } from '@/core/rng'
import { trBoth, type Text } from '@/i18n/text'
import { PRACTICE_GOES } from '../common'
import { LAMPS, SIDES, type Both, type Form, type Lesson, type Person, type Round, type Side } from './rules'
import { CALLS, LOADS, PEOPLE, WAYS, type Load } from './story'

/** What the camp and the page without a world share: who stands where, what can be seen of somebody from where, and the practice. */

/** The names of the two under each lamp, left and right. */
export type Cast = ReadonlyArray<readonly [Text, Text]>

/** Who stands under which lamp. Says nothing about who is stuck. */
export function castOf(seed: number): Cast {
  const all = createRng(seed).fork('cast').shuffle(PEOPLE)
  return Array.from({ length: LAMPS }, (_, k) => [all[2 * k] as Text, all[2 * k + 1] as Text])
}

/** Padlock’s; de Cadenas, d’Entonnoir. */
export const whose = ({ en, fr }: Text): Text => ({ en: `${en}’s`, fr: /^[AÉEIOU]/.test(fr) ? `d’${fr}` : `de ${fr}` })

/** Somebody one comes across, with a name and something in their hands. */
export interface Somebody extends Pick<Person, 'stuck' | 'view' | 'calls'> {
  family: Form['family']
  name: Text
  load: Load
}

/** Whoever stands on one side of a lamp. */
export function somebodyAt(form: Form, cast: Cast, lamp: number, side: Side): Somebody {
  const person = form.lamps[lamp]?.[side]
  const name = cast[lamp]?.[side]
  const load = person && LOADS[form.family][person.what]
  if (!name || !load) throw new Error(`Nobody stands under lamp ${lamp}.`)
  return { ...person, family: form.family, name, load }
}

const fill = (words: Text, { name, load }: Pick<Somebody, 'name' | 'load'>, after: Text = { en: '', fr: '' }): Text => trBoth(words, { name, whose: whose(name), held: load.held, it: load.it, after })

const which = ({ stuck }: Pick<Person, 'stuck'>): 'stuck' | 'fine' => (stuck ? 'stuck' : 'fine')

/** What one sees from the rope. Where something hides the difference, both twins read alike to the letter. */
export function fromRope(who: Somebody): Text[] {
  const ways = WAYS[who.family]
  const words = who.view === 'open' ? ways.open[which(who)] : ways[who.view]
  return [fill(words, who), ...(who.calls ? [fill(CALLS, who)] : [])]
}

export const fromBehind = (who: Somebody): Text => fill(WAYS[who.family].behind[who.view === 'covered' ? 'covered' : which(who)], who)

/** Whoever is asked always shows how it is. */
export const whenAsked = (who: Somebody): Text => fill(WAYS[who.family].asked[which(who)], who, who.load[which(who)])

export const withHand = (who: Somebody): Text => fill(WAYS[who.family].helped, who)

/** How far somebody has got with the practice. Each round ends when they walk on to Snuffer. */
export interface Practice {
  /** Rounds that came out right, and rounds that did not. */
  done: number
  slips: number
  /** Which go it is at the sort of round that is on. */
  go: number
  asked: Both
  hand: Both
}

const NOBODY: Both = [false, false]
export const PRACTICE: Practice = { done: 0, slips: 0, go: 0, asked: NOBODY, hand: NOBODY }

/** The round that is on, or null once the practice is over. */
export const roundOf = (lesson: Lesson, p: Practice): Round | null => (proofOf(lesson, p) === null ? (lesson.turns[p.done]?.[p.go] ?? null) : null)

/** Touches a sleeve or gives a hand. */
export const reach = (p: Practice, what: 'asked' | 'hand', who: Side): Practice => ({ ...p, [what]: who === 0 ? [true, p[what][1]] : [p[what][0], true] })

/** Who was left stuck, or got a hand they had no use for. */
export const amiss = (round: Round, { hand }: Practice): Side[] => SIDES.filter((who) => hand[who] !== round.stuck[who])

/** After a slip the beast comes again for the same sort of round. */
export function walkOn(lesson: Lesson, p: Practice): Practice {
  const round = roundOf(lesson, p)
  if (!round) return p
  const right = amiss(round, p).length === 0
  return { done: p.done + (right ? 1 : 0), slips: p.slips + (right ? 0 : 1), go: right ? 0 : p.go + 1, asked: NOBODY, hand: NOBODY }
}

/** Whether somebody has shown that they know what is asked; null while they are still at it. */
export const proofOf = ({ turns }: Lesson, { done, slips }: Practice): boolean | null => (done === turns.length ? true : slips === PRACTICE_GOES ? false : null)
