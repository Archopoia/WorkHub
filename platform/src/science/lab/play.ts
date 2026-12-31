import type { Rng } from '@/core/rng'
import { PLACES_AT_MOST, SKILLS_AT_MOST } from '@/quests/model'
import { replay, type Band, type Station } from '@/stations/contract'
import type { StationId } from '../evidence'
import { familiarity, mayCount, PRACTICE, stillGood, type Play } from '../practice'
import { scored } from '../checks/results'
import type { Study, StudyVisit } from '../study'
import { facet, FACET_IDS, type FacetId } from '../taxonomy'
import { arrive, AS_ASSUMED, draw, HABIT_IDS, HABITS, skillOn, type Habit, type Inhabitant, type World } from './population'
import { claimed, isOpening, speaks } from './reads'

/**
 * Lets invented people play the real rules: one visit at a time for the trials, or a whole
 * population through the weeks, with the same ledger, the same rests and the same dealing of rules as
 * everybody else.
 */

/** One visit, as it was planned. */
export interface Outing {
  station: Station
  day: number
  band: Band
  family: number
  /** How well the ledger thinks the place is known, and how well it truly is: people can be told things. */
  familiar?: number
  knows?: number
  /** Standing on this day that has nothing to do with skill. */
  beyond?: number
  /** Share of the visit after which the person leaves. */
  stays?: number
  /** Skills the visit is asked about, or everything the place looks at. */
  about?: FacetId[]
  free?: boolean
  counted?: boolean
  index?: number
  /** They have met these rules before, so nothing has to be shown to them. */
  met?: boolean
}

/** Plays a place by its own rules. The same `rng` gives the same task and the same luck, so two versions of one person can be compared. */
export function visit(someone: Inhabitant, world: World, outing: Outing, rng: Rng): StudyVisit {
  // Some parts of a place exist for one skill alone, and are left out unless somebody asks about it.
  const { station, day, band, family, familiar = 0, knows = familiar, beyond = 0, stays = 1, about = claimed(station), free = false, counted = !free, index = 0, met = false } = outing
  const deal = { seed: rng.fork('form').int(1, 2 ** 31 - 1), band, family, free, ...(free ? {} : { about }) }
  const form = station.rules.deal(deal)
  const whole = station.policy(form, arrive(someone, world, { station: station.id, day, knows, beyond }, rng.fork('day')), rng.fork('hands'))
  const record = stays < 1 ? whole.slice(0, Math.ceil(stays * whole.length)) : whole
  const { evidence, commitments, measures } = station.rules.read(form, record)
  return {
    station: station.id,
    edition: station.edition,
    deal,
    day,
    index,
    familiar,
    dose: stays < 1 ? station.rules.progress(form, replay(station.rules, form, record)) : 1,
    counted: counted && evidence.some((e) => e.of > 0),
    evidence,
    commitments,
    measures,
    conditions: { frameTime: 1 / 60, device: someone.device, lang: someone.lang, away: 0, grasp: met ? 'known' : 'shown' },
  }
}

/** The set of rules somebody has met least at a place. Among equals the draw is even. */
export function leastMet(station: Station, met: readonly Play[], rng: Rng): number {
  const doses = station.families.map((_, family) => met.filter((p) => p.station === station.id && p.family === family).reduce((sum, p) => sum + p.dose, 0))
  const least = Math.min(...doses)
  return rng.pick(doses.flatMap((dose, family) => (dose === least ? [family] : [])))
}

/** The other places that show what this one is built for, as the ledger sees them: two skills we cannot tell apart are one. */
function sistersOf(station: Station, stations: readonly Station[]): StationId[] {
  const skills = (s: Station, least: number): FacetId[] => FACET_IDS.filter((f) => (s.claims[f] ?? 0) >= least).map((f) => facet(f).mergedWith ?? f)
  const main = skills(station, 1)
  return stations.filter((s) => s.id !== station.id && skills(s, 0.01).some((f) => main.includes(f))).map((s) => s.id)
}

/** Days on which the ledger lets one place count as often as it ever will: four times a year. */
export const OFTEN = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => Math.floor(k / PRACTICE.perYear) * 365 + (k % PRACTICE.perYear) * PRACTICE.rest)

/** Visits of one person to one place on given days, dealt and written down as the platform would. */
export function comeBack(someone: Inhabitant, world: World, station: Station, days: readonly number[], rng: Rng, index = 0): StudyVisit[] {
  const band = rng.fork('band').pick([1, 2, 3] as const)
  const ledger: Play[] = []
  return days.map((after, k) => {
    const day = someone.arrived + after
    const own = rng.fork(`visit ${k}`)
    const family = leastMet(station, ledger, own.fork('rules'))
    const familiar = familiarity(ledger, { station: station.id, family, memory: station.memory }, day)
    const met = ledger.some((p) => p.family === family)
    ledger.push({ station: station.id, family, day, dose: 1, counted: true })
    return visit(someone, world, { station, day, band, family, familiar, index: index + k, met }, own)
  })
}

/** The first steps, for everybody who is about to play anything else. */
export function firstSteps(someone: Inhabitant, world: World, stations: readonly Station[], rng: Rng): StudyVisit[] {
  return stations.filter(isOpening).map((station, index) => visit(someone, world, { station, day: someone.arrived, band: 2, family: 0, index }, rng.fork(`first steps ${station.id}`)))
}

/** A population and the time it is given. */
export interface Life {
  people: number
  weeks: number
  world?: World
  /** How often each habit comes, in any unit. Everybody is usual when nothing is said. */
  habits?: Partial<Record<Habit, number>>
}

/** Where a life stands, for a page that shows it. */
export interface Lived {
  /** Weeks that are over, out of all of them. */
  week: number
  weeks: number
  visits: number
}

/** The name under which a visit is noted that somebody was drawn by lot to make. Those who come back by themselves are a special crowd. */
export const INVITED = 'lab.invited'

/** How often people do what. None of it is known; the numbers make every rule of the ledger matter. */
const OFTENNESS = {
  /** Look around before they apply for the first time. */
  looksFirst: 0.25,
  /** In any later week: look around, or apply again. */
  looks: 0.03,
  applies: 0.04,
  /** Go again although an earlier visit still speaks for them: after a day that went well, and after one that did not. */
  again: 0.1,
  disappointed: 0.5,
  /** Drawn by lot to come back, and after how many weeks. */
  invited: 0.2,
  after: 5,
} as const

/** A place on the road of a job, and the skills of the job it is asked about. Looking around asks about nothing. */
type Stop = Pick<Outing, 'station' | 'about'>

/** A job asks about a few skills, and its road leads to places that look at them. */
function road(places: readonly Station[], choices: Rng): Stop[] {
  const asks = choices.shuffle([...new Set(places.flatMap(claimed))]).slice(0, choices.int(1, SKILLS_AT_MOST))
  const stops = places.map((station) => ({ station, about: claimed(station).filter((f) => asks.includes(f)) })).filter(({ about }) => about.length > 0)
  return choices.shuffle(stops).slice(0, choices.int(1, PLACES_AT_MOST))
}

interface Alive {
  someone: Inhabitant
  rng: Rng
  choices: Rng
  visits: StudyVisit[]
  /** What the platform knows they played, and what others told them. */
  ledger: Play[]
  heard: Play[]
  plans: Map<number, Array<(day: number) => void>>
}

/**
 * Lets a population live through the weeks: they arrive, look around, apply, come back, tell
 * others. One week is one slice, so that a page can show how far it has come. What comes out has the
 * shape of any other study.
 */
export function* live(stations: readonly Station[], life: Life, rng: Rng): Generator<Lived, Study> {
  const { people, weeks, world = AS_ASSUMED, habits = { usual: 1 } } = life
  const places = stations.filter(speaks)
  const everybody = Array.from({ length: people }, (_, i): Alive => {
    const own = rng.fork(`person ${i}`)
    const choices = own.fork('choices')
    const habit = HABIT_IDS[choices.weighted(HABIT_IDS.map((h) => habits[h] ?? 0))] ?? 'usual'
    const arrived = 7 * choices.int(0, Math.floor(0.75 * weeks)) + choices.int(0, 6)
    return { someone: draw(`p-lab-${String(i).padStart(5, '0')}`, own, world, habit, arrived), rng: own, choices, visits: [], ledger: [], heard: [], plans: new Map() }
  })

  const go = (a: Alive, stop: Stop, day: number, band: Band, as: { free?: boolean; counted?: boolean; invited?: boolean }): StudyVisit => {
    const { someone, choices, ledger, heard } = a
    const { station } = stop
    const own = a.rng.fork(`visit ${a.visits.length}`)
    const family = leastMet(station, ledger, own.fork('rules'))
    const where = { station: station.id, family, memory: station.memory, sisters: sistersOf(station, places) }
    const familiar = familiarity(ledger, where, day)
    const hurried = someone.habit === 'rusher'
    const made = visit(someone, world, {
      ...stop, day, band, family, familiar,
      knows: heard.length > 0 ? familiarity([...ledger, ...heard], where, day) : familiar,
      beyond: hurried ? HABITS.haste : someone.habit === 'trainer' ? HABITS.extra * familiar : 0,
      stays: hurried && choices.chance(HABITS.leaves) ? HABITS.after : 1,
      free: as.free ?? false, counted: as.counted ?? false, index: a.visits.length,
      met: ledger.some((p) => p.station === station.id && p.family === family),
    }, own)
    if (as.invited) made.measures = { ...made.measures, [INVITED]: 1 }
    a.visits.push(made)
    const play: Play = { station: station.id, family, day, dose: made.dose, counted: made.counted }
    ledger.push(play)
    if (someone.habit === 'sharer') for (let k = 0; k < HABITS.tells; k++) choices.pick(everybody).heard.push({ ...play, dose: 1, counted: false })
    return made
  }

  const count = (a: Alive, stop: Stop, day: number, band: Band, invited = false): void => {
    const { station } = stop
    if (!mayCount(a.ledger, station.id, day).counts) return
    const made = go(a, stop, day, band, { counted: true, invited })
    const first = a.visits.filter((v) => v.station === station.id && v.counted).length === 1
    if (made.counted && first && a.choices.chance(OFTENNESS.invited)) {
      const week = Math.floor(day / 7) + OFTENNESS.after
      a.plans.set(week, [...(a.plans.get(week) ?? []), (then) => count(a, stop, then, band, true)])
    }
  }

  const apply = (a: Alive, stops: readonly Stop[], day: number, band: Band): void => {
    for (const stop of stops) {
      const { id } = stop.station
      const last = a.visits.filter((v) => v.station === id && v.counted).at(-1)
      if (last && stillGood(a.ledger, id, day) && !a.choices.chance(wentWell(last) ? OFTENNESS.again : OFTENNESS.disappointed)) continue
      count(a, stop, day, band)
    }
  }

  let visits = 0
  for (let week = 0; week < weeks; week++) {
    for (const a of everybody) {
      const { someone, choices } = a
      const came = Math.floor(someone.arrived / 7)
      if (week < came) continue
      const day = week === came ? someone.arrived : 7 * week + choices.int(0, 6)
      if (week === came) a.visits.push(...firstSteps(someone, world, stations, a.rng))
      a.plans.get(week)?.forEach((plan) => plan(day))
      const band = choices.pick([1, 2, 3] as const)
      const applies = week === came || choices.chance(OFTENNESS.applies)
      const stops = applies ? road(places, choices) : []
      if (someone.habit === 'trainer') {
        // They pick the job first, play its places again and again, and only then let it count.
        for (let k = 0; applies && k <= HABITS.trains; k++) {
          const plan = (then: number): void => (k < HABITS.trains ? stops.forEach((s) => go(a, s, then, band, { free: true })) : apply(a, stops, then, band))
          if (k === 0) plan(day)
          else a.plans.set(week + k, [...(a.plans.get(week + k) ?? []), plan])
        }
        continue
      }
      if (choices.chance(week === came ? OFTENNESS.looksFirst : OFTENNESS.looks)) go(a, { station: choices.pick(places) }, day, band, { free: true })
      apply(a, stops, day, band)
    }
    visits = everybody.reduce((sum, a) => sum + a.visits.length, 0)
    yield { week: week + 1, weeks, visits }
  }
  return {
    name: 'Invented people, week by week',
    source: 'synthetic',
    madeOn: stations.map((s) => `${s.id} ${s.edition}`).join(', '),
    people: everybody.filter((a) => a.visits.length > 0).map(({ someone, visits: own }) => ({ person: someone.id, visits: own, background: { ...someone.background }, outside: {}, truth: skillOn(someone, someone.arrived) })),
  }
}

/** Whether more than half of what could come off did. */
function wentWell(made: StudyVisit): boolean {
  const pieces = [...scored(made.evidence).values()].flat()
  return 2 * pieces.reduce((sum, e) => sum + e.hits, 0) > pieces.reduce((sum, e) => sum + e.of, 0)
}
