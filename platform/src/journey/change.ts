import { trBoth, type Text } from '@/i18n/text'
import { observable } from '@/science/calibration'
import { inUse, likelihood, mixture } from '@/science/checks/mirror'
import { batches, scored } from '@/science/checks/results'
import type { StationId, Visit } from '@/science/evidence'
import { phi, posteriorMoments } from '@/science/gaussian'
import { ASSUMPTIONS } from '@/science/measure'
import { PRACTICE } from '@/science/practice'
import type { Measured } from './ledger'
import { dated } from './words'

/**
 * Whether anything has changed at a place between the first visit that counted and the last.
 *
 * One visit holds the luck of a few chances, the form of a day and another set of tasks, and
 * whoever comes back knows the place. A difference is told only when all of that together would
 * rarely make it. Most differences are not, and telling them anyway would mean celebrating luck.
 */
export interface Change {
  station: StationId
  /** Whether more came off the last time, or less. */
  more: boolean
  says: Text
}

const T = {
  more: { en: '{place}: more came off on {last} than on {first}. Luck and practice alone would rarely do that.', fr: '{place} : le {last}, plus de choses ont réussi que le {first}. La chance et l’habitude seules le font rarement.' },
  less: { en: '{place}: less came off on {last} than on {first}. Luck alone would rarely do that. The place cannot know the reason.', fr: '{place} : le {last}, moins de choses ont réussi que le {first}. La chance seule le fait rarement. Le lieu ne peut pas en savoir la raison.' },
} satisfies Record<string, Text>

/** How often a sheet may tell of a change where there is none. */
const FALSE_ALARM = 0.05

/** What one visit says on its own about a standing nobody knows anything of: spread wide enough to leave the visit the word, and finite when everything came off. */
const OPEN = 2.5 ** 2

/** Everything that changed at a place beyond luck and practice, and at how many places it could have been seen. */
export function changes(visits: readonly Measured[], nameOf: (station: StationId) => Text): { found: Change[]; compared: number } {
  const pairs = [...new Set(visits.map((v) => v.visit.station))].flatMap((station) => {
    const here = visits.filter((v) => v.visit.station === station)
    const first = here[0]
    const last = here.at(-1)
    const shift = first && last && first !== last ? difference(first.visit, last.visit) : null
    return first && last && shift ? [{ station, first, last, ...shift }] : []
  })
  const found = pairs.flatMap(({ station, first, last, by, sd }) => {
    const chance = 2 * phi(-Math.abs(by) / sd)
    // The more places somebody goes back to, the more often luck gets a try.
    if (chance >= FALSE_ALARM / pairs.length) return []
    return [{ station, more: by > 0, says: trBoth(by > 0 ? T.more : T.less, { place: nameOf(station), first: dated(first.record.startedOn), last: dated(last.record.startedOn) }) }]
  })
  return { found, compared: pairs.length }
}

/** How far the second visit lies above the first, in reference standard deviations, usual practice taken off, and how far it would lie from it anyway. Null when they have nothing in common. */
export function difference(first: Visit, last: Visit): { by: number; sd: number } | null {
  const [one, two] = [alone(first), alone(last)]
  const both = [...one].flatMap(([id, a]) => {
    const b = two.get(id)
    return b ? [{ by: b.mean - a.mean, weight: 1 / (a.variance + b.variance), kind: observable(id).kind }] : []
  })
  if (both.length === 0) return null
  const all = both.reduce((sum, d) => sum + d.weight, 0)
  const mean = (value: (d: (typeof both)[number]) => number): number => both.reduce((sum, d) => sum + d.weight * value(d), 0) / all
  const form = mean((d) => ASSUMPTIONS.form[d.kind])
  const practice = PRACTICE.spread * (last.familiar - first.familiar)
  return { by: mean((d) => d.by), sd: Math.sqrt(1 / all + 2 * form ** 2 + practice ** 2) }
}

/** What a visit says about each thing it watched for, without any other visit. Handling the controls is left out: that gets easier for everybody and is no news about anybody. */
function alone(visit: Visit): Map<string, { mean: number; variance: number }> {
  const watched = [...scored(visit.evidence)].filter(([id]) => observable(id).kind !== 'control')
  return new Map(watched.map(([id, pieces]) => [id, posteriorMoments(0, OPEN, likelihood(id, inUse, batches(pieces), mixture(id, visit.station, visit.familiar).shift))]))
}
