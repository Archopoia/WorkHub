import type { Rng } from '@/core/rng'
import { trBoth, type Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { drift } from '../checks/drift'
import { fairness } from '../checks/fairness'
import { foretell, type Foretold } from '../checks/foretell'
import { mean, shareBelow } from '../checks/numbers'
import { practice } from '../checks/practice'
import { heaps, resultsOf, type Result } from '../checks/results'
import { phi } from '../gaussian'
import { wilson } from '../interval'
import type { Participant, Study, StudyVisit } from '../study'
import { givenIn, inBatches, recall, weekly, type Given } from './monitors'
import { comeBack, INVITED, visit } from './play'
import { AS_ASSUMED, draw, pairedLuck, type Inhabitant, type World } from './population'
import { skillsAt } from './reads'
import { gravest, join, of100, plain, short, type LabReport, type Outcome, type Told } from './report'
import type { First } from './things'

/**
 * Faults put in on purpose. A crowd plays the place with the fault and without it, and from these two
 * crowds many stories are drawn: some months in which all is well, then the fault. What counts is how
 * often our own watch notices within half a year, how long that takes, and how often it calls when
 * nothing is wrong.
 */

/** Newcomers a week at a place that is much visited, and at one that is not. */
const PACES = [100, 25] as const
/** Newcomers who have been there before the fault begins, and the weeks our watch has from then on. */
const BEFORE = 1000
const HALF_YEAR = 26
const YEAR = 52
/** Fewer people than this in a crowd, and every story would be about the same few. */
const CROWD = 120

/** How much harder the place gets, for everybody or on touch screens, in standard deviations. */
const HARDER = 0.3
const TOUCH = 0.5

/** One person's visits, in the two forms our checks need. */
interface Seen {
  given: Given[]
  results: Result[]
}

interface Change {
  /** The world everybody lives in, and the one that people on touch screens live in when it is another. */
  world?: World
  touch?: World
  /** Everybody has been told how the first set of rules works. */
  told?: boolean
  /** Another place that looks at the same skill and is in order. They go there first. */
  sister?: Station | undefined
}

/**
 * The same people every time, so that nothing but the fault is different. Everybody stands next to
 * their mirror image: stories draw from this crowd again and again, and would otherwise take its own
 * luck for a change.
 */
function* crowd(station: Station, people: number, rng: Rng, { world = AS_ASSUMED, touch = world, told = false, sister }: Change = {}): Generator<number, Seen[]> {
  const own: Participant[] = []
  for (let i = 0; i < people; i++) {
    const pair = Math.floor(i / 2)
    const luck = pairedLuck(rng, i)
    const someone = draw(`p-lab-${i}`, luck)
    const family = told ? 0 : pair % station.families.length
    const band = ([1, 2, 3] as const)[Math.floor(pair / station.families.length) % 3] ?? 2
    const elsewhere = sister ? [visit(someone, AS_ASSUMED, { station: sister, day: 0, band, family: pair % sister.families.length }, luck.fork('sister'))] : []
    const here = visit(someone, someone.device === 'touch' ? touch : world, { station, day: 7, band, family, knows: told ? 1 : 0, index: elsewhere.length }, luck)
    own.push(asParticipant(someone, [...elsewhere, here]))
    yield 1 + elsewhere.length
  }
  return seenBy(own)
}

/** People who come once and are then drawn by lot to come again five weeks later. */
function* comers(station: Station, people: number, world: World, rng: Rng): Generator<number, Seen[]> {
  const own: Participant[] = []
  for (let i = 0; i < people; i++) {
    const luck = pairedLuck(rng, i)
    const someone = draw(`p-lab-${i}`, luck, world)
    own.push(asParticipant(someone, comeBack(someone, world, station, [0, 7 * AGAIN], luck).map((v, k) => (k === 0 ? v : { ...v, measures: { ...v.measures, [INVITED]: 1 } }))))
    yield 2
  }
  return seenBy(own)
}
const AGAIN = 5

function asParticipant(someone: Inhabitant, visits: StudyVisit[]): Participant {
  return { person: someone.id, visits, background: {}, outside: {} }
}

const asStudy = (people: Participant[]): Study => ({ name: 'A crowd', source: 'synthetic', madeOn: '', people })

function seenBy(people: Participant[]): Seen[] {
  const study = asStudy(people)
  const all = resultsOf(study)
  const results = heaps(all, (r) => r.person)
  const given = heaps(givenIn(study, all), (g) => g.person)
  return people.map(({ person }) => ({ given: given.get(person) ?? [], results: results.get(person) ?? [] }))
}

/** One set of rules in a story: what newcomers do before the fault, what some of them do after it, and how many. */
interface Side {
  sound: readonly number[]
  changed: readonly number[]
  share: number
}

/** Newcomers of one set of rules in one week, dealt out evenly. */
const dealt = (week: number, pace: number, sets: number): number => Math.floor(((week + 1) * pace) / sets) - Math.floor((week * pace) / sets)

/**
 * The weekly watch over one story: weeks until it calls, null when it stays silent. A story in which
 * it had called before the fault was there is left out; needless alarms are counted on their own.
 */
function noticed(sides: readonly Side[], pace: number, weeks: number, rng: Rng): number | null | 'before' {
  const from = Math.ceil(BEFORE / pace)
  let first: number | null = null
  for (const { sound, changed, share } of sides) {
    const story = Array.from({ length: from + weeks }, (_, week) => Array.from({ length: dealt(week, pace, sides.length) }, () => rng.pick(week >= from && rng.chance(share) ? changed : sound)))
    const batches = inBatches(story)
    const { alarm } = weekly(batches.map((b) => b.own))
    const week = alarm === null ? null : (batches[alarm]?.upTo ?? null)
    if (week !== null && week < from) return 'before'
    if (week !== null && (first === null || week - from + 1 < first)) first = week - from + 1
  }
  return first
}

/** What became of many stories at one place and one pace, and the share of them in which a check of ours stopped with an error. */
export type After = Told & { stopped: number }

/** One story: the weeks until a check called, null when it stayed silent, or that it ended with an error instead of an answer. */
type Try = number | null | 'stopped'

/** How often and how soon it was noticed. A check that stops has noticed nothing. */
function told(newcomers: number, tries: readonly Try[]): After {
  const found = tries.filter((t) => typeof t === 'number')
  // None are left when every story called before its fault was there. Then nothing was noticed either.
  const often = found.length / Math.max(1, tries.length)
  // By then half of all stories had been noticed, those that nobody ever noticed included.
  const weeks = often > HALF ? Math.round(shareBelow([...found].sort((a, b) => a - b), HALF / often)) : null
  return { newcomers, found: short(often), weeks, stopped: short(tries.filter((t) => t === 'stopped').length / Math.max(1, tries.length)) }
}

/** The first of these weeks by which a check had noticed. The last one is asked first, because a check that is still silent then never spoke. */
export function firstWeek(weeks: readonly number[], noticedBy: (week: number) => boolean): Try {
  let first: number | null = null
  try {
    for (const week of [...weeks].reverse()) {
      if (!noticedBy(week)) break
      first = week
    }
  } catch {
    // That one of our checks cannot cope with a crowd is a finding, and no reason to end the run.
    return first ?? 'stopped'
  }
  return first
}

const FAULTS = ['many', 'few', 'harder', 'quiet', 'expected', 'touch', 'gain'] as const
export type Fault = (typeof FAULTS)[number]

const WHAT: Record<Fault, Text> = {
  many: { en: 'Four in ten newcomers have been told how one set of rules works.', fr: 'Quatre personnes nouvelles sur dix se sont fait expliquer un des jeux de règles.' },
  few: { en: 'One in ten newcomers has been told how one set of rules works.', fr: 'Une personne nouvelle sur dix s’est fait expliquer un des jeux de règles.' },
  harder: {
    en: 'A new version has made the place harder. Somebody in the middle now does as well as people used to who were ahead of only {middle} of 100.',
    fr: 'Une nouvelle version a rendu le lieu plus difficile. Une personne du milieu réussit maintenant comme celles qui n’étaient devant que {middle} personnes sur 100.',
  },
  quiet: { en: 'Nothing is wrong for a whole year.', fr: 'Tout va bien pendant une année entière.' },
  expected: {
    en: 'Nothing is wrong for a whole year, and newcomers are held against what our numbers expect of them.',
    fr: 'Tout va bien pendant une année entière, et les personnes nouvelles sont comparées à ce que nos nombres attendent d’elles.',
  },
  touch: {
    en: 'The place is harder on touch screens. Somebody in the middle does as well there as people with a keyboard who are ahead of only {middle} of 100.',
    fr: 'Le lieu est plus difficile sur écran tactile. Une personne du milieu y réussit comme celles au clavier qui ne sont devant que {middle} personnes sur 100.',
  },
  gain: { en: 'Coming back helps twice as much as we think.', fr: 'Revenir aide deux fois plus que nous le pensons.' },
}

const SAYS = {
  usually: {
    en: 'With {newcomers} newcomers a week we notice within half a year in {found} of {of} such cases, usually after {weeks} weeks.',
    fr: 'Avec {newcomers} personnes nouvelles par semaine, nous le remarquons en moins de six mois dans {found} cas sur {of}, d’habitude après {weeks} semaines.',
  },
  seldom: {
    en: 'With {newcomers} newcomers a week we notice within half a year in {found} of {of} such cases.',
    fr: 'Avec {newcomers} personnes nouvelles par semaine, nous le remarquons en moins de six mois dans {found} cas sur {of}.',
  },
  quiet: {
    en: 'With {newcomers} newcomers a week we raise an alarm all the same in {found} of {of} such years.',
    fr: 'Avec {newcomers} personnes nouvelles par semaine, nous donnons quand même l’alerte dans {found} années sur {of}.',
  },
  less: { en: 'With {newcomers} a week it is {found}.', fr: 'Avec {newcomers} par semaine, c’est {found}.' },
  worst: { en: 'The place where this goes least well is “{place}”, with {found} of 100.', fr: 'Le lieu où cela se passe le moins bien est « {place} », avec {found} sur 100.' },
  stopped: {
    en: 'In {found} of 100 such cases our own check stopped with an error instead of answering.',
    fr: 'Dans {found} cas sur 100, notre propre vérification s’est arrêtée sur une erreur au lieu de répondre.',
  },
  alone: {
    en: 'No other place looks at the same skill yet, so we cannot tell an unfair place from people who truly differ.',
    fr: 'Aucun autre lieu ne regarde encore la même compétence, et nous ne pouvons pas distinguer un lieu injuste de personnes vraiment différentes.',
  },
} satisfies Record<string, Text>

/** Noticed in eight cases out of ten is enough. Less than every second one is no watch. */
const ENOUGH = 0.8
const HALF = 0.5
/** One needless alarm in four years is bearable, and one every second year is not. */
const BEARABLE = 0.25

/** Years without a fault. What is counted there is an alarm that nobody needed. */
const QUIET: readonly Fault[] = ['quiet', 'expected']

/** Stories told of each fault, at every place and pace: as many as the crowd is good for. The two checks that go through everybody's whole record take long, so they get fewer. */
function trialsOf(fault: Fault, people: number): number {
  const stories = Math.min(200, Math.max(20, Math.round(people / 4)))
  return Math.round(stories * { many: 1, few: 1, harder: 1, quiet: 1, expected: 0.5, touch: 0.05, gain: 0.05 }[fault])
}

/** Stories it takes before a place is judged by its own. */
const ENOUGH_ALONE = 20

/** Judged by the share of so many stories. Luck decides a handful of them, so a few stay open whatever they say. */
function judged(fault: Fault, found: number, of: number): Outcome {
  const { low, high } = wilson(found * of, of)
  if (QUIET.includes(fault)) return low > HALF ? 'breaks' : found <= BEARABLE && high < HALF ? 'holds' : 'open'
  return high < HALF ? 'breaks' : found >= ENOUGH && low > HALF ? 'holds' : 'open'
}

/** One finding for each fault, over all places together, with the place where our watch did least well. `people` stood in each crowd. */
export function faultsOf(all: ReadonlyArray<{ station: Station; found: Record<Fault, After[]> }>, people: number): LabReport['faults'] {
  const places = all.map((a) => a.station)
  return FAULTS.map((fault) => {
    const quiet = QUIET.includes(fault)
    const trials = trialsOf(fault, people)
    const at = all.map(({ station, found }) => ({ station: station.id, after: found[fault] }))
    const of = Math.min(100, trials * all.length)
    const share = (k: number): number => mean(at.map((a) => a.after[k]?.found ?? 0))
    const weeks = at.map((a) => a.after[0]?.weeks ?? null).filter((w) => w !== null)
    const kind = quiet ? 'quiet' : share(0) > HALF && weeks.length > 0 ? 'usually' : 'seldom'
    const says = [
      trBoth(WHAT[fault], { middle: of100(phi(-(fault === 'touch' ? TOUCH : HARDER))) }),
      trBoth(SAYS[kind], { newcomers: PACES[0], found: plain(of * share(0)), of, weeks: plain(mean(weeks)) }),
      trBoth(SAYS.less, { newcomers: PACES[1], found: plain(of * share(1)) }),
    ]
    const each = at.map((a) => a.after[0]?.found ?? 0)
    // A handful of stories says nothing about a single place, only about all of them together.
    const apart = trials >= ENOUGH_ALONE
    const least = quiet ? Math.max(...each) : Math.min(...each)
    const worst = places[each.indexOf(least)]
    if (apart && places.length > 1 && worst) says.push(trBoth(SAYS.worst, { place: worst.name, found: of100(least) }))
    if (fault === 'touch' && places.every((p) => !sisterOf(p, places))) says.push(SAYS.alone)
    const stopped = mean(at.flatMap((a) => a.after.map((x) => x.stopped)))
    if (stopped > 0) says.push(trBoth(SAYS.stopped, { found: of100(Math.max(stopped, 0.01)) }))
    return {
      fault, people: Math.max(CROWD, people) * all.length, trials, stopped: short(stopped),
      outcome: gravest(apart ? each.map((e) => judged(fault, e, trials)) : [judged(fault, mean(each), trials * all.length)]),
      says: join(...says), at: at.map(({ station, after }) => ({ station, after: after.map(({ stopped: _, ...rest }) => rest) })),
    }
  })
}

/** Another place that looks at the main skill of this one. */
function sisterOf(station: Station, stations: readonly Station[]): Station | undefined {
  const [main] = skillsAt(station)
  return stations.find((s) => s.id !== station.id && main !== undefined && skillsAt(s).includes(main))
}

/**
 * Every fault at one place. `firsts` are first visits there with nothing wrong, as many as there are.
 * Yields the visits that were played, and nothing at all after each longer look through them.
 */
export function* faultsAt(station: Station, stations: readonly Station[], firsts: readonly First[], people: number, rng: Rng): Generator<number, Record<Fault, After[]>> {
  const many = Math.max(CROWD, people)
  const healthy = yield* crowd(station, many, rng)
  const informed = yield* crowd(station, Math.ceil(many / station.families.length), rng, { told: true })
  const hard = yield* crowd(station, many, rng, { world: { ...AS_ASSUMED, harder: HARDER } })
  const at = (seen: readonly Seen[], family: number): number[] => seen.flatMap((s) => s.given.filter((g) => g.family === family).map((g) => g.at))
  const sound = station.families.map((_, f) => at(healthy, f))
  const inOrder = sound.map((s): Side => ({ sound: s, changed: s, share: 0 }))
  const known = (share: number): Side[] => inOrder.map((s, f) => (f === 0 ? { ...s, changed: at(informed, 0), share } : s))
  const watched = (fault: Fault, sides: readonly Side[], weeks = HALF_YEAR): After[] =>
    PACES.map((pace) => {
      const luck = rng.fork(`${fault} ${pace}`)
      return told(pace, Array.from({ length: trialsOf(fault, people) }, (_, k) => noticed(sides, pace, weeks, luck.fork(k))).filter((t) => t !== 'before'))
    })
  const weekByWeek = {
    many: watched('many', known(0.4)),
    few: watched('few', known(0.1)),
    harder: watched('harder', sound.map((s, f) => ({ sound: s, changed: at(hard, f), share: 1 }))),
    quiet: watched('quiet', inOrder, YEAR).map((a) => ({ ...a, weeks: null })),
  }
  yield 0

  // The check that holds newcomers against what we expect of them. It would notice the luck of a small crowd, so its years draw from the largest one there is.
  const newcomers = [...heaps(foretell(asStudy(firsts.map(({ someone, visit: v }) => asParticipant(someone, [v])))), (f) => f.person).values()]
  const expected: After[] = []
  for (const pace of PACES) {
    const luck = rng.fork(`expected ${pace}`)
    const alarms = Array.from({ length: trialsOf('expected', people) }, (_, k) => {
      const own = luck.fork(k)
      const rows = Array.from({ length: YEAR * pace }, (_, i) => own.pick(newcomers).map((f): Foretold => ({ ...f, person: `${i}`, day: Math.floor((7 * i) / pace) }))).flat()
      return firstWeek([YEAR], () => drift(rows).some((d) => d.numbers !== null && d.numbers.since !== null))
    })
    expected.push({ ...told(pace, alarms), weeks: null })
    yield 0
  }

  const uneven = yield* crowd(station, many, rng, { touch: { ...AS_ASSUMED, harder: TOUCH }, sister: sisterOf(station, stations) })
  const touch = yield* crowds(trialsOf('touch', people), rng.fork('touch'), (pace, own) => {
    const comes = Array.from({ length: HALF_YEAR * pace }, (_, i) => own.pick(uneven).results.map((r): Result => ({ ...r, person: `${i}` })))
    return firstWeek([4, 8, 13, HALF_YEAR], (weeks) => fairness(comes.slice(0, weeks * pace).flat()).some((f) => f.station === station.id && f.grouped.id === 'device' && f.verdict === 'act'))
  })

  const twice = yield* comers(station, many, { ...AS_ASSUMED, gain: 2 * AS_ASSUMED.gain }, rng.fork('comers'))
  const gain = yield* crowds(trialsOf('gain', people), rng.fork('gain'), (pace, own) => {
    // Every fifth newcomer is drawn by lot to come again.
    const comes = Array.from({ length: HALF_YEAR * pace }, (_, i) => ({ seen: own.pick(twice), person: `${i}`, week: Math.floor(i / pace), again: i % 5 === 0 ? Math.floor(i / pace) + AGAIN : Number.POSITIVE_INFINITY }))
    return firstWeek([13, HALF_YEAR], (weeks) => {
      const results = comes.flatMap((c) => c.seen.results.filter((r) => (r.first ? c.week : c.again) < weeks).map((r) => ({ ...r, person: c.person })))
      const given = comes.flatMap((c) => c.seen.given.filter((g) => (g.fresh ? c.week : c.again) < weeks).map((g) => ({ ...g, person: c.person })))
      return (
        recall(given).some((r) => r.verdict === 'act' && r.numbers !== null && r.numbers.drawn.value > HALF) ||
        practice(results).some((r) => r.station !== null && r.verdict === 'act' && r.numbers !== null && r.numbers.gain.low > r.numbers.assumed)
      )
    })
  })
  return { ...weekByWeek, expected, touch, gain }
}

/** A few long looks at each pace, one slice each. */
function* crowds(trials: number, rng: Rng, look: (pace: number, rng: Rng) => Try): Generator<number, After[]> {
  const out: After[] = []
  for (const pace of PACES) {
    const tries: Try[] = []
    for (let k = 0; k < trials; k++) {
      tries.push(look(pace, rng.fork(`${pace} ${k}`)))
      yield 0
    }
    out.push(told(pace, tries))
  }
  return out
}
