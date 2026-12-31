import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { observable } from '@/science/calibration'
import { inUse, likelihood, mixture, successAt } from '@/science/checks/mirror'
import { batches, scored } from '@/science/checks/results'
import type { Visit } from '@/science/evidence'
import { copyBelief, learn, project, type Belief } from '@/science/gaussian'
import { newProfile } from '@/science/measure'

/**
 * What a visit was expected to give, said in counts and from the earlier visits alone.
 *
 * The model has to commit itself before it looks, on everybody's own page too. A range that holds
 * anything would be no promise, so a result only tests the model where the range leaves something out.
 */
export interface Foretold {
  observable: string
  of: number
  /** From this many successes to that many: the middle of what was held possible, at least eight in ten. */
  from: number
  to: number
  /** The chance that the result would lie in there, by the same numbers. */
  likely: number
  seen: number
  inside: boolean
  says: Text
}

const T = {
  range: { en: '{name}: we expected {from} to {to} of {of}. It was {seen}.', fr: '{name} : nous attendions entre {from} et {to} sur {of}. Il y en a eu {seen}.' },
  one: { en: '{name}: we expected {from} of {of}. It was {seen}.', fr: '{name} : nous en attendions {from} sur {of}. Il y en a eu {seen}.' },
  open: { en: '{name}: we could not narrow it down beforehand. It was {seen} of {of}.', fr: '{name} : nous ne pouvions rien exclure à l’avance. Il y en a eu {seen} sur {of}.' },
} satisfies Record<string, Text>

/** Share of the possible results that is cut off at either end of a range. */
const TAIL = 0.1

/** Standings between four standard deviations below the middle and four above, with their weights. */
const NODES = Array.from({ length: 33 }, (_, i) => (i - 16) / 4).map((z) => ({ z, weight: Math.exp(-0.5 * z * z) / 4 / Math.sqrt(2 * Math.PI) }))

const STRANGER = newProfile().belief

/**
 * What was to be expected of a visit by somebody of whom `belief` was known that morning.
 * `ahead` is how much more likely it made what came than knowing nothing about them, in logarithms.
 */
export function foretell(belief: Belief, visit: Visit): { results: Foretold[]; ahead: number } {
  const mine = copyBelief(belief)
  const anybody = copyBelief(STRANGER)
  let ahead = 0
  const results = [...scored(visit.evidence)].map(([id, pieces]) => {
    const seen = batches(pieces)
    const { along, shift } = mixture(id, visit.station, visit.familiar)
    const { mean, variance } = project(belief, along)
    const chances = seen.map((b) => ({ of: Math.max(1, Math.round(b.of)), p: successAt(id, inUse, b.level, shift) }))
    const log = likelihood(id, inUse, seen, shift)
    ahead += learn(mine, along, log).logEvidence - learn(anybody, along, log).logEvidence
    return told(id, seen.reduce((sum, b) => sum + b.hits, 0), chanceOfEach(chances, mean, Math.sqrt(variance)))
  })
  return { results, ahead }
}

/** The chance of every number of successes, from none to all, for somebody who stands around `mean`. */
function chanceOfEach(chances: ReadonlyArray<{ of: number; p: (u: number) => number }>, mean: number, sd: number): Float64Array {
  const most = chances.reduce((sum, c) => sum + c.of, 0)
  const total = new Float64Array(most + 1)
  const counts = new Float64Array(most + 1)
  for (const { z, weight } of NODES) {
    counts.fill(0)
    counts[0] = weight
    let tried = 0
    for (const { of, p } of chances) {
      const q = p(mean + sd * z)
      for (let i = 0; i < of; i++) {
        // One more chance: it leaves the number of successes where it was, or adds one.
        tried++
        for (let k = tried; k > 0; k--) counts[k] = (counts[k] ?? 0) * (1 - q) + (counts[k - 1] ?? 0) * q
        counts[0] = (counts[0] ?? 0) * (1 - q)
      }
    }
    for (let k = 0; k <= most; k++) total[k] = (total[k] ?? 0) + (counts[k] ?? 0)
  }
  return total
}

function told(id: string, seen: number, chances: Float64Array): Foretold {
  const of = chances.length - 1
  let below = 0
  const upTo = chances.map((c) => (below += c))
  const from = upTo.findIndex((c) => c > TAIL)
  const to = upTo.findIndex((c) => c >= 1 - TAIL)
  const says = from === 0 && to === of ? T.open : from === to ? T.one : T.range
  const shown = bothWays((language) => number(seen, Number.isInteger(seen) ? 0 : 1, language))
  // Part of a success counts towards the nearest whole one.
  const whole = Math.round(seen)
  return { observable: id, of, from, to, likely: (upTo[to] ?? 1) - (upTo[from - 1] ?? 0), seen, inside: whole >= from && whole <= to, says: trBoth(says, { name: observable(id).name, from, to, of, seen: shown }) }
}
