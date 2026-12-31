import type { Rng } from '@/core/rng'
import { trBoth, type Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { correlated } from '../checks/boxes'
import { correlation, mean, variance } from '../checks/numbers'
import { around, type Estimate } from '../checks/verdict'
import { phi, project } from '../gaussian'
import { wilson } from '../interval'
import { facetStanding, newProfile, takeIn, type Standing } from '../measure'
import type { StudyVisit } from '../study'
import { facet, type FacetId } from '../taxonomy'
import { comeBack, firstSteps, OFTEN, visit } from './play'
import { AS_ASSUMED, draw, skillOn, type Inhabitant, type World } from './population'
import { claimed, skillsAt, speaks } from './reads'
import { brief, earned, gravest, join, lies, of100, short, type Again, type LabReport, type Outcome } from './report'

/**
 * Do we find again what was put in? Invented people with known skills visit a place once, twice,
 * four and eight times. What we would show of them is held against the truth, and so is what we say
 * about our own certainty.
 */

/** Visits after which we look. */
export const AFTER = [1, 2, 4, 8]
/** The bands on the sheet promise to hold the right value 80 times out of 100. Half a step less is still a kept promise. */
export const PROMISED = 0.8 - 0.05

/** What we show of one skill of one person, next to the truth on that day. */
export interface Shown {
  standing: Standing
  truth: number
  /** The same skill against each of those that come after it, so that every two skills of a person are compared once. */
  leans: Lean[]
}

/** Which of two skills of one person we show higher: how sure our own numbers are of it, and whether it is so. */
export interface Lean {
  sure: number
  right: boolean
}

/** Goes through one person's visits as the platform does, and notes what it would show of each skill after some of them. */
function shownAfter(someone: Inhabitant, visits: readonly StudyVisit[], skills: readonly FacetId[], after: readonly number[]): Shown[][] {
  let profile = newProfile()
  return visits.flatMap((v, k) => {
    profile = takeIn(profile, v).profile
    if (!after.includes(k + 1)) return []
    const now = skillOn(someone, v.day)
    const lean = (one: FacetId, other: FacetId): Lean => {
      const { mean: apart, variance: unsure } = project(profile.belief, [[facet(one).index, 1], [facet(other).index, -1]])
      return { sure: phi(Math.abs(apart) / Math.sqrt(unsure)), right: apart * (now[one] - now[other]) > 0 }
    }
    return [skills.map((s, i) => ({ standing: facetStanding(profile, s), truth: now[s], leans: skills.slice(i + 1).map((other) => lean(s, other)) }))]
  })
}

/** Everybody's band and certainty against the truth. Somebody of whom several skills are shown is still one person, and a range is as wide as the number of people allows. */
export function weighAgain(shown: readonly Shown[], visits: number, people = shown.length): Again {
  const follows = correlated(correlation(shown.map((s) => s.standing.mean), shown.map((s) => s.truth)), people)
  const inside = mean(shown.map(({ standing: { low, high }, truth }) => (truth >= low && truth <= high ? 1 : 0)))
  return {
    visits,
    follows: brief(follows),
    told: short(mean(shown.map((s) => s.standing.certainty))),
    real: short(realOf(follows).value),
    inside: brief({ value: inside, ...wilson(inside * people, people) }),
  }
}

/** How far everybody at once is shown too high or too low, in standard deviations. */
export function offMiddle(shown: readonly Shown[], people = shown.length): Estimate {
  const at = shown.map((s) => s.standing.mean)
  const truth = shown.map((s) => s.truth)
  const r = correlation(at, truth)
  // Everybody together stands exactly in the middle. That these few do not is the luck of the draw, and taken off.
  const slope = r * Math.sqrt(variance(at) / variance(truth))
  return around(mean(at) - slope * mean(truth), Math.sqrt((variance(at) * (1 - r * r)) / people))
}

/** The share of the differences between people that is real, from how closely what we show follows it. */
function realOf({ value, low, high }: Estimate): Estimate {
  const share = (r: number): number => Math.max(0, r) ** 2
  return { value: share(value), low: share(low), high: share(high) }
}

/** Whether what we say about our own certainty held. */
export function kept({ follows, told, inside }: Again): Outcome {
  return gravest([earned(told, realOf(follows)), lies(inside, PROMISED, 1)])
}

const HONEST: Record<Outcome | 'narrow', Text> = {
  holds: { en: 'What we say about our own certainty is right on average.', fr: 'Ce que nous disons de notre propre certitude est juste en moyenne.' },
  open: { en: 'It is still open whether we are a little too sure of ourselves.', fr: 'On ne sait pas encore si nous sommes un peu trop sûrs de nous.' },
  breaks: { en: 'We are too sure of ourselves: we call {told}% of the differences between people real, and {real}% are.', fr: 'Nous sommes trop sûrs de nous : nous tenons {told} % des différences entre les personnes pour réelles, et {real} % le sont.' },
  narrow: { en: 'Our bands are too narrow: {inside} of 100 hold the right value, and we promise 80.', fr: 'Nos bandes sont trop étroites : {inside} sur 100 contiennent la bonne valeur, et nous en promettons 80.' },
}

/** One sentence about our own certainty, for the visit after which it was furthest from the truth. */
export function honest(all: readonly Again[]): { outcome: Outcome; says: Text } {
  const outcome = gravest(all.map(kept))
  const worst = all.filter((a) => kept(a) === outcome).sort((a, b) => b.told - b.real - (a.told - a.real))[0]
  if (outcome !== 'breaks' || !worst) return { outcome, says: HONEST[outcome] }
  const over = earned(worst.told, realOf(worst.follows)) === 'breaks'
  return { outcome, says: trBoth(HONEST[over ? 'breaks' : 'narrow'], { told: of100(worst.told), real: of100(worst.real), inside: of100(worst.inside.value) }) }
}

const SAYS: Record<'recovered' | 'unread' | 'together' | 'lone', Text> = {
  recovered: {
    en: 'Take two people. After one visit, the one we show ahead in “{skill}” truly is ahead in {one} of 100 such pairs, and a coin would give 50. After {n} visits to this place alone it is {last}.',
    fr: 'Prenez deux personnes. Après une visite, celle que nous montrons devant pour « {skill} » l’est vraiment dans {one} paires sur 100, et pile ou face donnerait 50. Après {n} visites de ce seul lieu, c’est {last}.',
  },
  unread: {
    en: 'This place says it looks at “{skill}”. We do not read that skill in anything it notes, so a visit tells us nothing about it.',
    fr: 'Ce lieu dit regarder « {skill} ». Nous ne lisons cette compétence dans rien de ce qu’il note : une visite ne nous en apprend rien.',
  },
  together: {
    en: 'Take two people. After one visit to every place, the one we show ahead in “{skill}” truly is ahead in {one} of 100 such pairs, and a coin would give 50. {n} of these places look at it.',
    fr: 'Prenez deux personnes. Après une visite de chaque lieu, celle que nous montrons devant pour « {skill} » l’est vraiment dans {one} paires sur 100, et pile ou face donnerait 50. {n} de ces lieux la regardent.',
  },
  lone: {
    en: 'Take two people. After one visit to every place, the one we show ahead in “{skill}” truly is ahead in {one} of 100 such pairs, and a coin would give 50. Only one of these places looks at it.',
    fr: 'Prenez deux personnes. Après une visite de chaque lieu, celle que nous montrons devant pour « {skill} » l’est vraiment dans {one} paires sur 100, et pile ou face donnerait 50. Un seul de ces lieux la regarde.',
  },
}

/** How often the one of two people who is shown ahead truly is, when what we show follows the truth that closely (Sheppard). */
export function rightly(follows: number): number {
  return 0.5 + Math.asin(Math.min(1, Math.max(-1, follows))) / Math.PI
}

/** Plays one place again and again with new people, and notes what we would have shown: visit by visit, skill by skill, person by person. One yield per person. */
export function* shownAt(station: Station, stations: readonly Station[], world: World, after: readonly number[], people: number, rng: Rng): Generator<number, Shown[][][]> {
  const skills = skillsAt(station)
  const days = OFTEN.slice(0, Math.max(...after))
  const shown: Shown[][][] = after.map(() => skills.map(() => []))
  for (let i = 0; i < people; i++) {
    const own = rng.fork(i)
    const someone = draw(`p-lab-${i}`, own, world)
    const steps = firstSteps(someone, world, stations, own)
    const visits = [...steps, ...comeBack(someone, world, station, days, own, steps.length)]
    shownAfter(someone, visits, skills, after.map((k) => k + steps.length)).forEach((then, k) => then.forEach((one, s) => shown[k]?.[s]?.push(one)))
    yield visits.length
  }
  return shown
}

/** Each skill a place says it looks at, from what `shownAt` noted there. One that nothing there is read for is told as well: it is the word of the place that does not hold. */
export function recovered(station: Station, shown: readonly Shown[][][], people: number): LabReport['recovered'] {
  const skills = skillsAt(station)
  return claimed(station).map((skill) => {
    const s = skills.indexOf(skill)
    if (s < 0) return { station: station.id, skill, people: 0, outcome: 'breaks', says: trBoth(SAYS.unread, { skill: facet(skill).name }), after: [] }
    const after = AFTER.map((visits, k) => weighAgain(shown[k]?.[s] ?? [], visits))
    const { outcome, says } = honest(after)
    const right = (k: number): Text => of100(rightly(after[k]?.follows.value ?? 0))
    const how = trBoth(SAYS.recovered, { skill: facet(skill).name, one: right(0), n: Math.max(...AFTER), last: right(AFTER.length - 1) })
    return { station: station.id, skill, people, outcome, says: join(how, says), after }
  })
}

/** What was seen of everybody after one visit to every place: skill by skill, person by person, with the places that look at each skill. */
export interface Around {
  visits: number
  looking: ReadonlyArray<{ skill: FacetId; places: Station[] }>
  shown: Shown[][]
}

/** One visit to every place, a week apart, in an order drawn for each person. Nobody goes anywhere as long as there is one place. */
export function* shownAround(stations: readonly Station[], people: number, rng: Rng): Generator<number, Around> {
  const places = stations.filter(speaks)
  if (places.length < 2) return { visits: 0, looking: [], shown: [] }
  const skills = [...new Set(places.flatMap(skillsAt))]
  const shown: Shown[][] = skills.map(() => [])
  for (let i = 0; i < people; i++) {
    const own = rng.fork(i)
    const someone = draw(`p-lab-${i}`, own)
    const steps = firstSteps(someone, AS_ASSUMED, stations, own)
    const band = own.fork('band').pick([1, 2, 3] as const)
    const route = own.fork('route').shuffle(places).map((station, k) => visit(someone, AS_ASSUMED, { station, day: 7 * (k + 1), band, family: own.fork(`rules ${station.id}`).int(0, station.families.length - 1), index: steps.length + k }, own.fork(station.id)))
    const visits = [...steps, ...route]
    shownAfter(someone, visits, skills, [visits.length]).forEach((then) => then.forEach((one, s) => shown[s]?.push(one)))
    yield visits.length
  }
  return { visits: places.length, looking: skills.map((skill) => ({ skill, places: places.filter((p) => skillsAt(p).includes(skill)) })), shown }
}

/** How much more several places know than one. */
export function together({ visits, looking, shown }: Around, people: number): LabReport['together'] {
  return looking.map(({ skill, places }, s) => {
    const after = weighAgain(shown[s] ?? [], visits)
    const { outcome, says } = honest([after])
    const how = trBoth(places.length === 1 ? SAYS.lone : SAYS.together, { skill: facet(skill).name, one: of100(rightly(after.follows.value)), n: places.length })
    return { skill, places: places.map((p) => p.id), people, outcome, says: join(how, says), after }
  })
}
