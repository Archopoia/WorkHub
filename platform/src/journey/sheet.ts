import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { standsFor } from '@/quests/assemble'
import { catalogue, type PlaceCard } from '@/quests/catalogue'
import { calibrationOf, observable } from '@/science/calibration'
import type { StationId } from '@/science/evidence'
import { project } from '@/science/gaussian'
import { expectedVarianceAfter, newProfile, surplus, takeIn, type Profile } from '@/science/measure'
import { DOMAINS, FACET_IDS, FACETS, facet, priorCorrelation, type DomainId, type FacetId } from '@/science/taxonomy'
import { changes, type Change } from './change'
import { foretell, type Foretold } from './foretold'
import { countsFrom, dateOf, measuredVisits, playsOf, type Measured } from './ledger'
import type { Journey } from './model'
import { dated, together } from './words'

/**
 * The player's own sheet: what the visits that count say about a person, for that person alone.
 *
 * It is made again from the records every time it is opened. It tells the counted facts at once and
 * a band only when enough different places have looked, and it says why when there is none. It
 * compares nobody with anybody, adds nothing up, and keeps its own record of how well it expects.
 */

/**
 * 'facts' tells what was counted and never more, because the skill gets no band. 'too-early' has no band yet,
 * 'range' has one, 'point' has one with a line in the middle.
 */
export type SheetState = 'not-visited' | 'facts' | 'too-early' | 'range' | 'point'

/** What is known about a skill, or about a direction of the compass. */
export interface SheetEntry {
  state: SheetState
  says: Text
  /** How many places have looked at it. */
  places: number
  /** Eight in ten such bands hold the right value. In the unit of `facetStanding`, never shown as a number. */
  band: { mean: number; low: number; high: number } | null
  /** Where a visit would tell most, the most telling first. */
  helps: Help[]
}

export interface SkillEntry extends SheetEntry {
  facet: FacetId
  /** What was counted, visit by visit, the newest first. */
  seen: Array<{ visit: string; station: StationId; place: Text; lines: Text[] }>
}

export interface DirectionEntry extends SheetEntry {
  domain: DomainId
  /** The skills its band is the average of. */
  skills: FacetId[]
}

/** A place that would tell more. */
export interface Help {
  station: StationId
  /** The first day on which another visit counts, for a place that has counted before. It may be over already. */
  from: string | null
  says: Text
}

/** What we expected of one visit, thing by thing. */
export interface Expectation {
  visit: string
  station: StationId
  place: Text
  results: Foretold[]
}

export interface PlayerSheet {
  says: Text
  domains: DirectionEntry[]
  facets: SkillEntry[]
  /** Our own record: what we expected, the newest visit first, and how often it came out like that. */
  forecasts: { visits: Expectation[]; inside: number; of: number; says: Text }
  changes: { found: Change[]; says: Text }
  /** Skills we would like to see at another place. */
  offers: Array<{ facet: FacetId; station: StationId; says: Text }>
}

/**
 * What has to be true before a skill gets a band, and before the band gets a line in the middle.
 * From the research on measurement (sections 7.1 and 8.1): one place shows a knack for that place as
 * much as a skill, and nobody can say what a result means before many people have been there.
 */
export const GATES = Object.freeze({
  /** Different sets of tasks, and the places they come from. */
  tasks: 3,
  places: 2,
  /** How much of the difference between people in the estimate has to be real. */
  band: 0.5,
  line: 0.7,
  /**
   * What is taken for real of a certainty while nobody has checked on people how strongly the places speak
   * of a skill. In a world harsher than we assume, this much of it still holds (docs/science/synthesis.md, e.5).
   */
  caution: 0.8,
  /** People behind the numbers of a place: until its usual result is known, and until it is known how strongly it speaks of a skill. */
  usual: 100,
  strength: 300,
  /** Days on which it was looked at, so that no single day draws the line. */
  days: 2,
})

const T = {
  none: { en: 'No visit counts yet. This page fills when you apply for a job. What you do in the desert on your own stays out of it.', fr: 'Aucune visite ne compte encore. Cette page se remplit quand vous postulez. Ce que vous faites de votre côté dans le désert n’y entre pas.' },
  one: { en: 'One visit counts here, the one of {day}.', fr: 'Une visite compte ici, celle du {day}.' },
  many: { en: '{n} visits count here, the last one of {day}.', fr: '{n} visites comptent ici, la dernière est du {day}.' },
  yours: { en: 'Nobody but you sees this page. It tells what came off in a few places. How you work is more than that.', fr: 'Personne d’autre que vous ne voit cette page. Elle dit ce qui a réussi dans quelques lieux. Votre façon de travailler est plus que cela.' },
  gone: { en: 'A place that is closed now', fr: 'Un lieu aujourd’hui fermé' },
  at: { en: '{place}, {day}', fr: '{place}, {day}' },

  nowhere: { en: 'No open place looks at this yet.', fr: 'Aucun lieu ouvert ne regarde encore cela.' },
  unseen: { en: 'Not visited. That says nothing about you.', fr: 'Pas encore visité. Cela ne dit rien de vous.' },
  early: { en: 'Too early to say more than what was counted.', fr: 'Il est trop tôt pour en dire plus que ce qui a été compté.' },
  tasks: { en: 'That takes {tasks} visits with different tasks, in at least {places} places.', fr: 'Il faut pour cela {tasks} visites avec des tâches différentes, dans {places} lieux au moins.' },
  unknown: { en: 'Fewer than {people} people have been to some of these places, so nobody knows yet what is usual there.', fr: 'Moins de {people} personnes sont passées dans certains de ces lieux. Personne ne sait donc encore ce qui y est habituel.' },
  open: { en: 'What was counted so far could still mean many things.', fr: 'Ce qui a été compté jusqu’ici peut encore vouloir dire beaucoup de choses.' },
  factsOnly: { en: 'For this skill we only tell what was counted. It gets no band.', fr: 'Pour cette compétence, nous disons seulement ce qui a été compté. Elle n’a pas de bande.' },
  factsThere: { en: 'What was seen in this direction is told skill by skill. It gets no band.', fr: 'Ce qui a été vu dans cette direction est dit compétence par compétence. Elle n’a pas de bande.' },
  band: { en: 'The band shows where this lies, as far as {n} visits can tell. Of ten such bands, eight hold the right value.', fr: 'La bande montre où cela se situe, autant que {n} visites permettent de le dire. Sur dix bandes de ce genre, huit contiennent la bonne valeur.' },
  line: { en: 'The line in the middle is our best guess.', fr: 'La ligne au milieu est notre meilleure estimation.' },
  average: { en: 'This is the average of the skills visited here: {skills}.', fr: 'C’est la moyenne des compétences visitées ici : {skills}.' },
  pair: { en: 'We cannot tell “{one}” and “{other}” apart yet, so they share one band.', fr: 'Nous ne savons pas encore distinguer « {one} » et « {other} ». Les deux partagent donc une seule bande.' },

  fresh: { en: '{place}: new to you.', fr: '{place} : nouveau pour vous.' },
  notYet: { en: '{place}: no visit has counted there yet.', fr: '{place} : aucune visite n’y a encore compté.' },
  again: { en: '{place}: another visit counts from {day}.', fr: '{place} : une nouvelle visite compte à partir du {day}.' },
  offer: { en: 'We would like another view of “{skill}”. Here is a different place: {place}.', fr: 'Nous aimerions voir « {skill} » autrement. Voici un autre lieu : {place}.' },

  waiting: { en: 'As soon as a visit counts, you read here what we expected of it and what came.', fr: 'Dès qu’une visite compte, vous lisez ici ce que nous en attendions et ce qui est arrivé.' },
  basis: { en: 'For every visit we work out what we would have expected from the visits before it.', fr: 'Pour chaque visite, nous calculons ce que nous aurions attendu d’après les visites d’avant.' },
  wide: { en: 'So far that was so wide that every result would have fitted.', fr: 'Jusqu’ici, c’était si large que tout résultat y serait entré.' },
  tally: { en: 'Results inside our range: {inside} of {of}. By our own numbers it should be about {likely}.', fr: 'Résultats dans notre fourchette : {inside} sur {of}. D’après nos propres chiffres, il devrait y en avoir environ {likely}.' },
  noBetter: { en: 'What we saw of you before does not help us yet to say what comes next.', fr: 'Ce que nous avons vu de vous ne nous aide pas encore à dire ce qui vient ensuite.' },
  better: { en: 'What we saw of you before helps us to say what comes next.', fr: 'Ce que nous avons vu de vous nous aide à dire ce qui vient ensuite.' },
  short: { en: 'The record of one person is too short to judge us by. The Observatory shows how often we are right with everybody.', fr: 'Le parcours d’une seule personne est trop court pour nous juger. L’Observatoire montre à quelle fréquence nous tombons juste avec tout le monde.' },

  once: { en: 'A change can only be seen at a place you have been to twice.', fr: 'Un changement ne se voit que dans un lieu visité deux fois.' },
  steady: { en: 'At the places you went back to, nothing differs by more than luck and practice usually explain.', fr: 'Dans les lieux que vous avez revus, aucun écart ne dépasse ce que la chance et l’habitude expliquent d’ordinaire.' },
  rarely: { en: 'A change is only told here when luck and practice would rarely make it.', fr: 'Un changement n’est signalé ici que si la chance et l’habitude le produisent rarement.' },
} satisfies Record<string, Text>

/** Half the width of a band that holds eight in ten, in standard deviations. */
const EIGHT_IN_TEN = 1.2816

/** How much more likely our expectations must make a record than knowing nobody, before we say that they help. */
const CONVINCING = Math.log(20)

/** More than this many places would be a list to work through, and nobody should feel sent. */
const MOST_HELPS = 3

/** One visit that said something about a skill, and how many people stand behind the least known of the numbers it is read with. */
export interface Look {
  station: StationId
  family: number
  day: number
  people: number
}

/** What may be shown of a skill at which a person was looked at like this. `certainty` is that of `facetStanding`. */
export function stateOf(looks: readonly Look[], certainty: number): SheetState {
  if (looks.length === 0) return 'not-visited'
  const checked = looks.every((l) => l.people >= GATES.strength)
  if (!varied(looks.filter((l) => l.people >= GATES.usual)) || (checked ? 1 : GATES.caution) * certainty < GATES.band) return 'too-early'
  return checked && certainty >= GATES.line && new Set(looks.map((l) => l.day)).size >= GATES.days ? 'point' : 'range'
}

function varied(looks: readonly Look[]): boolean {
  return new Set(looks.map((l) => `${l.station}/${l.family}`)).size >= GATES.tasks && new Set(looks.map((l) => l.station)).size >= GATES.places
}

/** One visit as the sheet looks at it. */
interface Seen extends Measured {
  /** Its place and its day, which tell two visits to one place apart. */
  label: Text
  /** The skills the model reads something about, each with the people behind the least known number it is read with. */
  read: ReadonlyMap<FacetId, number>
  /** The skills it said anything about, counted sentences included. */
  told: ReadonlySet<FacetId>
}

/** Everything that can honestly be said about a person from the visits that count. Same record, same sheet, always. */
export function playerSheet(journey: Journey, places: readonly PlaceCard[] = catalogue()): PlayerSheet {
  const nameOf = (station: StationId): Text => places.find((p) => p.station === station)?.name ?? T.gone
  const visits = measuredVisits(journey).map((one) => lookingAt(one, nameOf(one.visit.station)))
  const { profile, expected, ahead, stoodOut } = follow(visits)
  const helps = helpsFrom(journey, profile, places)

  /** `about` are the skills an entry tells of, `pooled` those that share its band, `unread` what it says when the model read nothing about those. */
  const entryOf = (about: readonly FacetId[], pooled: readonly FacetId[], unread: Text | null, beside: (measured: readonly FacetId[]) => Text[]): SheetEntry => {
    const been = visits.filter((v) => about.some((id) => v.told.has(id))).map((v) => v.visit.station)
    const measured = pooled.filter((id) => visits.some((v) => v.read.has(id)))
    const looks = visits.flatMap((v) => lookFor(v, measured))
    const { certainty, ...band } = averageOf(profile, measured)
    const reached = stateOf(looks, certainty)
    const more = helps([...about, ...pooled])
    const entry = (state: SheetState, stations: readonly StationId[], says: readonly Text[]): SheetEntry => ({ state, says: together(says), places: new Set(stations).size, band: null, helps: more })
    if (reached === 'range' || reached === 'point') {
      const says = [trBoth(T.band, { n: looks.length }), ...(reached === 'point' ? [T.line] : []), ...beside(measured)]
      return { ...entry(reached, looks.map((l) => l.station), says), band }
    }
    if (been.length === 0) return entry('not-visited', been, [more.length > 0 ? T.unseen : T.nowhere])
    return looks.length === 0 && unread ? entry('facts', been, [unread]) : entry('too-early', been, [T.early, ...whyEarly(looks)])
  }

  const facets = FACETS.map(({ id, report, name }): SkillEntry => {
    // Two skills that cannot be told apart yet share one band, and each keeps its own facts.
    const pooled = report === 'value' ? inseparable(id) : []
    const pair = pooled.filter((other) => other !== id).map((other) => trBoth(T.pair, { one: name, other: facet(other).name }))
    const seen = visits.toReversed().flatMap(({ record, label }) => {
      const lines = record.reading.facts.filter((f) => f.facet === id).map((f) => f.text)
      return lines.length > 0 ? [{ visit: record.id, station: record.station, place: label, lines }] : []
    })
    return { facet: id, ...entryOf([id], pooled, report === 'value' ? null : T.factsOnly, () => pair), seen }
  })
  const domains = DOMAINS.map(({ id, facets: skills }): DirectionEntry => {
    const pooled = skills.filter((f) => facet(f).report === 'value')
    const average = (measured: readonly FacetId[]): Text[] => [trBoth(T.average, { skills: bothWays((language) => measured.map((f) => facet(f).name[language]).join(', ')) })]
    return { domain: id, skills: pooled.filter((f) => visits.some((v) => v.read.has(f))), ...entryOf(skills, pooled, T.factsThere, average) }
  })
  const { found, compared } = changes(visits, nameOf)
  return {
    says: summaryOf(visits),
    domains,
    facets,
    forecasts: recordOf(visits, expected, ahead),
    changes: { found, says: compared === 0 ? T.once : found.length === 0 ? T.steady : T.rarely },
    offers: offersFor(visits, stoodOut, places, helps),
  }
}

function lookingAt({ record, visit }: Measured, place: Text): Seen {
  const read = new Map<FacetId, number>()
  for (const e of visit.evidence) {
    const { use, loads } = observable(e.observable)
    if (use !== 'scored' || e.of <= 0) continue
    const { source, n } = calibrationOf(e.observable)
    const people = source === 'human' ? n : 0
    for (const id of FACET_IDS) if ((loads[id] ?? 0) > 0) read.set(id, Math.min(read.get(id) ?? people, people))
  }
  return { record, visit, label: trBoth(T.at, { place, day: dated(record.startedOn) }), read, told: new Set([...read.keys(), ...record.reading.facts.map((f) => f.facet)]) }
}

function lookFor({ record, visit, read }: Seen, skills: readonly FacetId[]): Look[] {
  const people = skills.flatMap((id) => read.get(id) ?? [])
  return people.length === 0 ? [] : [{ station: visit.station, family: record.deal.family, day: visit.day, people: Math.min(...people) }]
}

/** Goes through the visits in the order in which they were made. Before each one the model says what it expects, then it looks. */
function follow(visits: readonly Seen[]): { profile: Profile; expected: Foretold[][]; ahead: number; stoodOut: Seen[] } {
  let profile = newProfile()
  let ahead = 0
  const expected: Foretold[][] = []
  const stoodOut: Seen[] = []
  for (const one of visits) {
    // A visit without evidence only lets the time pass until that morning.
    const morning = takeIn(profile, { ...one.visit, evidence: [] }).profile
    const foretold = foretell(morning.belief, one.visit)
    expected.push(foretold.results)
    ahead += foretold.ahead
    if (surplus(morning, one.visit)?.ask) stoodOut.push(one)
    profile = takeIn(morning, one.visit).profile
  }
  return { profile, expected, ahead, stoodOut }
}

/** A skill and those that cannot be told apart from it yet. */
function inseparable(id: FacetId): FacetId[] {
  return FACET_IDS.filter((other) => standsFor(other) === standsFor(id))
}

/** Why there is no band yet, as far as it is known. What only more people can change is said too, so that nobody travels for it in vain. */
function whyEarly(looks: readonly Look[]): Text[] {
  const known = looks.filter((l) => l.people >= GATES.usual)
  if (varied(known)) return [T.open]
  return [...(varied(looks) ? [] : [trBoth(T.tasks, { tasks: GATES.tasks, places: GATES.places })]), ...(known.length < looks.length ? [trBoth(T.unknown, { people: GATES.usual })] : [])]
}

/** The plain average of some skills, in the unit of `facetStanding`. */
function averageOf({ belief }: Profile, skills: readonly FacetId[]): { mean: number; low: number; high: number; certainty: number } {
  if (skills.length === 0) return { mean: 0, low: 0, high: 0, certainty: 0 }
  const usual = skills.reduce((sum, a) => sum + skills.reduce((row, b) => row + priorCorrelation(a, b), 0), 0) / skills.length ** 2
  const { mean, variance } = project(belief, skills.map((id) => [facet(id).index, 1 / skills.length] as const))
  const middle = mean / Math.sqrt(usual)
  const half = EIGHT_IN_TEN * Math.sqrt(variance / usual)
  return { mean: middle, low: middle - half, high: middle + half, certainty: 1 - variance / usual }
}

/** Finds, for any skills, the places where one more visit would tell most. Places that have not counted yet come first, because another place tells more than the same again. */
function helpsFrom(journey: Journey, profile: Profile, places: readonly PlaceCard[]): (skills: readonly FacetId[]) => Help[] {
  const plays = playsOf(journey)
  const options = places.map((place) => {
    const { station, name, claims } = place
    const here = plays.filter((p) => p.station === station)
    const counted = here.filter((p) => p.counted).map((p) => p.day)
    const from = counted.length === 0 ? null : dateOf(countsFrom(plays, station, Math.max(...counted)))
    const says = from !== null ? trBoth(T.again, { place: name, day: dated(from) }) : trBoth(here.length > 0 ? T.notYet : T.fresh, { place: name })
    return { help: { station, from, says }, claims, left: expectedVarianceAfter(profile, station, place.yields(2), FACET_IDS) }
  })
  return (skills) => {
    const open = (left: Record<string, number>): number => skills.reduce((sum, id) => sum + (left[id] ?? 0), 0)
    return options
      .filter(({ claims }) => skills.some((id) => (claims[id] ?? 0) > 0))
      .sort((a, b) => Number(a.help.from !== null) - Number(b.help.from !== null) || open(a.left) - open(b.left))
      .slice(0, MOST_HELPS)
      .map(({ help }) => help)
  }
}

/** A visit that lies far above everything before it asks for another view of the skill, never for an explanation. Once the person was looked at elsewhere, nothing is left to ask. */
function offersFor(visits: readonly Seen[], stoodOut: readonly Seen[], places: readonly PlaceCard[], helps: (skills: readonly FacetId[]) => Help[]): PlayerSheet['offers'] {
  const wanted = stoodOut.flatMap((one) => {
    const { station } = one.visit
    const claims = places.find((p) => p.station === station)?.claims ?? {}
    const later = visits.slice(visits.indexOf(one) + 1).filter((v) => v.visit.station !== station)
    return FACET_IDS.filter((id) => (claims[id] ?? 0) >= 1 && facet(id).report === 'value' && !later.some((v) => inseparable(id).some((other) => v.told.has(other)))).map((id) => ({ id, station }))
  })
  return FACET_IDS.flatMap((id) => {
    const asked = wanted.find((w) => w.id === id)
    const other = asked && helps(inseparable(id)).find((h) => h.station !== asked.station)
    const place = places.find((p) => p.station === other?.station)
    return place ? [{ facet: id, station: place.station, says: trBoth(T.offer, { skill: facet(id).name, place: place.name }) }] : []
  })
}

function recordOf(visits: readonly Seen[], expected: readonly Foretold[][], ahead: number): PlayerSheet['forecasts'] {
  // Where the range held everything, nothing was promised and nothing can be kept.
  const promises = expected.flat().filter((r) => r.from > 0 || r.to < r.of)
  const inside = promises.filter((r) => r.inside).length
  const likely = promises.reduce((sum, r) => sum + r.likely, 0)
  const tally = promises.length === 0 ? T.wide : trBoth(T.tally, { inside, of: promises.length, likely: bothWays((language) => number(likely, 0, language)) })
  const says = visits.length === 0 ? [T.waiting] : [T.basis, tally, ...(visits.length > 1 ? [ahead >= CONVINCING ? T.better : T.noBetter] : []), T.short]
  return {
    visits: visits.map(({ record, label }, i) => ({ visit: record.id, station: record.station, place: label, results: expected[i] ?? [] })).toReversed(),
    inside,
    of: promises.length,
    says: together(says),
  }
}

function summaryOf(visits: readonly Seen[]): Text {
  const last = visits.at(-1)
  if (!last) return T.none
  const day = dated(last.record.startedOn)
  return together([visits.length === 1 ? trBoth(T.one, { day }) : trBoth(T.many, { n: visits.length, day }), T.yours])
}
