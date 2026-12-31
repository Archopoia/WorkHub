import { newId } from '@/core/schema'
import type { StationRecord } from '@/game/StageRunner'
import type { Job } from '@/hiring/model'
import { trBoth, type Text } from '@/i18n/text'
import { standsFor } from '@/quests/assemble'
import { catalogue, type PlaceCard } from '@/quests/catalogue'
import type { Leg, Stop } from '@/quests/model'
import { allObservables } from '@/science/calibration'
import type { Reading, RecordFlag, StationId, Visit } from '@/science/evidence'
import { dayOf, familiarity, mayCount, PRACTICE, type Play } from '@/science/practice'
import { FACET_IDS, type FacetId } from '@/science/taxonomy'
import type { Deal } from '@/stations/contract'
import type { Candidacy, Journey, VisitRecord } from './model'
import { washHands } from './purse'
import { Refusal } from './refusal'
import { dated, together } from './words'

/**
 * The ledger: every visit to every place, whoever asked for it.
 *
 * One ledger for the whole land, because Houses share the places. It decides, before anybody
 * plays, how well a place is known and whether a visit may count, and it tells the person so.
 */

const T = {
  whose: { en: 'A visit for an application has to say which one it is for.', fr: 'Une visite faite pour une candidature doit dire pour laquelle.' },
  unknown: { en: 'This application is not on this device.', fr: 'Cette candidature n’est pas sur cet appareil.' },
  slow: {
    en: 'The picture moved too slowly here, so nothing of this visit counts. You can come back at once. The plain page of this place needs no fast machine.',
    fr: 'L’image avançait trop lentement ici : rien de cette visite ne compte. Vous pouvez revenir tout de suite. La page simple de ce lieu ne demande pas de machine rapide.',
  },
  closed: { en: 'Applications for this job closed on {day}.', fr: 'Les candidatures pour ce poste sont closes depuis le {day}.' },
  started: { en: 'You have already started an application for this job. It waits where you left it.', fr: 'Vous avez déjà commencé une candidature pour ce poste. Elle vous attend là où vous l’avez laissée.' },
  sent: { en: 'You applied for this job on {day}.', fr: 'Vous avez postulé à ce poste le {day}.' },
  missing: { en: 'One of the places of this quest is not open here. Load the page again, or ask the House for a new link.', fr: 'L’un des lieux de cette quête n’est pas ouvert ici. Rechargez la page, ou demandez un nouveau lien à la Maison.' },
  allNew: { en: 'Everything on this road is new to you.', fr: 'Tout est nouveau pour vous sur cette route.' },
  oneKnown: { en: 'This road leads to a single place, and you know it.', fr: 'Cette route mène à un seul lieu, et vous le connaissez.' },
  someKnown: { en: 'You know {some} of the {all} places on this road.', fr: 'Vous connaissez {some} des {all} lieux de cette route.' },
  notHere: { en: 'This place is not open here.', fr: 'Ce lieu n’est pas ouvert ici.' },
  fresh: { en: '{place}: new to you.', fr: '{place} : nouveau pour vous.' },
  been: { en: '{place}: you were there on {day}.', fr: '{place} : vous y étiez le {day}.' },
  answers: { en: 'That visit can answer here, if you want it to.', fr: 'Cette visite peut répondre ici, si vous le souhaitez.' },
  again: { en: 'A new visit counts, and we take into account that you know the place.', fr: 'Une nouvelle visite compte, et nous tenons compte du fait que vous connaissez le lieu.' },
  from: { en: 'A new visit counts from {day}.', fr: 'Une nouvelle visite compte à partir du {day}.' },
  wait: { en: 'You can apply until {day}, so there is time to wait.', fr: 'Vous pouvez postuler jusqu’au {day}, donc attendre est possible.' },
  tooLate: { en: 'Applications close before that.', fr: 'Les candidatures seront closes avant.' },
  nothing: { en: 'The House will then read that nothing was measured here, and that this says nothing about you.', fr: 'La Maison lira alors que rien n’a été mesuré ici, et que cela ne dit rien de vous.' },
}

/**
 * Median seconds per frame above which a place in the world cannot be played properly. No place
 * counts how quick a hand is, so this is the limit of the playable and nothing finer.
 */
const TOO_SLOW = 1 / 15

/** Only a visit played to its end can answer for another job. */
const WHOLE = 0.99

/** What holds for a visit, known before it begins. */
export interface Terms {
  /** How well the place is known, 0 to 1. */
  familiar: number
  /** Whether the visit may speak for the person. Playing is always allowed. */
  counts: boolean
  /** The person has shown on an earlier visit that they know this set of rules, so nothing has to be practised. */
  known: boolean
  /** Said before they begin; null when there is nothing to say. */
  why: Text | null
}

/** Everything the rules on practice need to know about a person. */
export function playsOf(journey: Pick<Journey, 'visits'>): Play[] {
  return journey.visits.map((v) => ({ station: v.station, family: v.deal.family, day: dayOf(v.startedOn), dose: v.dose, counted: v.counted }))
}

/** A visit that speaks for the person, next to what the measurement model reads of it. */
export interface Measured {
  record: VisitRecord
  visit: Visit
}

/** The visits that count, in the order in which they were made. What no open place watches for any more is left out, because nobody can say what it means today. */
export function measuredVisits({ visits }: Pick<Journey, 'visits'>): Measured[] {
  const watched = new Set(allObservables().map((o) => o.id))
  return inOrder(visits.filter((v) => v.counted)).map((record) => ({
    record,
    visit: { station: record.station, day: dayOf(record.startedOn), familiar: record.familiar, evidence: record.reading.evidence.filter((e) => watched.has(e.observable)) },
  }))
}

/** On what terms somebody enters a place now. Whoever opens a place asks this first; `keepVisit` asks it again. */
export function termsFor(journey: Pick<Journey, 'visits'>, station: StationId, deal: Deal, now: string, places: readonly PlaceCard[] = catalogue()): Terms {
  const plays = playsOf(journey)
  const place = places.find((p) => p.station === station)
  const sisters = place ? sistersOf(place, places) : []
  return {
    familiar: familiarity(plays, { station, family: deal.family, sisters }, dayOf(now)),
    ...(deal.free ? { counts: false, why: null } : mayCount(plays, station, dayOf(now))),
    known: journey.visits.some((v) => v.station === station && v.edition === place?.edition && v.deal.family === deal.family && (v.conditions.grasp === 'known' || v.conditions.grasp === 'shown')),
  }
}

/**
 * Keeps a visit that has just ended, however it ended. The new one is the last of `visits`.
 *
 * It counts when it could count beforehand, was dealt as its application says, gave something to
 * count and was not spoiled by a machine. Leaving early changes nothing about that, or leaving
 * would be the way to undo a visit that goes badly. A record that is already kept is not kept twice.
 */
export function keepVisit(journey: Journey, record: StationRecord, reading: Reading, purpose: VisitRecord['purpose'], application: string | null, places: readonly PlaceCard[] = catalogue()): Journey {
  if ((purpose === 'apply') !== (application !== null)) throw new Refusal(T.whose)
  if (journey.visits.some((v) => v.station === record.station && v.startedOn === record.at)) return journey
  const legs = application === null ? null : candidacyOf(journey, application).road.legs
  const terms = termsFor(journey, record.station, record.deal, record.at, places)
  const slow = record.way === 'world' && record.conditions.frameTime > TOO_SLOW
  const visit: VisitRecord = {
    id: newId('visit'),
    station: record.station,
    edition: record.edition,
    deal: record.deal,
    startedOn: record.at,
    seconds: record.seconds,
    purpose,
    application,
    route: record.way,
    actions: record.actions.map(({ t, a }) => [t, a]),
    reading: slow ? { ...reading, flags: [...reading.flags, { id: 'slow-machine', text: T.slow } satisfies RecordFlag] } : reading,
    conditions: record.conditions,
    familiar: terms.familiar,
    dose: record.dose,
    counted: record.counts && terms.counts && !slow && reading.evidence.some((e) => e.of > 0) && (!legs || legs.some((leg) => dealtAs(leg, record))),
  }
  return { ...journey, visits: [...journey.visits, visit], belongings: washHands(journey.belongings, record.station, record.at) }
}

/** Whether a visit was played exactly as a leg of a road was dealt. */
export function dealtAs({ station, deal }: Leg, visit: { station: StationId; deal: Deal }): boolean {
  return station === visit.station && deal.seed === visit.deal.seed && deal.band === visit.deal.band && deal.family === visit.deal.family && deal.free === visit.deal.free
}

/** One application of a journey. */
export function candidacyOf(journey: Pick<Journey, 'candidacies'>, application: string): Candidacy {
  const found = journey.candidacies.find((c) => c.id === application)
  if (!found) throw new Refusal(T.unknown)
  return found
}

/**
 * The earlier visit that could answer for a stop: same place, same edition of its rules, same band,
 * played to its end, not free play, at most twelve months old. Among several it is always the latest,
 * so that nobody has to choose between their own results, and nobody can.
 */
export function answerTo(journey: Pick<Journey, 'visits'>, { station, band }: Pick<Stop, 'station' | 'band'>, now: string, places: readonly PlaceCard[] = catalogue()): VisitRecord | null {
  const edition = places.find((p) => p.station === station)?.edition
  const age = (v: VisitRecord): number => dayOf(now) - dayOf(v.startedOn)
  return inOrder(journey.visits.filter((v) => v.station === station && v.edition === edition && v.deal.band === band && !v.deal.free && v.counted && v.dose >= WHOLE && age(v) >= 0 && age(v) <= PRACTICE.goodFor)).at(-1) ?? null
}

/** Visits in the order in which they were made. */
export function inOrder(visits: readonly VisitRecord[]): VisitRecord[] {
  return visits.toSorted((a, b) => Date.parse(a.startedOn) - Date.parse(b.startedOn))
}

/** The first day, today or later, on which a visit to a place counts. */
export function countsFrom(plays: readonly Play[], station: StationId, today: number): number {
  let day = today
  while (!mayCount(plays, station, day).counts) day++
  return day
}

/** The calendar day (YYYY-MM-DD) behind a number of `dayOf`. */
export function dateOf(day: number): string {
  return new Date(Date.UTC(2020, 0, 1 + day)).toISOString().slice(0, 10)
}

/** What a person will meet at one stop of a quest. */
export interface StopOutlook {
  station: StationId
  /** 'known' was played before and counts again, 'resting' cannot count yet. */
  state: 'new' | 'known' | 'resting'
  /** The first day on which a visit counts (YYYY-MM-DD). Null: today. */
  from: string | null
  /** The earlier visit that can answer here, if the person opens the second gate themselves. */
  answer: string | null
  says: Text
}

/** What a person will find on the road of a job. */
export interface Outlook {
  /** Whether an application can be started now. If not, `says` tells why. */
  open: boolean
  says: Text
  stops: StopOutlook[]
}

/** Tells somebody before they decide what a job will ask of them, given where they have been: places they know, days to wait, earlier visits that could answer. */
export function mayApply(journey: Journey, job: Job, now: string, places: readonly PlaceCard[] = catalogue()): Outlook {
  const stops = job.quest.stops.map((stop) => outlookOf(journey, stop, job, now, places))
  const known = stops.filter((s) => s.state !== 'new').length
  const obstacle = obstacleTo(journey, job, now, places)
  return { open: obstacle === null, says: obstacle ?? (known === 0 ? T.allNew : stops.length === 1 ? T.oneKnown : trBoth(T.someKnown, { some: known, all: stops.length })), stops }
}

/** Why no application can be started for a job now, or null when nothing stands in the way. */
export function obstacleTo(journey: Pick<Journey, 'candidacies'>, job: Job, now: string, places: readonly PlaceCard[] = catalogue()): Text | null {
  const mine = journey.candidacies.find((c) => c.job.id === job.id && c.state !== 'withdrawn')
  if (mine) return mine.sentOn ? trBoth(T.sent, { day: dated(mine.sentOn, now) }) : T.started
  if (job.quest.stops.some((s) => !places.some((p) => p.station === s.station))) return T.missing
  return closed(job, now)
}

/** That a job takes no more applications, or null while it does. Its last day lasts until it is over everywhere on earth. */
export function closed({ closedOn, pledge }: Job, now: string): Text | null {
  const end = closedOn ?? (Date.parse(now) < Date.parse(`${pledge.closesOn}T24:00:00-12:00`) ? null : pledge.closesOn)
  return end === null ? null : trBoth(T.closed, { day: dated(end, now) })
}

function outlookOf(journey: Journey, stop: Stop, { pledge }: Job, now: string, places: readonly PlaceCard[]): StopOutlook {
  const { station } = stop
  const place = places.find((p) => p.station === station)
  const last = inOrder(journey.visits.filter((v) => v.station === station)).at(-1)
  if (!place || !last) return { station, state: 'new', from: null, answer: null, says: place ? trBoth(T.fresh, { place: place.name }) : T.notHere }
  const answer = answerTo(journey, stop, now, places)
  const opens = countsFrom(playsOf(journey), station, dayOf(now))
  const from = opens > dayOf(now) ? dateOf(opens) : null
  const says = [trBoth(T.been, { place: place.name, day: dated((answer ?? last).startedOn, now) })]
  if (answer) says.push(T.answers)
  if (!from) says.push(T.again)
  else {
    says.push(trBoth(T.from, { day: dated(from, now) }))
    if (from <= pledge.closesOn) says.push(trBoth(T.wait, { day: dated(pledge.closesOn, now) }))
    else says.push(T.tooLate, ...(answer ? [] : [T.nothing]))
  }
  return { station, state: from ? 'resting' : 'known', from, answer: answer?.id ?? null, says: together(says) }
}

/** The other places that show what this one is built for. Knowing them helps here, a little. */
function sistersOf(place: PlaceCard, places: readonly PlaceCard[]): StationId[] {
  const skills = (p: PlaceCard, least: number): FacetId[] => FACET_IDS.filter((id) => (p.claims[id] ?? 0) >= least).map(standsFor)
  const main = skills(place, 1)
  return places.filter((p) => p.station !== place.station && skills(p, 0.01).some((id) => main.includes(id))).map((p) => p.station)
}
