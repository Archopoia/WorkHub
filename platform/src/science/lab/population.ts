import type { Rng } from '@/core/rng'
import type { EvidenceKind, StationId, VisitConditions } from '../evidence'
import { ASSUMPTIONS } from '../measure'
import { drawPerson, present, type Person, type Presence } from '../people'
import { PRACTICE } from '../practice'
import { FACET_IDS, type FacetId } from '../taxonomy'

/**
 * Invented people and the worlds they live in.
 *
 * Their true skills are known, so everything the platform says about them can be held against the
 * truth. That tries our own machinery. It says nothing about real people.
 */

/**
 * What is true in an invented world. The platform believes in the first one below. All others are
 * there to find out what happens when it is wrong.
 */
export interface World {
  /** What knowing a place by heart gives, in standard deviations. */
  gain: number
  /** Share of ease with games in everything that comes from play. */
  ease: number
  /** How many times as large as we think the knack for a single place is, and the form of the day. */
  knack: number
  day: number
  /** Whether skills go together as the taxonomy says, or have nothing to do with one another. */
  related: boolean
  /** How much harder every place is than its numbers say, in standard deviations. */
  harder: number
  /** Whether places only show how well they happen to suit somebody. That is as steady as a skill, and has nothing to do with one. */
  hollow: boolean
}

/** The world as the platform sees it. */
export const AS_ASSUMED: World = Object.freeze({ gain: PRACTICE.gain, ease: ASSUMPTIONS.ease, knack: 1, day: 1, related: true, harder: 0, hollow: false })

/**
 * How somebody goes about it.
 * learner: every skill truly grows. trainer: plays a place again and again before it counts.
 * sharer: tells others how a place works. rusher: wants to be done, and often leaves early.
 */
export const HABIT_IDS = ['usual', 'learner', 'trainer', 'sharer', 'rusher'] as const
export type Habit = (typeof HABIT_IDS)[number]

/**
 * How strong these habits are. Only the trainer's extra has a source: in published studies, training
 * on purpose added .4 to .5 to what repeating a task gives anyway. The others are guesses, chosen
 * large enough to matter.
 */
export const HABITS = Object.freeze({
  /** What a learner's skills grow by in a year, in standard deviations. */
  grows: 1,
  /** Free visits before one that counts, a week apart, and what training on purpose adds to the usual gain. */
  trains: 5,
  extra: 0.45,
  /** People a sharer tells after every visit. */
  tells: 3,
  /** What hurry costs, how often somebody in a hurry leaves early, and the share of the visit after which they do. */
  haste: -0.6,
  leaves: 0.5,
  after: 0.6,
})

export const GAMING = ['under-1', '1-to-7', 'over-7'] as const
/** How far people who play a lot and people who hardly play lie from the middle in their ease with games. No study tells; this is a round guess. */
export const EASE_APART = 0.75
/** How much ease differs among people who play equally long, so that everybody together differs by 1. */
export const EASE_WITHIN = Math.sqrt(1 - (2 / 3) * EASE_APART ** 2)

/** Older people play less, on average. Whatever a place does to them comes through that alone. */
const AGES = { groups: ['under-30', '30-to-44', '45-and-over'], given: { 'under-1': [2, 3, 5], '1-to-7': [1, 1, 1], 'over-7': [5, 3, 2] } } as const

/** One invented person, from the day they arrive. */
export interface Inhabitant {
  id: string
  /** Who they are on the day they arrive. */
  person: Person
  /** Whom they slowly become: people change, and the platform counts on it. */
  later: Record<FacetId, number>
  arrived: number
  habit: Habit
  /** What they would show at places that show no skill. */
  suited: Rng
  background: { gaming: (typeof GAMING)[number]; age: string; sex: string }
  device: VisitConditions['device']
  lang: VisitConditions['lang']
}

/**
 * Draws somebody. Groups differ in their ease with games and never in skill, so every difference
 * between groups in what we show is our own doing. Sex, language and controls make no difference at
 * all: a check that finds one there is wrong.
 */
export function draw(id: string, rng: Rng, world: World = AS_ASSUMED, habit: Habit = 'usual', arrived = 0): Inhabitant {
  const skills = (of: Rng): Person => drawPerson(of, world.related ? {} : Object.fromEntries(FACET_IDS.map((f) => [f, of.normal()])))
  const person = skills(rng.fork('person'))
  const life = rng.fork('life')
  const gaming = life.pick(GAMING)
  return {
    id,
    person: { ...person, ease: (GAMING.indexOf(gaming) - 1) * EASE_APART + EASE_WITHIN * person.ease },
    later: skills(rng.fork('later')).skill,
    arrived,
    habit,
    suited: rng.fork('suited'),
    background: { gaming, age: AGES.groups[life.weighted(AGES.given[gaming])] ?? AGES.groups[0], sex: life.pick(['woman', 'man']) },
    device: life.pick(['keyboard', 'touch']),
    lang: life.pick(['en', 'fr']),
  }
}

/** The same luck turned round: whoever would have been ahead is as far behind. */
function mirrored(rng: Rng): Rng {
  return { ...rng, normal: (mean = 0, sd = 1) => 2 * mean - rng.normal(mean, sd), fork: (label) => mirrored(rng.fork(label)) }
}

/**
 * The luck of somebody in a crowd in which everybody stands next to their mirror image. Such a crowd
 * as a whole stands exactly in the middle, where chance alone would ask for one ten times as large.
 * Whatever moves all of it at once is then our own doing.
 */
export function pairedLuck(rng: Rng, i: number): Rng {
  const luck = rng.fork(Math.floor(i / 2))
  return i % 2 === 0 ? luck : mirrored(luck)
}

/** What somebody can truly do on a given day. */
export function skillOn({ person, later, arrived, habit }: Inhabitant, day: number): Record<FacetId, number> {
  const years = Math.max(0, day - arrived) / 365
  const changed = Math.min(1, ASSUMPTIONS.drift * years)
  const grown = habit === 'learner' ? HABITS.grows * years : 0
  const now = { ...person.skill }
  for (const f of FACET_IDS) now[f] = Math.sqrt(1 - changed) * person.skill[f] + Math.sqrt(changed) * later[f] + grown
  return now
}

/** What is special about one visit, beside the person. */
export interface Terms {
  station: StationId
  day: number
  /** How well they truly know the place, 0 to 1, whoever knows about it. */
  knows: number
  /** Standing that is there on this day and has nothing to do with skill. */
  beyond?: number
}

/** The person as the rules of a place meet them, in a world that may differ from what the platform thinks. */
export function arrive(someone: Inhabitant, world: World, { station, day, knows, beyond = 0 }: Terms, rng: Rng): Presence {
  const { person } = someone
  const here: Person = {
    ...person,
    skill: world.hollow ? drawPerson(someone.suited.fork(station)).skill : skillOn(someone, day),
    knack: { ...person.knack, [station]: world.knack * person.knack[station] },
    gains: { ...person.gains, [station]: person.gains[station] + (world.gain - PRACTICE.gain) / PRACTICE.spread },
  }
  // The form of the day is the one thing drawn on arrival; a wider draw makes days differ more.
  const who = present(here, station, knows, { ...rng, normal: (mean, sd) => world.day * rng.normal(mean, sd) })
  const more = (kind: EvidenceKind): number => (kind === 'control' ? 0 : (world.ease - ASSUMPTIONS.ease) * person.ease - world.harder + beyond)
  return { ...who, rng, on: (facet, kind = 'ability') => who.on(facet, kind) + more(kind), behind: (o) => who.behind(o) + more(o.kind) }
}
