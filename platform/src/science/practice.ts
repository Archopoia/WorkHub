import type { Text } from '@/i18n/text'
import type { StationId } from './evidence'

/**
 * Practice. Coming back to a place makes people better at that place, mostly not at the skill.
 * Every play of every place goes into one ledger, whoever asked for it, and the model takes the
 * usual gain off again. The starting numbers come from published retest studies and are replaced
 * as soon as our own returning players tell us better.
 *
 * What protects the measure, strongest first: other places that show the same skill by other
 * rules, a warm-up that never counts, taking off the usual gain, and never keeping "the best score".
 * Waiting does not wash practice out: the rest between visits only limits their number.
 */
export const PRACTICE = Object.freeze({
  /** Gain once a place holds no more surprises, in reference standard deviations, after the warm-up. */
  gain: 0.4,
  /** How fast it is reached: share of what is left that one full visit gives is 1 - exp(-pace). */
  pace: 0.8,
  /** How much people and places differ in that gain. */
  spread: 0.58,
  /** How much knowing one set of rules helps with another set at the same place, and at another place that shows the same skill. */
  sameSpot: 0.5,
  otherSpot: 0.15,
  /** Days in which familiarity fades to a third: hardly ever for rules, quickly for the touch of the hand. */
  fade: { mind: 2980, hand: 3 },
  /** Share of the familiarity that never fades. */
  keep: { mind: 0, hand: 0.65 },
  /** Days between two visits that count, and visits that count per year. */
  rest: 28,
  perYear: 4,
  /** Days for which a result is still good enough to be used by another quest. */
  goodFor: 365,
})

/** One play of one place, whoever asked for it and whether or not it counted. */
export interface Play {
  station: StationId
  /** Set of rules it was dealt with. */
  family: number
  day: number
  /** Share of a whole visit that was played. */
  dose: number
  counted: boolean
}

/** What a place mostly asks for: understanding, or the touch of the hand. */
export type Memory = 'mind' | 'hand'

function own(plays: readonly Play[], memory: Memory, day: number): number {
  let slow = 0
  let fast = 0
  let last: number | null = null
  for (const p of plays.filter((x) => x.day <= day).sort((a, b) => a.day - b.day)) {
    if (last !== null) fast *= Math.exp(-(p.day - last) / PRACTICE.fade[memory])
    const learned = (1 - slow - fast) * (1 - Math.exp(-PRACTICE.pace * p.dose))
    slow += PRACTICE.keep[memory] * learned
    fast += (1 - PRACTICE.keep[memory]) * learned
    last = p.day
  }
  return last === null ? 0 : slow + fast * Math.exp(-(day - last) / PRACTICE.fade[memory])
}

/**
 * How well somebody knows a place, 0 to 1, just before a visit on a given day.
 * `sisters` are the other places that show the same skill.
 */
export function familiarity(ledger: readonly Play[], where: { station: StationId; family: number; memory?: Memory; sisters?: readonly StationId[] }, day: number): number {
  const { station, family, memory = 'mind', sisters = [] } = where
  const here = ledger.filter((p) => p.station === station)
  const same = own(here.filter((p) => p.family === family), memory, day)
  const families = [...new Set(here.map((p) => p.family))].filter((f) => f !== family)
  const nearby = Math.max(0, ...families.map((f) => own(here.filter((p) => p.family === f), memory, day))) * PRACTICE.sameSpot
  const beyond = Math.max(0, ...sisters.map((s) => own(ledger.filter((p) => p.station === s), memory, day))) * PRACTICE.otherSpot
  return same + (1 - same) * Math.max(nearby, beyond)
}

export interface Ruling {
  counts: boolean
  /** Said to the player before they begin; null when there is nothing to say. */
  why: Text | null
}

/** Whether a visit may count. Playing is always allowed. */
export function mayCount(ledger: readonly Play[], station: StationId, day: number, closed = false): Ruling {
  if (closed)
    return { counts: false, why: { en: 'This place is resting for good reasons of ours. Play freely; another place will be used for the skill.', fr: 'Ce lieu est au repos, de notre fait. Jouez librement ; un autre lieu servira pour cette compétence.' } }
  const counted = ledger.filter((p) => p.station === station && p.counted && p.day <= day)
  const last = Math.max(Number.NEGATIVE_INFINITY, ...counted.map((p) => p.day))
  const left = Math.ceil(last + PRACTICE.rest - day)
  if (left > 0)
    return {
      counts: false,
      why: {
        en: `The reservoir is filling. You can play now; the next reading is in ${left} ${left === 1 ? 'day' : 'days'}.`,
        fr: `Le réservoir se remplit. Vous pouvez jouer ; prochaine mesure dans ${left} ${left === 1 ? 'jour' : 'jours'}.`,
      },
    }
  if (counted.filter((p) => day - p.day < 365).length >= PRACTICE.perYear)
    return { counts: false, why: { en: 'This place has read you four times this year. Play freely: what we know already is enough.', fr: 'Ce lieu vous a déjà mesuré quatre fois cette année. Jouez librement : ce que nous savons suffit.' } }
  return { counts: true, why: counted.length > 0 ? { en: 'You know this place. We take it into account.', fr: 'Vous connaissez ce lieu. Nous en tenons compte.' } : null }
}

/** Whether an earlier visit still speaks for the player, so that a new quest need not ask for it again. */
export function stillGood(ledger: readonly Play[], station: StationId, day: number): boolean {
  return ledger.some((p) => p.station === station && p.counted && p.dose >= 0.99 && p.day <= day && day - p.day <= PRACTICE.goodFor)
}

/** Whole days since 2020-01-01, UTC: only differences matter. */
export function dayOf(iso: string): number {
  return Math.floor((Date.parse(iso) - Date.UTC(2020, 0, 1)) / 86_400_000)
}
