import type { Rng } from '@/core/rng'
import { trBoth, type Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { phi } from '../gaussian'
import { kept, offMiddle, shownAt, weighAgain, type Shown } from './found'
import { AS_ASSUMED, type World } from './population'
import { brief, join, lies, of100, type LabReport } from './report'

/**
 * What our bands and our certainty are worth when the world is not as we think. Much of what the
 * platform takes for granted was read in other people's studies: how much ease with games counts,
 * how much a place happens to suit somebody, how much one day differs from the next. Here it is
 * wrong on purpose, one thing at a time.
 */

/** Visits to one place before anybody is weighed: as many as the ledger lets count in a year. */
const VISITS = 4

/** Half a standard deviation is what a careless new version can do to a place. */
const HARDER = 0.5

const WORLDS: ReadonlyArray<{ id: string; world: Partial<World>; what: Text }> = [
  { id: 'as-assumed', world: {}, what: { en: 'the world is exactly as we think', fr: 'le monde soit exactement comme nous le pensons' } },
  { id: 'ease', world: { ease: 2 * AS_ASSUMED.ease }, what: { en: 'ease with games counts twice as much as we think', fr: 'l’aisance avec les jeux compte deux fois plus que nous le pensons' } },
  { id: 'knack', world: { knack: 1.5 }, what: { en: 'it matters half as much again as we think how well a place happens to suit somebody', fr: 'le hasard qui fait qu’un lieu convient à quelqu’un compte moitié plus que nous le pensons' } },
  { id: 'day', world: { day: 1.5 }, what: { en: 'one day differs from the next half as much again as we think', fr: 'd’un jour à l’autre, tout varie moitié plus que nous le pensons' } },
  { id: 'unrelated', world: { related: false }, what: { en: 'skills have nothing to do with one another', fr: 'les compétences n’aient rien à voir entre elles' } },
  { id: 'harder', world: { harder: HARDER }, what: { en: 'every place is harder than its numbers say, so that somebody in the middle does what we expect of people ahead of only {middle} of 100', fr: 'chaque lieu soit plus difficile que ses nombres ne le disent, si bien qu’une personne du milieu fasse ce que nous attendons de celles qui ne sont devant que {middle} personnes sur 100' } },
  { id: 'hollow', world: { hollow: true }, what: { en: 'places show how well they happen to suit somebody and no skill at all', fr: 'les lieux montrent à quel point ils conviennent par hasard à quelqu’un, et aucune compétence' } },
]

const SAYS: Record<'world' | 'high' | 'low', Text> = {
  world: {
    en: 'Suppose that {what}. After {n} visits to one place, {inside} of 100 bands would hold the right value, and we promise 80. We would call {told}% of the differences between people real, and {real}% would be.',
    fr: 'Supposons que {what}. Après {n} visites d’un lieu, {inside} bandes sur 100 contiendraient la bonne valeur, et nous en promettons 80. Nous tiendrions {told} % des différences entre les personnes pour réelles, et {real} % le seraient.',
  },
  high: { en: 'Everybody would be shown too high: somebody exactly in the middle would seem to be ahead of {seems} of 100 people.', fr: 'Tout le monde serait montré trop haut : une personne exactement au milieu semblerait devant {seems} personnes sur 100.' },
  low: { en: 'Everybody would be shown too low: somebody exactly in the middle would seem to be ahead of {seems} of 100 people.', fr: 'Tout le monde serait montré trop bas : une personne exactement au milieu semblerait devant {seems} personnes sur 100.' },
}
/** Everybody at once may be off by this much before it is worth a sentence. */
const SMALL = 0.05

/** Every world in turn, over all places and skills together. Yields the visits that were played. */
export function* worlds(places: readonly Station[], stations: readonly Station[], people: number, rng: Rng): Generator<number, LabReport['worlds']> {
  const out: LabReport['worlds'] = []
  for (const { id, world, what } of WORLDS) {
    const all: Shown[] = []
    // The same people with the same luck in every world, so that only the world is different.
    for (const place of places) all.push(...(yield* shownAt(place, stations, { ...AS_ASSUMED, ...world }, [VISITS], people, rng.fork(place.id))).flat(2))
    const met = people * places.length
    const after = weighAgain(all, VISITS, met)
    const says = trBoth(SAYS.world, { what: trBoth(what, { middle: of100(phi(-HARDER)) }), n: VISITS, inside: of100(after.inside.value), told: of100(after.told), real: of100(after.real) })
    const off = offMiddle(all, met)
    const aside = lies(off, -SMALL, SMALL) === 'breaks' ? trBoth(SAYS[off.value > 0 ? 'high' : 'low'], { seems: of100(phi(off.value)) }) : null
    out.push({ world: id, people: met, outcome: kept(after), says: aside ? join(says, aside) : says, after, off: brief(off) })
  }
  return out
}
