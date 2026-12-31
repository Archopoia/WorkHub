import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import type { StationId } from '../evidence'
import type { Direction } from '../gaussian'
import type { Study } from '../study'
import { facet, type FacetId } from '../taxonomy'
import { about, correlated } from './boxes'
import { common, mixture } from './mirror'
import { correlation, mean, solve, sum } from './numbers'
import { heaps, type Result } from './results'
import { answer, clears, waiting, type Check, type Estimate } from './verdict'

/**
 * Does a place find what is there? Only invented people can answer, because only their skill is
 * known. A place that does not pass this is not worth anybody's time. A place that does has shown
 * that its rules work, and nothing about real people.
 */

/** Invented people cost nothing, so there is no reason to be content with few. */
const NEEDS = 500
/** What a place shows has to follow the skill that was put in at least this closely. */
const FOLLOWS = 0.75

const SAYS: Record<'fine' | 'look' | 'act', Text> = {
  fine: {
    en: 'Invented people were given more or less of “{skill}”. What this place showed of it followed at {value}, where 1 would be perfect. Its rules find what is there. That says nothing yet about real people.',
    fr: 'Des personnes inventées ont reçu « {skill} » à des degrés divers. Ce que ce lieu en a montré a suivi à {value}, où 1 serait parfait. Ses règles retrouvent ce qui s’y trouve. Cela ne dit encore rien des personnes réelles.',
  },
  look: {
    en: 'Invented people were given more or less of “{skill}”. What this place showed of it followed at {value}, where 1 would be perfect. It takes {bar}, and we cannot say yet whether this place gets there.',
    fr: 'Des personnes inventées ont reçu « {skill} » à des degrés divers. Ce que ce lieu en a montré a suivi à {value}, où 1 serait parfait. Il faut {bar}, et nous ne pouvons pas encore dire si ce lieu y arrive.',
  },
  act: {
    en: 'Invented people were given more or less of “{skill}”. What this place showed of it followed only at {value}, where 1 would be perfect. It takes {bar}. The place has to give more chances, or clearer ones, before anybody plays it.',
    fr: 'Des personnes inventées ont reçu « {skill} » à des degrés divers. Ce que ce lieu en a montré n’a suivi qu’à {value}, où 1 serait parfait. Il faut {bar}. Le lieu doit donner plus d’occasions, ou des occasions plus nettes, avant que quelqu’un y joue.',
  },
}

/**
 * Every skill at every place that speaks about it, on first visits of people whose skill is known
 * because we invented them. All that the place notes about one skill is taken together.
 */
export function recovered(study: Study, results: readonly Result[]): Array<{ station: StationId; edition: number; skill: FacetId } & Check<{ follows: Estimate }>> {
  const truth = new Map(study.people.flatMap((p) => (p.truth ? [[p.person, p.truth] as const] : [])))
  return [...heaps(results.filter((r) => r.first && truth.has(r.person)), (r) => `${r.station}@${r.edition}`).values()].flatMap((here) => {
    const { station, edition } = here[0] as Result
    const byThing = [...heaps(here, (r) => r.observable)]
    return [...new Set(byThing.flatMap(([id]) => about(id)))].map((skill) => {
      const what = { station, edition, skill }
      const things = byThing.filter(([id]) => about(id).includes(skill)).map(([id, rows]) => ({ along: mixture(id, station, 0).along, luck: mean(rows.map((r) => r.luck)), at: new Map(rows.map((r) => [r.person, r.at])) }))
      const people = [...truth].filter(([person]) => things.every((t) => t.at.has(person)))
      if (people.length < NEEDS) return { ...what, ...waiting(people.length, NEEDS) }
      const alone: Direction = [[facet(skill).index, 1]]
      const link = things.map((t) => common(t.along, alone))
      const without = things.map((a) => things.map((b) => common(a.along, b.along)))
      const weights = solve(Float64Array.from(without.flatMap((row, i) => row.map((c, j) => c + (i === j ? (things[i] as (typeof things)[number]).luck : 0)))), link)
      const weigh = (values: readonly number[]): number => sum(values.map((v, i) => v * (weights[i] as number)))
      const found = correlated(correlation(people.map(([person]) => weigh(things.map((t) => t.at.get(person) as number))), people.map(([, own]) => own[skill] ?? 0)), people.length)
      // Ease, knack and the form of the day were put in as well. This is how closely the same visits would follow the skill if there were no luck in them.
      const most = weigh(link) / Math.sqrt(weigh(without.map(weigh)) * common(alone, alone))
      const follows = { value: found.value / most, low: found.low / most, high: found.high / most }
      const verdict = clears(follows, FOLLOWS)
      const plain = (v: number): Text => bothWays((l) => number(Math.min(1, v), 2, l))
      return { ...what, ...answer(verdict, trBoth(SAYS[verdict], { skill: facet(skill).name, value: plain(follows.value), bar: plain(FOLLOWS) }), { have: people.length, needs: NEEDS, of: 'people' }, { follows }) }
    })
  })
}
