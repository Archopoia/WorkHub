import type { Rng } from '@/core/rng'
import { trBoth, type Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { correlation, mean, sum, variance } from '../checks/numbers'
import { around, type Estimate } from '../checks/verdict'
import { phi } from '../gaussian'
import { facetStanding, newProfile, profileOf, surplus, takeIn } from '../measure'
import { familiarity, type Play } from '../practice'
import type { StudyVisit } from '../study'
import { facet } from '../taxonomy'
import { comeBack, firstSteps, leastMet, OFTEN, visit, type Outing } from './play'
import { AS_ASSUMED, draw, EASE_APART, EASE_WITHIN, HABITS, skillOn, type Inhabitant, type World } from './population'
import { skillsAt } from './reads'
import { brief, gravest, join, lies, of100, plain, type LabReport, type Outcome, type Pairs } from './report'
import type { First } from './things'

/**
 * Do people of equal skill get the same result? Every person is played twice, with the same tasks and
 * the same luck, and only one thing is changed: training, hurry, ease with games, or the world
 * itself. Whatever then differs on the sheet has nothing to do with skill.
 */

/** Between 44 and 56 of 100 pairs we call it even: the same bar the platform sets for its places. */
const EVEN = [44, 56] as const

/** What the sheet would show of some skills, one number per person and skill. */
type Shown = number[]

/** Everything that is played at one place, version by version, person by person. */
export interface Versions {
  truth: Shown[]
  /** Somebody who is new. */
  fresh: Shown[]
  /** The same person after training: read without our correction, and with it. */
  uncorrected: Shown[]
  corrected: Shown[]
  /** The same training, with our correction, in worlds where coming back gives nothing, or twice as much as we think. */
  noGain: Shown[]
  doubleGain: Shown[]
  /** The best of four visits, and the first of them. */
  best: Shown[]
  one: Shown[]
  /** Much ease with games, and little. */
  atEase: Shown[]
  illAtEase: Shown[]
  /** Training on purpose, and hurry. */
  trainer: Shown[]
  rusher: Shown[]
  /** Four visits in a year in which every skill truly grew, and in which none did. */
  grown: Shown[]
  steady: Shown[]
  /** Whether we would offer another place: to somebody who trained on purpose between two visits, and to somebody who only came back. */
  asked: boolean[]
  askedAnyway: boolean[]
}

const YEAR = [0, 122, 243, 365]

/** Plays every version of every person at one place. One yield per person, saying how many visits it took. */
export function* versions(station: Station, stations: readonly Station[], people: number, rng: Rng): Generator<number, Versions> {
  const out: Versions = { truth: [], fresh: [], uncorrected: [], corrected: [], noGain: [], doubleGain: [], best: [], one: [], atEase: [], illAtEase: [], trainer: [], rusher: [], grown: [], steady: [], asked: [], askedAnyway: [] }
  const skills = skillsAt(station)
  for (let i = 0; i < people; i++) {
    const own = rng.fork(i)
    const someone = draw(`p-lab-${i}`, own)
    const steps = firstSteps(someone, AS_ASSUMED, stations, own)
    const read = (visits: readonly StudyVisit[], opening = steps): Shown => {
      const { profile } = profileOf([...opening, ...visits])
      return skills.map((s) => facetStanding(profile, s).mean)
    }
    const band = own.fork('band').pick([1, 2, 3] as const)
    const training = trainAt(station, own)
    const plan: Outing = { station, day: 7 * HABITS.trains, band, family: training.family }
    const play = (who: Inhabitant, world: World, more: Partial<Outing>): StudyVisit => visit(who, world, { ...plan, ...more }, own)
    const known = { familiar: training.familiar }

    const trained = play(someone, AS_ASSUMED, known)
    out.truth.push(skills.map((s) => skillOn(someone, plan.day)[s]))
    out.fresh.push(read([play(someone, AS_ASSUMED, {})]))
    out.uncorrected.push(read([{ ...trained, familiar: 0 }]))
    out.corrected.push(read([trained]))
    out.noGain.push(read([play(someone, { ...AS_ASSUMED, gain: 0 }, known)]))
    out.doubleGain.push(read([play(someone, { ...AS_ASSUMED, gain: 2 * AS_ASSUMED.gain }, known)]))

    const four = comeBack(someone, AS_ASSUMED, station, OFTEN.slice(0, 4), own).map((v) => read([{ ...v, familiar: 0 }]))
    out.one.push(four[0] ?? [])
    out.best.push(skills.map((_, s) => Math.max(...four.map((f) => f[s] ?? 0))))

    const within = EASE_WITHIN * own.fork('ease').normal()
    for (const [side, into] of [[EASE_APART, out.atEase], [-EASE_APART, out.illAtEase]] as const) {
      const twin = { ...someone, person: { ...someone.person, ease: side + within } }
      into.push(read([play(twin, AS_ASSUMED, {})], firstSteps(twin, AS_ASSUMED, stations, own)))
    }

    const hard = play(someone, AS_ASSUMED, { ...known, beyond: HABITS.extra * training.familiar })
    out.trainer.push(read([hard]))
    out.rusher.push(read([play(someone, AS_ASSUMED, { beyond: HABITS.haste, stays: own.fork('leaves').chance(HABITS.leaves) ? HABITS.after : 1 })]))

    for (const [who, into] of [[{ ...someone, habit: 'learner' as const }, out.grown], [someone, out.steady]] as const) into.push(read(comeBack(who, AS_ASSUMED, station, YEAR, own)))

    // A first visit some weeks before. Then one of them trains on purpose, and the other only comes back.
    const before = profileOf([...steps, visit(someone, AS_ASSUMED, { ...plan, day: 0 }, own.fork('before'))]).profile
    out.asked.push(surplus(before, hard)?.ask ?? false)
    out.askedAnyway.push(surplus(before, trained)?.ask ?? false)
    yield 21 + 3 * steps.length
  }
  return out
}

/** Free visits, a week apart, and what the ledger makes of them for the visit that counts. */
function trainAt(station: Station, rng: Rng): { family: number; familiar: number } {
  const ledger: Play[] = []
  const draws = rng.fork('training')
  for (let k = 0; k < HABITS.trains; k++) ledger.push({ station: station.id, family: leastMet(station, ledger, draws), day: 7 * k, dose: 1, counted: false })
  const family = leastMet(station, ledger, draws)
  return { family, familiar: familiarity(ledger, { station: station.id, family, memory: station.memory }, 7 * HABITS.trains) }
}

/** How far one version of the same people is shown ahead of the other. */
export function ahead(ones: readonly number[], others: readonly number[], truth: readonly number[]): Pairs {
  const lead = ones.map((v, i) => v - (others[i] ?? 0))
  return inPairs(around(mean(lead), Math.sqrt(variance(lead) / lead.length)), others, truth)
}

/** A lead, and how often it decides who of two people of equal skill is shown ahead: that depends on how far they are shown apart anyway. */
function inPairs(lead: Estimate, shown: readonly number[], truth: readonly number[]): Pairs {
  const apart = Math.sqrt(variance(shown) * (1 - correlation(shown, truth) ** 2))
  const share = (v: number): number => 100 * phi(v / (apart * Math.SQRT2))
  return { lead: brief(lead), of100: brief({ value: share(lead.value), low: share(lead.low), high: share(lead.high) }) }
}

const even = (of100: Estimate): Outcome => lies(of100, EVEN[0], EVEN[1])

const SAYS = {
  practice: {
    en: 'At equal skill, somebody who has played here five times is shown ahead of a newcomer in “{skill}” in {ahead} of 100 pairs, and 50 is fair. Without our correction it would be {uncorrected}. If we kept the best of four visits, it would be {best}.',
    fr: 'À compétence égale, une personne qui a déjà joué ici cinq fois est montrée devant une nouvelle venue pour « {skill} » dans {ahead} paires sur 100, et 50 est juste. Sans notre correction, ce serait {uncorrected}. Si nous gardions la meilleure de quatre visites, ce serait {best}.',
  },
  groups: {
    en: 'With exactly the same “{skill}”, people who play video games a lot are shown ahead of people who hardly do in {ahead} of 100 pairs, and 50 is fair.',
    fr: 'Avec exactement la même compétence « {skill} », les personnes qui jouent beaucoup aux jeux vidéo sont montrées devant celles qui n’y jouent presque pas dans {ahead} paires sur 100, et 50 est juste.',
  },
  dealt: {
    en: 'Two newcomers have the same “{skill}”. One is dealt the rules “{one}” and the other “{other}”. The first is shown ahead in {ahead} of 100 such pairs, and 50 is fair.',
    fr: 'Deux personnes nouvelles ont la même compétence « {skill} ». L’une reçoit les règles « {one} », l’autre « {other} ». La première est montrée devant dans {ahead} paires sur 100, et 50 est juste.',
  },
  trainer: {
    en: 'Somebody who trains on purpose, and gets more out of it than others do, is shown ahead of a newcomer of equal skill in {ahead} of 100 pairs. We would ask {noticed} of 100 such people to play another place as well, and {anyway} of 100 who only came back.',
    fr: 'Une personne qui s’entraîne exprès, et en tire plus que d’autres, est montrée devant une nouvelle venue de même compétence dans {ahead} paires sur 100. Nous demanderions à {noticed} de ces personnes sur 100 de jouer aussi un autre lieu, et à {anyway} sur 100 parmi celles qui sont seulement revenues.',
  },
  told: {
    en: 'Somebody who was told how a place works, or who starts again under another name, is shown ahead of a newcomer of equal skill in {ahead} of 100 pairs. Nothing in the record gives it away.',
    fr: 'Une personne à qui l’on a expliqué un lieu, ou qui recommence sous un autre nom, est montrée devant une nouvelle venue de même compétence dans {ahead} paires sur 100. Rien dans le relevé ne le trahit.',
  },
  rusher: {
    en: 'Somebody in a hurry is shown ahead of the same person taking their time in {ahead} of 100 pairs. We take the hurry for a lack of skill.',
    fr: 'Une personne pressée est montrée devant la même personne sans hâte dans {ahead} paires sur 100. Nous prenons la hâte pour un manque de compétence.',
  },
  'more-gain': {
    en: 'If coming back helped twice as much as we think, somebody who has played five times would be shown ahead of a newcomer in {ahead} of 100 pairs, in spite of our correction.',
    fr: 'Si revenir aidait deux fois plus que nous le pensons, une personne qui a déjà joué cinq fois serait montrée devant une nouvelle venue dans {ahead} paires sur 100, malgré notre correction.',
  },
  'no-gain': {
    en: 'If coming back helped nobody, somebody who has played five times would be shown ahead of a newcomer in {ahead} of 100 pairs, because we would take off what was never there.',
    fr: 'Si revenir n’aidait personne, une personne qui a déjà joué cinq fois serait montrée devant une nouvelle venue dans {ahead} paires sur 100, car nous retirerions ce qui n’a jamais été là.',
  },
  growth: {
    en: 'Within a year somebody gets from the middle to ahead of {grew} of 100 people. After four visits the sheet shows them ahead of {shown}.',
    fr: 'En un an, une personne passe du milieu à devant {grew} personnes sur 100. Après quatre visites, la feuille la montre devant {shown}.',
  },
  late: { en: 'Real progress reaches the sheet late.', fr: 'Un vrai progrès arrive tard sur la feuille.' },
} satisfies Record<string, Text>

const column = (rows: readonly Shown[], s: number): number[] => rows.map((r) => r[s] ?? 0)

/** One version of everybody against another, in one skill. */
const against = (v: Versions, s: number, ones: readonly Shown[], others: readonly Shown[] = v.fresh): Pairs => ahead(column(ones, s), column(others, s), column(v.truth, s))

/** The skill for which a comparison is furthest from fair. */
function furthest<T extends { ahead: Estimate }>(skills: readonly T[]): T | undefined {
  const off = ({ ahead: { value } }: T): number => Math.abs(value - 50)
  return [...skills].sort((a, b) => off(b) - off(a))[0]
}

/** Training at one place, with our correction, without it, and with the best of four visits. */
export function practiceAt(station: Station, v: Versions): LabReport['practice'] {
  const skills = skillsAt(station).map((skill, s) => ({ skill, ahead: against(v, s, v.corrected).of100, uncorrected: against(v, s, v.uncorrected).of100, best: against(v, s, v.best, v.one).of100 }))
  const worst = furthest(skills)
  if (!worst) return []
  const says = trBoth(SAYS.practice, { skill: facet(worst.skill).name, ahead: plain(worst.ahead.value), uncorrected: plain(worst.uncorrected.value), best: plain(worst.best.value) })
  return [{ station: station.id, people: v.truth.length, outcome: gravest(skills.map((s) => even(s.ahead))), says, skills }]
}

/** Much and little ease with games at equal skill, at one place. */
export function groupsAt(station: Station, v: Versions): LabReport['groups'] {
  const skills = skillsAt(station).map((skill, s) => ({ skill, ahead: against(v, s, v.atEase, v.illAtEase).of100 }))
  const worst = furthest(skills)
  if (!worst) return []
  const says = trBoth(SAYS.groups, { skill: facet(worst.skill).name, ahead: plain(worst.ahead.value) })
  return [{ station: station.id, people: v.truth.length, outcome: gravest(skills.map((s) => even(s.ahead))), says, skills }]
}

/**
 * Whether the draw of the rules puts anybody ahead: the two sets that lie furthest apart at a place,
 * in the skill where it matters most. Everybody stands next to their mirror image and both are dealt
 * the same rules, so every set has met people of the same average skill.
 */
export function dealtAt(station: Station, firsts: readonly First[]): LabReport['dealt'] {
  const skills = skillsAt(station)
  const shown = firsts.map(({ visit: v }) => {
    const { profile } = takeIn(newProfile(), v)
    return skills.map((s) => facetStanding(profile, s).mean)
  })
  const found = skills.flatMap((skill, s) => {
    const at = column(shown, s)
    const sets = station.families.flatMap((name, family) => {
      const met = firsts.flatMap(({ visit: v }, i) => (i % 2 === 0 && v.deal.family === family ? [((at[i] ?? 0) + (at[i + 1] ?? 0)) / 2] : []))
      return met.length < 2 ? [] : [{ name, middle: mean(met), error: variance(met) / met.length }]
    }).sort((a, b) => b.middle - a.middle)
    const [one, other] = [sets[0], sets.at(-1)]
    if (!one || !other || one === other) return []
    const pairs = inPairs(around(one.middle - other.middle, Math.sqrt(one.error + other.error)), at, firsts.map((f) => f.someone.person.skill[skill]))
    const says = trBoth(SAYS.dealt, { skill: facet(skill).name, one: one.name, other: other.name, ahead: plain(pairs.of100.value) })
    return [{ station: station.id, skill, people: firsts.length, outcome: even(pairs.of100), says, pairs }]
  })
  return found.sort((a, b) => b.pairs.of100.value - a.pairs.of100.value).slice(0, 1)
}

/** Every version of everybody at every place. */
export type Twins = ReadonlyArray<{ station: Station; versions: Versions }>

const everybody = (all: Twins): number => sum(all.map(({ versions: v }) => v.truth.length))

/** What moves a result without any skill, over all places and skills together. */
export function twinsOf(all: Twins): LabReport['twins'] {
  const over = (pick: (v: Versions) => readonly Shown[]): Pairs => {
    const rows = all.flatMap(({ station, versions: v }) => skillsAt(station).map((_, s) => against(v, s, pick(v))))
    return { lead: middle(rows.map((r) => r.lead)), of100: middle(rows.map((r) => r.of100)) }
  }
  const often = (pick: (v: Versions) => readonly boolean[]): Text => of100(mean(all.flatMap(({ versions: v }) => pick(v).map(Number))))
  const found = { trainer: over((v) => v.trainer), told: over((v) => v.uncorrected), rusher: over((v) => v.rusher), 'more-gain': over((v) => v.doubleGain), 'no-gain': over((v) => v.noGain) }
  const asked = { noticed: often((v) => v.asked), anyway: often((v) => v.askedAnyway) }
  return (['trainer', 'told', 'rusher', 'more-gain', 'no-gain'] as const).map((twin) => {
    const pairs = found[twin]
    return { twin, people: everybody(all), outcome: even(pairs.of100), says: trBoth(SAYS[twin], { ahead: plain(pairs.of100.value), ...asked }), pairs }
  })
}

/** What a year of true progress looks like on the sheet, over all places and skills together. */
export function growthOf(all: Twins): LabReport['growth'] {
  const shown = middle(all.flatMap(({ station, versions: v }) => skillsAt(station).map((_, s) => against(v, s, v.grown, v.steady).lead)))
  // Half of it is little enough to ask for.
  const outcome = lies(shown, HABITS.grows / 2, Number.POSITIVE_INFINITY)
  const says = trBoth(SAYS.growth, { grew: of100(phi(HABITS.grows)), shown: of100(phi(shown.value)) })
  return [{ people: everybody(all), outcome, says: outcome === 'holds' ? says : join(says, SAYS.late), grew: HABITS.grows, shown }]
}

/** The middle of several ranges. Each is as wide as if it stood alone, because the same people may stand behind all of them. */
function middle(ranges: readonly Estimate[]): Estimate {
  const of = (pick: (r: Estimate) => number): number => mean(ranges.map(pick))
  return brief({ value: of((r) => r.value), low: of((r) => r.low), high: of((r) => r.high) })
}
