import { trBoth, type Text } from '@/i18n/text'
import { mean, sum } from '../checks/numbers'
import type { Estimate } from '../checks/verdict'
import { phi } from '../gaussian'
import { wilson } from '../interval'
import { AFTER, PROMISED, type Around, type Shown } from './found'
import { brief, gravest, lies, of100, plain, short, type LabReport } from './report'

/**
 * What the average over everybody hides. As long as little is known about somebody, their band leans
 * towards the middle. So it can keep its promise for all people together, and break it for those who
 * are far from there. And whoever looks for somebody will look first at those we show furthest ahead:
 * how many of them truly are is another question again.
 */

type Who = LabReport['edges'][number]['who']

/** A tenth of all people at either end, and a fifth in the middle. */
const SOME: Record<Who, (truth: number) => boolean> = {
  ahead: (truth) => truth > 1.2816,
  middle: (truth) => Math.abs(truth) < 0.2533,
  behind: (truth) => truth < -1.2816,
}

/** Somebody as they were seen for one skill. */
interface Met extends Shown {
  person: number
}
const numbered = (skill: readonly Shown[]): Met[] => skill.map((shown, person) => ({ ...shown, person }))

/** The people that were met, place by place. Somebody who stands out in two skills is still one person. */
const peopleIn = (places: ReadonlyArray<readonly Met[]>): number => sum(places.map((met) => new Set(met.map((m) => m.person)).size))

/** How often something is so for them, with a range as wide as the number of people allows. */
function often(places: ReadonlyArray<readonly Met[]>, so: (met: Met) => boolean): Estimate {
  const share = mean(places.flat().map((m) => (so(m) ? 1 : 0)))
  const people = peopleIn(places)
  return brief({ value: share, ...wilson(share * people, people) })
}

const holds = ({ standing: { low, high }, truth }: Met): boolean => truth >= low && truth <= high

const EDGES: Record<Who, Text> = {
  ahead: {
    en: 'Take the ten people in a hundred who are furthest ahead in a skill. On average they are ahead of {truly} of 100. After one visit we show them ahead of {one}, and after {n} visits to that place ahead of {last}. Our bands hold the right value for {first} of 100 of them at first and for {later} in the end, and we promise 80.',
    fr: 'Prenez les dix personnes sur cent qui sont le plus loin devant dans une compétence. En moyenne, elles sont devant {truly} personnes sur 100. Après une visite, nous les montrons devant {one}, et après {n} visites de ce lieu devant {last}. Nos bandes contiennent la bonne valeur pour {first} d’entre elles sur 100 au début et pour {later} à la fin, et nous en promettons 80.',
  },
  middle: {
    en: 'Take the twenty people in a hundred who are closest to the middle of a skill. Our bands hold the right value for {first} of 100 of them after one visit and for {later} after {n}, and we promise 80.',
    fr: 'Prenez les vingt personnes sur cent qui sont le plus près du milieu pour une compétence. Nos bandes contiennent la bonne valeur pour {first} d’entre elles sur 100 après une visite et pour {later} après {n}, et nous en promettons 80.',
  },
  behind: {
    en: 'Take the ten people in a hundred who are furthest behind in a skill. On average they are ahead of {truly} of 100. After one visit we show them ahead of {one}, and after {n} visits to that place ahead of {last}. Our bands hold the right value for {first} of 100 of them at first and for {later} in the end, and we promise 80.',
    fr: 'Prenez les dix personnes sur cent qui sont le plus loin derrière dans une compétence. En moyenne, elles sont devant {truly} personnes sur 100. Après une visite, nous les montrons devant {one}, et après {n} visites de ce lieu devant {last}. Nos bandes contiennent la bonne valeur pour {first} d’entre elles sur 100 au début et pour {later} à la fin, et nous en promettons 80.',
  },
}

/** The same bands for the people at either end and for those in the middle, over all places and skills. `places` holds what `shownAt` noted at each place. */
export function edges(places: ReadonlyArray<readonly Shown[][][]>): LabReport['edges'] {
  return (['ahead', 'middle', 'behind'] as const).flatMap((who) => {
    const after = AFTER.flatMap((visits, k) => {
      const met = places.map((place) => (place[k] ?? []).flatMap((skill) => numbered(skill).filter((m) => SOME[who](m.truth))))
      const own = met.flat()
      if (own.length === 0) return []
      return [{ people: peopleIn(met), visits, truly: short(100 * mean(own.map((m) => phi(m.truth)))), shown: short(100 * mean(own.map((m) => phi(m.standing.mean)))), inside: often(met, holds) }]
    })
    const [first, last] = [after[0], after.at(-1)]
    if (!first || !last) return []
    const says = trBoth(EDGES[who], { truly: plain(first.truly), one: plain(first.shown), last: plain(last.shown), n: last.visits, first: of100(first.inside.value), later: of100(last.inside.value) })
    return [{ who, people: first.people, outcome: gravest(after.map((a) => lies(a.inside, PROMISED, 1))), says, after: after.map(({ people: _, ...rest }) => rest) }]
  })
}

type Seen = LabReport['picked'][number]['seen']

const PICKED: Record<Seen, Text> = {
  'one-place': {
    en: 'Take the ten people in a hundred whom we show furthest ahead in a skill. After one visit, {ahead} of 100 of them truly are ahead of the middle, and {among} truly are among the ten. Drawing lots would give 50 and 10. After {n} visits to that place it is {aheadLast} and {amongLast}. Our bands hold the right value for {first} of 100 of them at first and for {later} in the end, and we promise 80.',
    fr: 'Prenez les dix personnes sur cent que nous montrons le plus loin devant dans une compétence. Après une visite, {ahead} d’entre elles sur 100 sont vraiment devant le milieu, et {among} font vraiment partie des dix. Un tirage au sort donnerait 50 et 10. Après {n} visites de ce lieu, c’est {aheadLast} et {amongLast}. Nos bandes contiennent la bonne valeur pour {first} d’entre elles sur 100 au début et pour {later} à la fin, et nous en promettons 80.',
  },
  'every-place': {
    en: 'Take the ten people in a hundred whom we show furthest ahead in a skill after one visit to every place. {ahead} of 100 of them truly are ahead of the middle, and {among} truly are among the ten. Drawing lots would give 50 and 10. Our bands hold the right value for {first} of 100 of them, and we promise 80.',
    fr: 'Prenez les dix personnes sur cent que nous montrons le plus loin devant dans une compétence après une visite de chaque lieu. {ahead} d’entre elles sur 100 sont vraiment devant le milieu, et {among} font vraiment partie des dix. Un tirage au sort donnerait 50 et 10. Nos bandes contiennent la bonne valeur pour {first} d’entre elles sur 100, et nous en promettons 80.',
  },
}

/** The tenth of all people whom we show furthest ahead in one skill. */
const furthest = (skill: readonly Shown[]): Met[] => numbered(skill).sort((a, b) => b.standing.mean - a.standing.mean).slice(0, Math.ceil(skill.length / 10))

/** The other way round: not who truly is ahead, but whom we show there. After visits to one place, over all places and skills, and after one visit to each of them. */
export function picked(places: ReadonlyArray<readonly Shown[][][]>, around: Around): LabReport['picked'] {
  const ways: Array<{ seen: Seen; looks: Array<{ visits: number; met: Met[][] }> }> = [
    { seen: 'one-place', looks: AFTER.map((visits, k) => ({ visits, met: places.map((place) => (place[k] ?? []).flatMap(furthest)) })) },
    { seen: 'every-place', looks: [{ visits: around.visits, met: [around.shown.flatMap(furthest)] }] },
  ]
  return ways.flatMap(({ seen, looks }) => {
    const after = looks.filter((l) => peopleIn(l.met) > 0).map(({ visits, met }) => ({ visits, ahead: often(met, (m) => m.truth > 0), among: often(met, (m) => SOME.ahead(m.truth)), inside: often(met, holds) }))
    const [first, last] = [after[0], after.at(-1)]
    if (!first || !last) return []
    const says = trBoth(PICKED[seen], {
      ahead: of100(first.ahead.value), among: of100(first.among.value), n: last.visits, aheadLast: of100(last.ahead.value), amongLast: of100(last.among.value),
      first: of100(first.inside.value), later: of100(last.inside.value),
    })
    return [{ seen, people: peopleIn(looks[0]?.met ?? []), outcome: gravest(after.map((a) => lies(a.inside, PROMISED, 1))), says, after }]
  })
}
