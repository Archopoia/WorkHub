import type { z } from 'zod'
import { newId } from '@/core/schema'
import { Dossier, type House, type Job, type Reply } from '@/hiring/model'
import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { catalogue, type PlaceCard } from '@/quests/catalogue'
import type { Leg, Stop } from '@/quests/model'
import { dealRoad, sealHolds } from '@/quests/road'
import { dayOf } from '@/science/practice'
import type { FacetId } from '@/science/taxonomy'
import { keepsakeOf, NIGHTS } from './keepsakes'
import { answerTo, candidacyOf, closed, countsFrom, dateOf, dealtAs, obstacleTo, playsOf } from './ledger'
import { Candidacy, type Journey, type VisitRecord } from './model'
import { NOTICE_EDITION } from './notice'
import { Refusal } from './refusal'
import { dated, theirs, together } from './words'

/**
 * An application on the applicant's side, from the notice to the answer.
 *
 * Every step takes a journey and gives back a new one, or refuses with a sentence for the person.
 * The road lies in the journey, dealt and sealed before the first step, so it can be left at any
 * point and taken up again on another day. Until it is sent, everything a person wrote can be
 * changed. What they did in a place cannot, and nobody is ever asked to pick their best visit.
 */

const T = {
  apart: { en: 'This job and this House do not belong together. Open the job again.', fr: 'Ce poste et cette Maison ne vont pas ensemble. Ouvrez à nouveau le poste.' },
  notice: { en: 'The text about this quest has changed since you read it. Please read it again before you start.', fr: 'Le texte sur cette quête a changé depuis votre lecture. Relisez-le avant de commencer.' },
  over: { en: 'All the places of this road are behind you.', fr: 'Tous les lieux de cette route sont derrière vous.' },
  changed: { en: 'This road is no longer the one that was dealt to you, so nothing on it could count. Take the application back and start again.', fr: 'Cette route n’est plus celle qui vous a été donnée, donc rien n’y compterait. Retirez la candidature et recommencez.' },
  keys: { en: 'This application already has its keys.', fr: 'Cette candidature a déjà ses clés.' },
  noVisit: { en: 'This visit is not on this device.', fr: 'Cette visite n’est pas sur cet appareil.' },
  elsewhere: { en: 'This visit does not belong to the next stop of this road.', fr: 'Cette visite n’appartient pas à la prochaine étape de cette route.' },
  counted: { en: 'You have a visit here that counts, so that one answers.', fr: 'Vous avez ici une visite qui compte. C’est donc elle qui répond.' },
  gate: {
    en: '{place}: you were there on {day}. If you open this gate, that visit answers here too. {house} will then read the notes from it, with your application for this job: {title}. If you leave the gate closed, nothing about that visit is sent.',
    fr: '{place} : vous y étiez le {day}. Si vous ouvrez cette vanne, cette visite répond aussi ici. {house} lira alors les notes qui en viennent, avec votre candidature pour ce poste : {title}. Si vous laissez la vanne fermée, rien n’est envoyé de cette visite.',
  },
  replay: { en: 'You can also play the place again, with other tasks.', fr: 'Vous pouvez aussi rejouer ce lieu, avec d’autres tâches.' },
  resting: { en: 'A new visit there counts from {day}.', fr: 'Une nouvelle visite y compte à partir du {day}.' },
  cannotAnswer: { en: 'This visit cannot answer here. It has to be your latest one in this place, at the same level, played to the end and not older than twelve months.', fr: 'Cette visite ne peut pas répondre ici. Il faut la dernière dans ce lieu, au même niveau, jouée jusqu’au bout, et de moins de douze mois.' },
  noNight: { en: 'Night has not fallen on this road.', fr: 'La nuit n’est pas tombée sur cette route.' },
  noWay: { en: 'That was not one of the two.', fr: 'Ce n’était pas l’un des deux.' },
  tooLong: { en: 'There is room for {room} characters here. Your text has {length}.', fr: 'Il y a de la place pour {room} caractères ici. Votre texte en a {length}.' },
  noQuestion: { en: 'This job does not ask that question.', fr: 'Ce poste ne pose pas cette question.' },
  noFact: { en: 'This job names fewer things for the first day.', fr: 'Ce poste demande moins de choses pour le premier jour.' },
  noCard: { en: 'This job does not look at that skill, so there is no note to remark on.', fr: 'Ce poste ne regarde pas cette compétence. Il n’y a donc pas de note à commenter.' },
  sent: { en: 'You sent this application on {day}, so it can no longer be changed. For anything else, write to {contact}.', fr: 'Vous avez envoyé cette candidature le {day}. Elle ne peut plus être modifiée. Pour le reste, écrivez à {contact}.' },
  withdrawn: { en: 'You have taken this application back.', fr: 'Vous avez retiré cette candidature.' },
  decided: { en: 'The House has decided already. If something has changed for you, write to {contact}.', fr: 'La Maison a déjà décidé. Si quelque chose a changé pour vous, écrivez à {contact}.' },
  unfinished: { en: 'Something is still missing.', fr: 'Il manque encore quelque chose.' },
  oneAhead: { en: 'One place of this road is still ahead.', fr: 'Il reste un lieu sur cette route.' },
  ahead: { en: '{n} places of this road are still ahead.', fr: 'Il reste {n} lieux sur cette route.' },
  answer: { en: 'This question has no answer yet: “{ask}”', fr: 'Cette question attend encore une réponse : « {ask} »' },
  firstDay: { en: 'Say of everything that must be true on the first day whether it is, or whether you want to talk about it.', fr: 'Pour chaque chose qui doit être vraie le premier jour, dites si elle l’est ou si vous voulez en parler.' },
  name: { en: 'Your name is missing.', fr: 'Il manque votre nom.' },
  contact: { en: 'The House needs an address or a telephone number to answer you.', fr: 'La Maison a besoin d’une adresse ou d’un numéro de téléphone pour vous répondre.' },
  otherReply: { en: 'This answer belongs to another application.', fr: 'Cette réponse concerne une autre candidature.' },
} satisfies Record<string, Text>

/** How many characters fit where. Taken from the models, so that a page can count along and never promises more room than there is. */
export const ROOM = {
  why: most(Candidacy.shape.why),
  answer: most(Candidacy.shape.answers.element.shape.text),
  dayOne: most(Candidacy.shape.dayOne.element.shape.words),
  remark: most(Candidacy.shape.remarks.valueType),
  name: most(Dossier.shape.person.shape.name),
  contact: most(Dossier.shape.person.shape.contact),
}

/** Without fresh numbers of at least this many bytes somebody could work out the forms of a road beforehand. */
const ENTROPY = 16

/**
 * Starts an application: deals the whole road and seals it. `notice` says which text was read, when
 * and in which language; without the current one nothing begins.
 *
 * Dealing takes a moment, and a journey can grow in the meantime. Whoever keeps journeys therefore
 * adds the finished candidacy to the newest one with `addCandidacy`.
 */
export async function beginCandidacy(journey: Journey, house: House, job: Job, notice: Candidacy['notice'], entropy: Uint8Array, now: string, places: readonly PlaceCard[] = catalogue()): Promise<{ journey: Journey; candidacy: Candidacy }> {
  if (house.id !== job.house) throw new Refusal(T.apart)
  const obstacle = obstacleTo(journey, job, now, places)
  if (obstacle) throw new Refusal(obstacle)
  if (notice.edition !== NOTICE_EDITION || Date.parse(notice.on) > Date.parse(now)) throw new Refusal(T.notice)
  if (entropy.length < ENTROPY) throw new Error(`a road needs ${ENTROPY} fresh bytes, not ${entropy.length}`)
  const id = newId('application')
  const candidacy: Candidacy = {
    id,
    house,
    job,
    road: await dealRoad(job, id, entropy, playsOf(journey), places),
    plot: null,
    notice,
    startedOn: now,
    state: 'playing',
    visits: job.quest.stops.map(() => null),
    reused: [],
    keepsakes: [],
    choice: null,
    why: '',
    answers: job.questions.map((q) => ({ question: q.id, text: '' })),
    dayOne: [],
    // Nobody should have to type their name twice.
    person: journey.candidacies.at(-1)?.person ?? { name: '', contact: '' },
    keys: null,
    remarks: {},
    sentOn: null,
    replies: [],
  }
  return { journey: addCandidacy(journey, candidacy, places), candidacy }
}

/** Puts a freshly dealt application into a journey. One application for each job, unless the earlier one was taken back. */
export function addCandidacy(journey: Journey, candidacy: Candidacy, places: readonly PlaceCard[] = catalogue()): Journey {
  if (journey.candidacies.some((c) => c.id === candidacy.id)) return journey
  const obstacle = obstacleTo(journey, candidacy.job, candidacy.startedOn, places)
  if (obstacle) throw new Refusal(obstacle)
  return { ...journey, candidacies: [...journey.candidacies, candidacy] }
}

/** Where a road goes on. */
export interface NextStop {
  index: number
  stop: Stop
  /** What to play there, exactly. */
  leg: Leg
  /** Night falls before this stop: a camp, a small question, and a good point to go on another day. */
  night: boolean
}

/** The next stop of a road, or null once all of them are behind. */
export function nextStop({ job, road, visits }: Pick<Candidacy, 'job' | 'road' | 'visits'>): NextStop | null {
  const index = visits.indexOf(null)
  const stop = job.quest.stops[index]
  const leg = road.legs[index]
  return stop && leg ? { index, stop, leg, night: index > 0 && index === road.nightAfter } : null
}

/** Takes up a road, the first time or again on another day. It has to be the one that was dealt, place for place, or nothing on it would count. */
export async function takeUp(candidacy: Candidacy): Promise<NextStop | null> {
  const { id, job, road } = candidacy
  if (road.application !== id || road.job !== job.id || !(await sealHolds(road))) throw new Refusal(T.changed)
  return nextStop(candidacy)
}

/** Remembers where on the land the road of an application runs. The first answer stays: people find a place where they left it. */
export function settlePlot(journey: Journey, application: string, plot: { spring: string; spots: readonly string[] }): Journey {
  const candidacy = candidacyOf(journey, application)
  return candidacy.plot ? journey : put(journey, { ...candidacy, plot: { spring: plot.spring, spots: [...plot.spots] } })
}

/**
 * Lets a visit made for this application answer for its next stop. A visit that does not count may
 * answer too, or whoever has a slow machine would be stuck: the House then reads that nothing was
 * measured. Offer the place again first. A visit that counts cannot be passed over for one that does not.
 */
export function settleStop(journey: Journey, application: string, visit: string): Journey {
  return change(journey, application, (candidacy) => {
    const { leg } = onward(candidacy)
    const made = visitOf(journey, visit)
    if (made.application !== application || !dealtAs(leg, made)) throw new Refusal(T.elsewhere)
    if (!made.counted && countsHere(journey, application, leg)) throw new Refusal(T.counted)
    return answered(candidacy, made)
  })
}

/** An earlier visit that could answer for the next stop, and what has to be said before somebody lets it. */
export interface Reusable {
  visit: VisitRecord
  says: Text
}

/** The second gate: the one earlier visit that could answer for the next stop, or null. It is offered, and nothing happens unless the person opens the gate. */
export function reusable(journey: Journey, application: string, now: string, places: readonly PlaceCard[] = catalogue()): Reusable | null {
  const { house, job, road, visits, sentOn, state } = candidacyOf(journey, application)
  const next = sentOn || state === 'withdrawn' ? null : nextStop({ job, road, visits })
  // Whoever has played this stop already is answered by that, however it went.
  if (!next || countsHere(journey, application, next.leg)) return null
  const { station } = next.stop
  // One visit speaks for one stop, also on a road that leads to the same place twice.
  const visit = answerTo({ visits: journey.visits.filter((v) => !visits.includes(v.id)) }, next.stop, now, places)
  const place = places.find((p) => p.station === station)
  if (!visit || !place) return null
  const from = countsFrom(playsOf(journey), station, dayOf(now))
  const again = from === dayOf(now) ? T.replay : trBoth(T.resting, { day: dated(dateOf(from), now) })
  return { visit, says: together([trBoth(T.gate, { place: place.name, day: dated(visit.startedOn, now), house: house.name, title: theirs(job.title) }), again]) }
}

/** Opens the second gate. Only the person may do this, stop by stop, after reading what `reusable` says; `visit` is the one they were shown. */
export function reuse(journey: Journey, application: string, visit: string, now: string, places: readonly PlaceCard[] = catalogue()): Journey {
  return change(journey, application, (candidacy) => {
    const { index } = onward(candidacy)
    const offered = reusable(journey, application, now, places)?.visit
    if (offered?.id !== visit) throw new Refusal(T.cannotAnswer)
    return { ...answered(candidacy, offered), reused: [...candidacy.reused, index] }
  })
}

/** Answers the small question of the night. It has no consequence but a line in the drawn letter. */
export function choose(journey: Journey, application: string, way: string): Journey {
  return change(journey, application, ({ road, visits }) => {
    if (road.nightAfter === 0 || visits.slice(0, road.nightAfter).includes(null)) throw new Refusal(T.noNight)
    if (!NIGHTS[road.story].ways.some((w) => w.id === way)) throw new Refusal(T.noWay)
    return { choice: way }
  })
}

/** What a person can write into an application. Only what is given changes. */
export interface Words {
  /** What draws them to this work. May stay empty. */
  why?: string
  /** By id of the question. */
  answers?: Readonly<Record<string, string>>
  /** The whole list, in the order in which the job names what must be true on the first day. */
  dayOne?: Candidacy['dayOne']
  person?: Partial<Candidacy['person']>
  /** A word of their own about a note, by skill. An empty one takes it away. */
  remarks?: Partial<Readonly<Record<FacetId, string>>>
}

/** Writes something into an application. It is kept as it was typed; what is still missing is told by `missing`. */
export function write(journey: Journey, application: string, words: Words): Journey {
  return change(journey, application, ({ job, why, answers, dayOne, person, remarks }) => {
    const { why: reason = why, answers: given = {}, dayOne: facts = dayOne, person: who = {}, remarks: said = {} } = words
    if (Object.keys(given).some((id) => !job.questions.some((q) => q.id === id))) throw new Refusal(T.noQuestion)
    if (facts.length > job.dayOne.length) throw new Refusal(T.noFact)
    if (Object.keys(said).some((id) => !job.needs.some((n) => n.facet === id))) throw new Refusal(T.noCard)
    const { name = person.name, contact = person.contact } = who
    fits(ROOM.why, reason)
    fits(ROOM.answer, ...Object.values(given))
    fits(ROOM.dayOne, ...facts.map((f) => f.words))
    fits(ROOM.remark, ...Object.values(said))
    fits(ROOM.name, name)
    fits(ROOM.contact, contact)
    return {
      why: reason,
      answers: answers.map(({ question, text }) => ({ question, text: given[question] ?? text })),
      dayOne: facts,
      person: { name, contact },
      remarks: Object.fromEntries(Object.entries({ ...remarks, ...said }).filter(([, text]) => text !== '')),
    }
  })
}

/** Gives an application its own pair of keys, made by net/seal.ts. The mailbox and the House know it by them, so it keeps the first pair. */
export function keepKeys(journey: Journey, application: string, keys: NonNullable<Candidacy['keys']>): Journey {
  return change(journey, application, (candidacy) => {
    if (candidacy.keys) throw new Refusal(T.keys)
    return { keys }
  })
}

/** What an application still needs before it can be sent, one sentence for each thing. Why the work draws somebody is never among them. */
export function missing({ job, visits, answers, dayOne, person }: Pick<Candidacy, 'job' | 'visits' | 'answers' | 'dayOne' | 'person'>): Text[] {
  const ahead = visits.filter((v) => v === null).length
  const { name, contact } = Dossier.shape.person.shape
  return [
    ...(ahead === 0 ? [] : [ahead === 1 ? T.oneAhead : trBoth(T.ahead, { n: ahead })]),
    ...job.questions.filter((q) => !answers.some((a) => a.question === q.id && a.text.trim() !== '')).map((q) => trBoth(T.answer, { ask: theirs(q.ask) })),
    ...(dayOne.length < job.dayOne.length ? [T.firstDay] : []),
    ...(name.safeParse(person.name).success ? [] : [T.name]),
    ...(contact.safeParse(person.contact).success ? [] : [T.contact]),
  ]
}

/** Whether everything is there that a House needs in order to read an application. */
export function ready(candidacy: Pick<Candidacy, 'job' | 'visits' | 'answers' | 'dayOne' | 'person'>): boolean {
  return missing(candidacy).length === 0
}

/** Remembers that an application is on its way. From then on nothing in it changes. Ask `closed` before handing it over, because a job may have closed in the meantime. */
export function markSent(journey: Journey, application: string, now: string): Journey {
  const candidacy = unsent(candidacyOf(journey, application))
  const late = closed(candidacy.job, now)
  if (late) throw new Refusal(late)
  const gaps = missing(candidacy)
  if (gaps.length > 0) throw new Refusal(together([T.unfinished, ...gaps]))
  return put(journey, { ...candidacy, state: 'sent', sentOn: now })
}

/** Takes in what a House has sent back. The same answer twice changes nothing, and the latest one tells how things stand, in whatever order they arrive. */
export function takeReply(journey: Journey, reply: Reply): Journey {
  const candidacy = candidacyOf(journey, reply.application)
  if (reply.house !== candidacy.house.id || reply.job !== candidacy.job.id) throw new Refusal(T.otherReply)
  if (candidacy.replies.some((r) => r.kind === reply.kind && r.on === reply.on)) return journey
  const replies = [...candidacy.replies, reply].toSorted((a, b) => Date.parse(a.on) - Date.parse(b.on))
  return put(journey, {
    ...candidacy,
    replies,
    state: candidacy.state === 'withdrawn' ? 'withdrawn' : standing(replies),
    // An answer proves that the application has arrived, even if this device was switched off before it could remember sending it.
    sentOn: candidacy.sentOn ?? reply.on,
  })
}

/** Takes an application back. Everything the person did stays theirs, and they may start again for the same job. */
export function withdraw(journey: Journey, application: string): Journey {
  const candidacy = candidacyOf(journey, application)
  if (candidacy.state === 'withdrawn') throw new Refusal(T.withdrawn)
  if (candidacy.state === 'hired' || candidacy.state === 'declined') throw new Refusal(trBoth(T.decided, { contact: candidacy.house.contact.email }))
  return put(journey, { ...candidacy, state: 'withdrawn' })
}

/**
 * How things stand after some answers, oldest first. A House confirms a second time that it has an
 * application when somebody else has looked at a decision and taken it back: then everything is
 * open again. A job that closes ends every application that was not successful.
 */
function standing(replies: readonly Reply[]): Candidacy['state'] {
  return replies.reduce<Candidacy['state']>((state, { kind }) => (kind === 'received' ? 'sent' : kind !== 'closed' ? kind : state === 'hired' ? state : 'declined'), 'sent')
}

/** Changes an application that is not sent yet, and notes whether it is complete now. */
function change(journey: Journey, application: string, step: (candidacy: Candidacy) => Partial<Candidacy>): Journey {
  const before = unsent(candidacyOf(journey, application))
  const after = { ...before, ...step(before) }
  return put(journey, { ...after, state: ready(after) ? 'ready' : 'playing' })
}

function put(journey: Journey, candidacy: Candidacy): Journey {
  return { ...journey, candidacies: journey.candidacies.map((c) => (c.id === candidacy.id ? candidacy : c)) }
}

function unsent(candidacy: Candidacy): Candidacy {
  if (candidacy.state === 'withdrawn') throw new Refusal(T.withdrawn)
  if (candidacy.sentOn) throw new Refusal(trBoth(T.sent, { day: dated(candidacy.sentOn), contact: candidacy.house.contact.email }))
  return candidacy
}

function onward(candidacy: Candidacy): NextStop {
  const next = nextStop(candidacy)
  if (!next) throw new Refusal(T.over)
  return next
}

/** The next stop is behind once a visit answers for it, and Plume may keep something of it. */
function answered(candidacy: Candidacy, visit: VisitRecord): Partial<Candidacy> {
  const { index } = onward(candidacy)
  const kept = keepsakeOf(visit)
  return { visits: candidacy.visits.with(index, visit.id), keepsakes: kept ? [...candidacy.keepsakes, kept] : candidacy.keepsakes }
}

function visitOf(journey: Journey, id: string): VisitRecord {
  const visit = journey.visits.find((v) => v.id === id)
  if (!visit) throw new Refusal(T.noVisit)
  return visit
}

/** Whether a visit that counts was made for this very stop. */
function countsHere(journey: Journey, application: string, leg: Leg): boolean {
  return journey.visits.some((v) => v.application === application && v.counted && dealtAs(leg, v))
}

function fits(room: number, ...texts: readonly string[]): void {
  const long = texts.find((text) => text.length > room)
  if (long !== undefined) throw new Refusal(trBoth(T.tooLong, { room: inFigures(room), length: inFigures(long.length) }))
}

function inFigures(n: number): Text {
  return bothWays((language) => number(n, 0, language))
}

function most({ maxLength }: z.ZodString): number {
  if (maxLength === null) throw new Error('the model sets no limit here')
  return maxLength
}
