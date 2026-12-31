import { z } from 'zod'
import { hashString } from '@/core/rng'
import { Both, Day } from '@/core/schema'
import data from '@/data/hypotheses.json'
import { trBoth, type Text } from '@/i18n/text'
import { anyDay, SCALES, type Scale } from './checks/anyday'
import { about } from './checks/boxes'
import { asked, READINGS, type About, type Asked, type Reading } from './checks/readings'
import { heaps, scored } from './checks/results'
import { headcount, waiting, type Estimate } from './checks/verdict'
import type { StationId } from './evidence'
import { rungOf, RUNGS, type Rung } from './rungs'
import type { Study } from './study'
import type { FacetId } from './taxonomy'

/**
 * The questions we asked before the first player came, and what would prove us wrong. They stand in
 * src/data/hypotheses.json, each under a seal, so that nobody can bend a question to its answer.
 *
 * A hash of the pseudonym splits the people into two halves. One half is there to look around in and
 * to learn from. The other half answers the questions and serves for nothing else.
 */

const Bounds = z.object({ from: z.number().optional(), to: z.number().optional() }).strict()

const Question = z
  .object({
    id: z.string().regex(/^[a-z-]{3,30}$/),
    /** The rung that opens once this and the other questions of the rung are answered. */
    rung: z.enum(RUNGS),
    asks: Both,
    /** The exact check in words. `check` is its name in checks/readings.ts, `by` a way of grouping people. */
    how: Both,
    check: z.enum(Object.keys(READINGS) as Array<keyof typeof READINGS>),
    by: z.string().optional(),
    expect: Both,
    /** The number that would prove us wrong, and what we do then. */
    refuted: Both,
    kind: z.enum(Object.keys(SCALES) as Scale[]),
    expected: z.number(),
    /** The number has to lie in here. When its whole range lies outside, we were wrong. */
    bar: Bounds,
    /** Its whole range has to lie in here before we say that something holds. */
    surely: Bounds,
    /** What the number would be if there were nothing to find. */
    nothing: z.number().optional(),
    /** How many it takes in each half before anything is said. */
    takes: z.int().positive(),
    of: z.enum(['people', 'group', 'returns', 'visits']),
    /** The day the question was decided. */
    on: Day,
    seal: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict()
/** One question as it was decided, with everything that settles it. */
export type Question = z.infer<typeof Question>

const Registry = z
  .object({
    note: z.string(),
    /** Mixed into every pseudonym before the halves are drawn. Public from the first day. */
    salt: z.string().min(8),
    rungs: z
      .array(
        z
          .object({
            id: z.enum(RUNGS),
            name: Both,
            /** What may be said of a place that stands here. */
            may: Both,
            /** What no study can show, and a named person has to confirm. */
            confirm: z.array(Both),
          })
          .strict(),
      )
      .length(RUNGS.length),
    questions: z.array(Question),
  })
  .strict()

/** All rungs and questions, as they were decided. */
export const REGISTRY = Registry.parse(data)

/** The half somebody belongs to: the same on every machine and on every day. */
export function half(person: string): 'learning' | 'answering' {
  return hashString(`${REGISTRY.salt}:${person}`) % 2 === 0 ? 'learning' : 'answering'
}

/** The people of one half. Whatever is explored, learned or changed uses the learning half only. */
export function halfOf(study: Study, which: ReturnType<typeof half>): Study {
  return { ...study, people: study.people.filter((p) => half(p.person) === which) }
}

/** Where a question stands: it holds so far, we were wrong, not settled yet, or too few people. */
export type Status = 'supported' | 'not-supported' | 'undecided' | 'not-enough-data'

/** What some people showed, with a range that may be read on any day. */
export interface Found extends Estimate {
  people: number
}

/** The answer for one place, one pair of places, one skill or one group, or for everything at once. */
export interface Case {
  about: About
  status: Status
  says: Text
  /** What each half found. Null below the number it takes, so that nothing can be quoted that means nothing. */
  learning: Found | null
  answering: Found | null
}

/** One question with the answer of every case it was asked of. */
export interface Answer {
  question: Question
  /** It holds when it holds everywhere it was asked. We were wrong as soon as we were wrong somewhere. */
  status: Status
  cases: Case[]
}

/** How far a place has come, and what the next rung still asks for. */
export interface Climb {
  station: StationId
  edition: number
  /** Where it stands today, after src/data/evidence.json. */
  rung: Rung
  next: Rung | null
  /** Questions of the next rung that this study does not answer in favour of the place. */
  missing: string[]
  /** None is missing. A named person may now confirm the rest and raise the place. */
  open: boolean
}

const SAYS: Record<Exclude<Status, 'not-enough-data'>, Text> = {
  supported: {
    en: 'It holds so far. {people} people showed {value}, and anything from {low} to {high} would still fit.',
    fr: 'Cela tient jusqu’ici. {people} personnes ont montré {value}, et tout ce qui va de {low} à {high} resterait compatible.',
  },
  'not-supported': {
    en: 'We were wrong. {people} people showed {value}, and only something from {low} to {high} would still fit.',
    fr: 'Nous avions tort. {people} personnes ont montré {value}, et seul ce qui va de {low} à {high} resterait compatible.',
  },
  undecided: {
    en: 'Not settled yet. {people} people showed {value}, and anything from {low} to {high} would still fit.',
    fr: 'Rien n’est encore tranché. {people} personnes ont montré {value}, et tout ce qui va de {low} à {high} resterait compatible.',
  },
}

/** Puts every question to a study: invented people, a playtest or visitors, it makes no difference. */
export function evaluate(study: Study): { answers: Answer[]; places: Climb[] } {
  const learning = asked(halfOf(study, 'learning'))
  const answering = asked(halfOf(study, 'answering'))
  const answers = REGISTRY.questions.map((question): Answer => {
    const put: (people: Asked, by: string | undefined) => Reading[] = READINGS[question.check]
    const before = new Map(put(learning, question.by).map((r) => [r.about.key, r]))
    const cases = put(answering, question.by).map((r) => settle(question, before.get(r.about.key), r))
    return { question, status: together(cases), cases }
  })
  return { answers, places: placesIn(study).map((p) => climb(p, answers, study.source)) }
}

/** One case: what the answering half says, in the light of what the learning half had found. */
function settle(question: Question, before: Reading | undefined, now: Reading): Case {
  const { takes, of, kind } = question
  const seen = (r: Reading | undefined): Found | null => (r?.found && r.have >= takes ? { ...anyDay(r.found, r.check.people, kind), people: r.check.people } : null)
  const [learning, answering] = [seen(before), seen(now)]
  const { check, about, have } = now
  if (answering) {
    const status = judge(question, learning, answering)
    const { told } = SCALES[kind]
    const { value, low, high, people } = answering
    return { about, status, says: trBoth(SAYS[status], { value: told(value), low: told(low), high: told(high), people: headcount(people) }), learning, answering }
  }
  // Enough people, and still nothing to compare: the check itself says why.
  if (check.numbers !== null && have >= takes) return { about, status: 'undecided', says: check.says, learning, answering }
  return { about, status: 'not-enough-data', says: check.numbers !== null || check.counted.of === of ? waiting(have, takes, of).says : check.says, learning, answering }
}

/** Whether a range that may be read on any day settles a question. */
export function judge({ bar, surely, nothing }: Pick<Question, 'bar' | 'surely' | 'nothing'>, learning: Estimate | null, answering: Estimate): Exclude<Status, 'not-enough-data'> {
  const [from, to] = [bar.from ?? Number.NEGATIVE_INFINITY, bar.to ?? Number.POSITIVE_INFINITY]
  const { value, low, high } = answering
  if (high < from || low > to) return 'not-supported'
  // A first finding is usually too large. When less than half of it comes again, it was mostly luck.
  const again = nothing === undefined || learning === null || (value - nothing) * Math.sign(learning.value - nothing) >= Math.abs(learning.value - nothing) / 2
  const sure = low >= (surely.from ?? Number.NEGATIVE_INFINITY) && high <= (surely.to ?? Number.POSITIVE_INFINITY)
  return value >= from && value <= to && sure && again ? 'supported' : 'undecided'
}

function together(cases: readonly Case[]): Status {
  if (cases.some((c) => c.status === 'not-supported')) return 'not-supported'
  if (cases.every((c) => c.status === 'not-enough-data')) return 'not-enough-data'
  return cases.every((c) => c.status === 'supported') ? 'supported' : 'undecided'
}

/** Every edition of every place somebody visited, with the skills it speaks about. */
function placesIn(study: Study): Array<{ station: StationId; edition: number; skills: FacetId[] }> {
  const visits = study.people.flatMap((p) => p.visits)
  return [...heaps(visits, (v) => `${v.station}@${v.edition}`).values()].map((own) => {
    const { station, edition } = own[0] as (typeof visits)[number]
    const things = new Set(own.flatMap((v) => [...scored(v.evidence).keys()]))
    return { station, edition, skills: [...new Set([...things].flatMap(about))] }
  })
}

function climb({ station, edition, skills }: ReturnType<typeof placesIn>[number], answers: readonly Answer[], source: Study['source']): Climb {
  const rung = rungOf(station, edition)
  const next = RUNGS[RUNGS.indexOf(rung) + 1] ?? null
  const missing = answers
    .filter(({ question }) => question.rung === next)
    .filter(({ cases }) => {
      const here = cases.filter(({ about }) => (about.places.length > 0 ? about.places.some((p) => p.station === station && (p.edition ?? edition) === edition) : about.skills.length === 0 || about.skills.some((s) => skills.includes(s))))
      // Where a question goes skill by skill, every skill the place speaks about needs its own answer.
      const all = here.every((c) => c.about.skills.length === 0) || skills.every((s) => here.some((c) => c.about.skills.includes(s)))
      return here.length === 0 || !all || here.some((c) => c.status !== 'supported')
    })
    .map(({ question }) => question.id)
  // Invented people show that the rules work. They can never show what a place means for real ones.
  return { station, edition, rung, next, missing, open: next !== null && missing.length === 0 && (source !== 'synthetic' || next === 'E1') }
}
