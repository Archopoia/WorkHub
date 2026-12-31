import { trBoth, type Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { mean } from '../checks/numbers'
import { wilson } from '../interval'
import type { Shown } from './found'
import { brief, earned, gravest, join, of100, short, type LabReport } from './report'

/**
 * One person, two skills. The compass draws a shape, and everybody who looks at one asks what this
 * person does best. All other trials compare people. This one asks whether the shape is true, and
 * whether our own numbers know how often it is not.
 */

const SAYS: Record<'place' | 'everywhere' | 'sure' | 'sureOnce', Text> = {
  place: {
    en: 'Take one person and two skills that this place looks at. After one visit, the one we show higher truly is higher in {one} of 100 cases, and a coin would give 50. After {n} visits it is {last}.',
    fr: 'Prenez une personne et deux compétences que ce lieu regarde. Après une visite, celle que nous montrons plus haut l’est vraiment dans {one} cas sur 100, et pile ou face donnerait 50. Après {n} visites, c’est {last}.',
  },
  everywhere: {
    en: 'Take one person and two skills at random. After one visit to every place, the one we show higher truly is higher in {one} of 100 cases, and a coin would give 50.',
    fr: 'Prenez une personne et deux compétences au hasard. Après une visite de chaque lieu, celle que nous montrons plus haut l’est vraiment dans {one} cas sur 100, et pile ou face donnerait 50.',
  },
  sure: {
    en: 'Our own numbers say {one} after one visit and {last} after {n}, so we are too sure of it.',
    fr: 'Nos propres nombres disent {one} après une visite et {last} après {n}. Nous en sommes donc trop sûrs.',
  },
  sureOnce: { en: 'Our own numbers say {one}, so we are too sure of it.', fr: 'Nos propres nombres disent {one}. Nous en sommes donc trop sûrs.' },
}

/** Where people were seen, after how many visits, and what was then shown: look by look, skill by skill, person by person. */
export interface Looked {
  /** Null when they went to every place. */
  station: Station | null
  after: readonly number[]
  shown: readonly Shown[][][]
}

type Row = LabReport['shape'][number]['after'][number]

/** How often the skill we show higher truly is the higher one of the two. A place that looks at a single skill draws no shape. */
export function shape(looked: readonly Looked[], people: number): LabReport['shape'] {
  return looked.flatMap(({ station, after: visits, shown }) => {
    const after = visits.flatMap((n, k): Row[] => {
      const leans = (shown[k] ?? []).flat().flatMap((s) => s.leans)
      if (leans.length === 0) return []
      const right = mean(leans.map((l) => (l.right ? 1 : 0)))
      // Several pairs of skills of one person are still one person.
      return [{ visits: n, right: brief({ value: right, ...wilson(right * people, people) }), sure: short(mean(leans.map((l) => l.sure))) }]
    })
    const [first, last] = [after[0], after.at(-1)]
    if (!first || !last) return []
    const outcome = gravest(after.map((a) => earned(a.sure, a.right)))
    const how = trBoth(station ? SAYS.place : SAYS.everywhere, { one: of100(first.right.value), n: last.visits, last: of100(last.right.value) })
    const sure = trBoth(first === last ? SAYS.sureOnce : SAYS.sure, { one: of100(first.sure), n: last.visits, last: of100(last.sure) })
    return [{ station: station?.id ?? null, people, outcome, says: outcome === 'breaks' ? join(how, sure) : how, after }]
  })
}
