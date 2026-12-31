import { bothWays } from '@/i18n/format'
import type { Text } from '@/i18n/text'
import { observable } from '../calibration'
import type { StationId } from '../evidence'
import { phi } from '../gaussian'
import type { Study } from '../study'
import { facet, type FacetId } from '../taxonomy'
import { boxes, pairs, twoSkills } from './boxes'
import { drift } from './drift'
import { fairness } from './fairness'
import type { Foretold } from './foretell'
import { quarters, ranges, steps, use } from './gates'
import { grasped } from './grasped'
import { invitations } from './outcomes'
import { atWork, known, profiled } from './outside'
import { patterns } from './pattern'
import { practice } from './practice'
import { recovered } from './recovered'
import { resultsOf, type Result } from './results'
import { retest } from './retest'
import type { Check, Estimate } from './verdict'
import { within, type Noted } from './within'

/**
 * The one number that each registered question is about, taken out of the check that finds it.
 * A check has a lot to say; a question decided in advance rests on a single number.
 */

/** What a number is about. A question about everything at once names nothing. */
export interface About {
  /** Tells one reading of a check from the others, and finds the same one among other people. */
  key: string
  /** Without an edition, every edition is meant. */
  places: ReadonlyArray<{ station: StationId; edition: number | null }>
  skills: readonly FacetId[]
  /** In words, as far as the measuring side has any. The name of a place comes from its card. */
  name: Text | null
}

/** One number, what it is about, and the check it comes from. */
export interface Reading {
  about: About
  check: Check<unknown>
  /** Null while too few people have come, and when there is nothing yet that could be compared. */
  found: Estimate | null
  /** How many of what the question counts stand behind the number. */
  have: number
}

/** Some people, and what several checks need of them. Each thing is worked out once, and only when it is asked for. */
export interface Asked {
  study: Study
  results(): Result[]
  foretold(): Foretold[]
  boxes(): ReturnType<typeof boxes>
  fairness(): ReturnType<typeof fairness>
  known(): ReturnType<typeof known>
  atWork(): ReturnType<typeof atWork>
}

/** Gets some people ready to be asked. */
export function asked(study: Study): Asked {
  const results = once(() => resultsOf(study))
  const people = once(() => profiled(study))
  return {
    study,
    results,
    foretold: once(() => people().flatMap((p) => p.foretold)),
    boxes: once(() => boxes(results())),
    fairness: once(() => fairness(results())),
    known: once(() => known(people())),
    atWork: once(() => atWork(people())),
  }
}

function once<T>(make: () => T): () => T {
  let made: { value: T } | null = null
  return () => (made ??= { value: make() }).value
}

/** Every reading by the name that src/data/hypotheses.json calls it. `by` is a way of grouping people. */
export const READINGS = {
  recovered: (a) => recovered(a.study, a.results()).map((c) => read(c, { key: `${c.station}@${c.edition}:${c.skill}`, places: [place(c)], skills: [c.skill], name: facet(c.skill).name }, (n) => n.follows)),
  grasped: (a) => grasped(a.study).map((c) => read(c, { key: `${c.station}@${c.edition}:${c.lang}`, places: [place(c)], skills: [], name: PLAYED_IN[c.lang] }, (n) => n.knew)),
  halves: (a) => within(a.results()).map((c) => read(c, thing(c), (n) => n.halves)),
  again: (a) => retest(a.results()).map((c) => read(c, thing(c), (n) => n.lasting)),
  practice: (a) => practice(a.results()).filter((c) => c.station === null).map((c) => read(c, EVERYTHING, (n) => n.beats.found, () => c.people)),
  records: (a) => [read(patterns(a.foretold()), EVERYTHING, (n) => n.uneven)],
  pairs: (a) => pairs(a.results()).map((c) => read(c, { key: `${c.a.observable}@${c.a.edition}+${c.b.observable}@${c.b.edition}`, places: [place(c.a), place(c.b)], skills: [c.skill], name: facet(c.skill).name }, (n) => n.agreement)),
  beyond: (a) => [read(a.boxes(), EVERYTHING, (n) => n.beyond)],
  two: (a) => twoSkills(a.results()).map((c) => read(c, { key: `${c.a}+${c.b}`, places: [], skills: [c.a, c.b], name: list(facet(c.a).name, facet(c.b).name) }, (n) => n.together)),
  ranges: (a) => [read(ranges(quarters(a.foretold()).early), EVERYTHING, (n) => n.inside)],
  steps: (a) => [read(steps(quarters(a.foretold()).early), EVERYTHING, (n) => n.slope)],
  use: (a) => [read(use(quarters(a.foretold()).early), EVERYTHING, (n) => through(n.beyondEase, Math.exp))],
  later: (a) => [read(ranges(quarters(a.foretold()).late), EVERYTHING, (n) => n.inside)],
  alike: (a, by) =>
    a
      .fairness()
      .filter((c) => c.grouped.id === by)
      .map((c) => read(c, { ...thing(c), key: `${c.observable}@${c.edition}:${c.group.id}+${c.against.id}`, name: list(observable(c.observable).name, c.group.called, c.against.called) }, (n) => n.ahead)),
  known: (a) => a.known().map((c) => read(c, skill(c.skill), (n) => n.test)),
  named: (a) => a.known().map((c) => read(c, skill(c.skill), (n) => n.ahead)),
  work: (a) => a.atWork().map((c) => read(c, skill(c.skill), (n) => n.work)),
  more: (a) => a.atWork().map((c) => read(c, skill(c.skill), (n) => n.beyond)),
  steady: (a) => drift(a.foretold()).map((c) => read(c, thing(c), (n) => through(n.lately, (off) => phi(off / Math.SQRT2)), (n) => n.lately.people)),
  invited: (a) =>
    invitations(a.study).map((c) => read(c, { key: `${c.station}:${c.grouped.id}:${c.group.id}+${c.against.id}`, places: [{ station: c.station, edition: null }], skills: [], name: list(c.group.called, c.against.called) }, (n) => n.ratio)),
} satisfies Record<string, (people: Asked, by: string | undefined) => Reading[]>

const EVERYTHING: About = { key: 'everything', places: [], skills: [], name: null }
const PLAYED_IN: Record<'en' | 'fr', Text> = { en: { en: 'in English', fr: 'en anglais' }, fr: { en: 'in French', fr: 'en français' } }

function read<N>(check: Check<N>, about: About, of: (numbers: N) => Estimate | null, have: (numbers: N) => number = () => check.counted.have): Reading {
  return { about, check, found: check.numbers && of(check.numbers), have: check.numbers ? have(check.numbers) : check.counted.have }
}

function place({ station, edition }: Pick<Noted, 'station' | 'edition'>): About['places'][number] {
  return { station, edition }
}

function thing(noted: Noted): About {
  return { key: `${noted.observable}@${noted.edition}`, places: [place(noted)], skills: [], name: observable(noted.observable).name }
}

function skill(id: FacetId): About {
  return { key: id, places: [], skills: [id], name: facet(id).name }
}

function list(...names: Text[]): Text {
  return bothWays((l) => names.map((n) => n[l]).join(', '))
}

function through({ value, low, high }: Estimate, to: (v: number) => number): Estimate {
  return { value: to(value), low: to(low), high: to(high) }
}
