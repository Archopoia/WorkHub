import { hashString } from '@/core/rng'
import { said, type Phrase } from '@/core/schema'
import { bothWays, day } from '@/i18n/format'
import { trBoth, type Lang, type Text } from '@/i18n/text'
import type { StationId } from '@/science/evidence'
import type { FacetId } from '@/science/taxonomy'
import { NOTE, WHY } from './desk-words'
import type { Application, Card, Desk, DeskEntry, Dossier, JobQuestion, Rating } from './model'
import { talkingPoints } from './moments'

/**
 * How things stand at a desk, worked out from what lies on it. Nothing here changes anything.
 *
 * Whoever looks at people sees them one at a time, or all of them in an order that has nothing to
 * do with them. What a card says is only ever read for the one person it belongs to: no list of
 * people in this module, and no number, depends on it.
 */

/** A step that cannot be done, and why, in a plain sentence. */
export interface Refused {
  ok: false
  why: Text
}

/** What a step gives back: the new state, or why it cannot be done. */
export type Result<T> = { ok: true; value: T } | Refused

/** Says no, with the reason. */
export function refuse(why: Text, values?: Record<string, string | number | Text>): Refused {
  return { ok: false, why: values ? trBoth(why, values) : why }
}

/** The day written in an instant, as YYYY-MM-DD. */
export const dayOf = (instant: string): string => instant.slice(0, 10)

/** A day as people write it. The year is left out when it is the present one. */
export const dated = (iso: string, now: string): Text => bothWays((language) => day(iso, { year: Number(now.slice(0, 4)) }, language))

/** The day so many days later. */
export const plusDays = (iso: string, days: number): string => new Date(Date.parse(`${iso}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

/** What somebody wrote, ready to stand inside a sentence of ours. */
export const theirs = (phrase: Phrase): Text => bothWays((language) => said(phrase, language))

/** A name as somebody typed it today and last week: capitals, accents and blanks do not make another person. */
export const nameKey = (name: string): string => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** The random id of an application. It is what stands in place of a name wherever names may not be seen. */
export const idOf = (application: Application): string => application.dossier.application

/** One application on this desk, unless it was taken back. */
export function applicationOn(desk: Desk, application: string): Result<Application> {
  const found = desk.applications.find((a) => idOf(a) === application)
  if (!found) return refuse(WHY.unknown)
  return found.step === 'withdrawn' ? refuse(WHY.gone) : { ok: true, value: found }
}

/** Everybody who has applied and has not taken it back. */
export function present(desk: Desk): Application[] {
  return desk.applications.filter((a) => a.step !== 'withdrawn')
}

/** Everything the record says about one person, oldest first. The person may read it too. */
export function recordOf({ log }: Pick<Desk, 'log'>, application: string): DeskEntry[] {
  return log.filter((e) => e.application === application)
}

/* ───────── reading ───────── */

/**
 * The order in which one reader meets people: random, different for every reader and for every
 * question, and the same again tomorrow. Somebody new slips in without moving the others.
 */
export function readingOrder(desk: Desk, reader: string, question = ''): string[] {
  const turn = new Map(present(desk).map((a) => [idOf(a), hashString(`${desk.seed}/${nameKey(reader)}/${question}/${idOf(a)}`)]))
  return [...turn].toSorted(([a, x], [b, y]) => x - y || (a < b ? -1 : 1)).map(([id]) => id)
}

/** An answer as a reader gets it: without a name, with this reader's own rating and nobody else's. */
export interface AnswerToRead {
  application: string
  /** What the person wrote. Their own name and address are left out where they signed it. */
  text: string
  lang: Lang
  /** Null while this reader has not rated it. */
  rating: Rating | null
}

/** All answers to one question, in this reader's order. The second question opens once the first is rated for everybody, so that one good answer does not colour the next. What this reader never rated and nobody can rate any more is left out. */
export function answersToRead(desk: Desk, reader: string, question: string, now: string): Result<AnswerToRead[]> {
  const closed = notReadable(desk, reader, question, now)
  if (closed) return closed
  const open = new Set(stillReadable(desk))
  const people = new Map(present(desk).flatMap((a) => (open.has(a) || ownRating(a.answerRatings, reader, question) ? [[idOf(a), a] as const] : [])))
  return {
    ok: true,
    value: readingOrder(desk, reader, question).flatMap((id) => {
      const application = people.get(id)
      const text = application ? answerOf(application, question) : ''
      return application && text ? [{ application: id, text: withoutName(text, application.dossier), lang: application.dossier.lang, rating: ownRating(application.answerRatings, reader, question) }] : []
    }),
  }
}

/**
 * What somebody wrote, without their own name and address: many people sign an answer like a letter.
 * Alone, a word of the name only goes when it has a capital, because Rose may write about a rose.
 * What else an answer gives away about a person, no program can take out.
 */
function withoutName(text: string, { person, lang }: Pick<Dossier, 'person' | 'lang'>): string {
  const gap = said(NOTE.ownName, lang)
  const words = person.name.match(/[\p{L}\p{M}]+/gu) ?? []
  const capital = words.filter((w) => /^\p{Lu}/u.test(w))
  // In "Rose van der Berg" the small words are ordinary ones. In "rose berg" they are the name.
  const own = new Set((capital.length > 0 ? capital : words).map(nameKey))
  const whole = new RegExp(`(?<!\\p{L})${words.join('[^\\p{L}]+')}(?!\\p{L})`, 'giu')
  const word = capital.length > 0 ? /(?<!\p{L})\p{Lu}[\p{L}\p{M}]{2,}/gu : /[\p{L}\p{M}]{3,}/gu
  return (words.length > 1 ? text.replace(whole, gap) : text)
    .replace(/[^\s@]+@[^\s@]+\.\p{L}{2,}/gu, gap)
    .replace(word, (w) => (own.has(nameKey(w)) ? gap : w))
    .replace(/(\[\p{L}+\])(?:[ -]\1)+/gu, '$1')
}

/** Why a reader cannot rate the answers to a question yet, or null. */
export function notReadable(desk: Desk, reader: string, question: string, now: string): Refused | null {
  const { questions, pledge } = desk.job
  const at = questions.findIndex((q) => q.id === question)
  if (at < 0) return refuse(WHY.noQuestion)
  if (dayOf(now) < pledge.readingOn) return refuse(WHY.notYet, { day: dated(pledge.readingOn, now) })
  const before = questions.slice(0, at).find((q) => stillReadable(desk).some((a) => !hasRated(a, reader, q)))
  return before ? refuse(WHY.firstQuestion, { ask: theirs(before.ask) }) : null
}

/** Everybody whose written answers can still be rated. Once people have been chosen, that is only whoever has come in since. */
function stillReadable(desk: Desk): Application[] {
  return present(desk).filter((a) => !answersSettled(desk, a))
}

/** What somebody wrote to one question. Empty when they left it out. */
export function answerOf({ dossier }: Application, question: string): string {
  return dossier.answers.find((a) => a.question === question)?.text.trim() ?? ''
}

/** Whether a reader is done with one answer. Where nothing was written there is nothing to rate. */
function hasRated(application: Application, reader: string, { id }: JobQuestion): boolean {
  return answerOf(application, id) === '' || ownRating(application.answerRatings, reader, id) !== null
}

/** Whether a reader is done with everything one person wrote. */
export function hasRead(desk: Desk, application: Application, reader: string): boolean {
  return desk.job.questions.every((q) => hasRated(application, reader, q))
}

/** The answers a reader still has in front of them, for the first question that is not finished. Null: this reader has read everybody. */
export function leftToRead(desk: Desk, reader: string): { question: JobQuestion; answers: number } | null {
  for (const question of desk.job.questions) {
    const answers = stillReadable(desk).filter((a) => !hasRated(a, reader, question)).length
    if (answers > 0) return { question, answers }
  }
  return null
}

/** The rating one person gave to one question, or null while there is none. */
export function ownRating(ratings: readonly Rating[], by: string, question: string): Rating | null {
  return ratings.find((r) => r.question === question && nameKey(r.by) === nameKey(by)) ?? null
}

/* ───────── whom do we meet ───────── */

/** On the telephone everybody hears the questions of the job once more. The calls are rated under these names, against the same descriptions. */
export function callQuestions(desk: Desk): JobQuestion[] {
  return desk.job.questions.map((q) => ({ ...q, id: `call.${q.id}` }))
}

/** How far the House has come in settling whom it meets, and what it can do next. */
export interface Choice {
  /**
   * What comes next. 'read': somebody has to read everybody first. 'choose': one of `options`.
   * 'call' and 'rate-calls': the calls are not finished. 'invite': it is settled whom you meet.
   */
  next: 'read' | 'choose' | 'call' | 'rate-calls' | 'invite'
  options: Array<'meet-all' | 'call' | 'draw'>
  /** Whose answers meet the job, sorted by their random ids. Empty until everybody has been read. */
  suitable: string[]
  /** Interviews promised, or as many as were settled on. */
  places: number
  /** Who still needs a date for the interview. */
  invite: string[]
}

/**
 * Whom the House meets: everybody whose answers meet the job, or some of them by lot when there
 * are more than places, with a short call to all of them before if it likes. Cards play no part.
 *
 * An answer does not meet the job when everybody who rated it put it below the middle description.
 * An answer without a rating never counts against anybody.
 */
export function whomToMeet(desk: Desk): Choice {
  const settled = choiceOf(desk)
  const called = wereCalled(desk)
  const people = present(desk)
  const promised = desk.job.pledge.interviews
  if (people.length === 0 || !everybodyRead(desk, people, called || settled !== null)) return { next: 'read', options: [], suitable: [], places: settled?.places ?? promised, invite: [] }
  const meets = whoMeetsTheJob(desk, people)
  if (settled) {
    const suitable = people.map(idOf).filter((id) => settled.line.includes(id) || meets.has(id))
    return { next: 'invite', options: [], suitable: suitable.toSorted(), places: settled.places ?? suitable.length, invite: withoutDate(desk, settled, meets) }
  }
  const suitable = [...meets].toSorted()
  const waiting = { suitable, places: promised, options: [], invite: [] }
  if (called && people.some((a) => a.step === 'read' && meets.has(idOf(a)))) return { ...waiting, next: 'call' }
  if (called && people.some((a) => a.step === 'called' && !callRated(desk, a))) return { ...waiting, next: 'rate-calls' }
  const room = suitable.length <= promised
  return { ...waiting, next: 'choose', options: room ? ['meet-all'] : called ? ['draw', 'meet-all'] : ['call', 'draw', 'meet-all'] }
}

const wereCalled = ({ log }: Pick<Desk, 'log'>): boolean => log.some((e) => e.what === 'called')

/** Whether every question of a call has a value or "not answered", from whoever made it. */
export function callRated(desk: Desk, { answerRatings }: Application): boolean {
  return callQuestions(desk).every((q) => answerRatings.some((r) => r.question === q.id))
}

/** Whether people have been chosen on the ratings of the written answers. From then on those ratings stay as they are. */
export function answersSettled(desk: Desk, { step }: Application): boolean {
  return step !== 'received' && (wereCalled(desk) || choiceOf(desk) !== null)
}

/** Before anybody is chosen, one and the same person has to read everybody. Whoever comes in after that needs one reader. */
function everybodyRead(desk: Desk, people: readonly Application[], chosen: boolean): boolean {
  return chosen ? people.every((a) => a.step !== 'received') : readersOf(desk, people).length > 0
}

/** Those who have read all of these people. */
function readersOf(desk: Desk, people: readonly Application[]): string[] {
  const names = new Set(people.flatMap((a) => a.answerRatings.map((r) => nameKey(r.by))))
  // Where nobody wrote anything there is nobody to wait for.
  return people.every((a) => hasRead(desk, a, '')) ? ['', ...names] : [...names].filter((name) => people.every((a) => hasRead(desk, a, name)))
}

/** Everybody whose answers meet the job, by id. */
function whoMeetsTheJob(desk: Desk, people: readonly Application[]): Set<string> {
  const chosenAt = desk.log.findIndex((e) => e.what === 'called' || e.what === 'drawn')
  const inTime = new Set(desk.log.slice(0, chosenAt).flatMap((e) => (e.what === 'received' ? [e.application] : [])))
  const late = (id: string): boolean => chosenAt >= 0 && !inTime.has(id)
  const early = people.filter((a) => !late(idOf(a)))
  // All are measured with the same eyes: whoever has read only some of them does not count.
  const readers = readersOf(desk, early)
  const calls = callQuestions(desk).map((q) => q.id)
  const written = desk.job.questions.map((q) => q.id)
  const meets = (a: Application): boolean => {
    if (reopened(a.review)) return true
    const onThePhone = a.answerRatings.some((r) => calls.includes(r.question))
    const counts = (r: Rating): boolean => onThePhone || late(idOf(a)) || readers.includes(nameKey(r.by))
    // Whoever was not called when the others were had answers that did not meet the job.
    if (chosenAt >= 0 && a.step === 'read' && !late(idOf(a))) return false
    return (onThePhone ? calls : written).every((id) => {
      const values = a.answerRatings.flatMap((r) => (r.question === id && r.value !== null && counts(r) ? [r.value] : []))
      return values.length === 0 || values.some((v) => v >= 3)
    })
  }
  return new Set(people.filter(meets).map(idOf))
}

/** Somebody else has looked at a refusal and taken it back. */
export function reopened(review: Application['review']): boolean {
  return review !== null && review.outcome !== null && review.outcome !== 'kept'
}

/** Another look can be asked for, and has to be answered, within this many days. */
export const REVIEW_DAYS = 30

/** How long a House waits for somebody who may play part of the quest again. */
const RETAKE_DAYS = 14

/** The day by which somebody has an answer: the one promised with the job, or thirty days from the day they asked for another look or were given it. */
export function owedBy(desk: Pick<Desk, 'job' | 'log'>, { dossier, review }: Application): string {
  if (!review) return desk.job.pledge.answersBy
  const looked = recordOf(desk, dossier.application).findLast((e) => e.what === 'reviewed')
  return plusDays(dayOf(reopened(review) && looked ? looked.on : review.askedOn), REVIEW_DAYS)
}

/** The last day on which a second visit is waited for, while it has not arrived. Null: nothing is awaited. */
export function awaitsRetake(desk: Pick<Desk, 'log'>, { dossier, review }: Application): string | null {
  if (review?.outcome !== 'retake') return null
  const about = recordOf(desk, dossier.application)
  const looked = about.findLastIndex((e) => e.what === 'reviewed')
  const from = about[looked]
  return !from || about.slice(looked).some((e) => e.what === 'received') ? null : plusDays(dayOf(from.on), RETAKE_DAYS)
}

/** Whom the House settled on. The number makes a draw repeatable. Without one there was no draw, and everybody suitable is met. */
export interface Settled {
  places: number | null
  number: number | null
  /** By id, in drawn order. */
  line: string[]
}

/** Reads the choice back from the record of the desk, where it stands for everybody to check. */
export function choiceOf({ log }: Pick<Desk, 'log'>): Settled | null {
  const at = log.findLastIndex((e) => e.what === 'drawn' && e.application === null)
  if (at < 0) return null
  const words = /^(\d+) #(\d+)$/.exec(log[at]?.words ?? '')
  const line = log.slice(at + 1).flatMap((e) => (e.what === 'drawn' && e.application ? [e.application] : []))
  return { places: words ? Number(words[1]) : null, number: words ? Number(words[2]) : null, line }
}

/** Who of those chosen has no date yet. A place that somebody gave back goes to the next in line. */
function withoutDate(desk: Desk, { places, line }: Settled, meets: ReadonlySet<string>): string[] {
  const people = new Map(desk.applications.map((a) => [idOf(a), a]))
  const waiting = (a: Application): boolean => (a.step === 'read' || a.step === 'called') && a.invitation === null
  const again = [...people.values()].filter((a) => reopened(a.review) && waiting(a)).map(idOf)
  if ([...people.values()].some((a) => a.decision?.outcome === 'hired')) return again
  // Whoever came in after the choice stands behind the others, in an order nobody has chosen.
  const late = readingOrder(desk, '').filter((id) => !line.includes(id) && meets.has(id))
  let room = places ?? Infinity
  const invite: string[] = []
  for (const id of [...line, ...late]) {
    const application = people.get(id)
    if (!application || again.includes(id)) continue
    // Taking the application back or being refused without a meeting leaves the place to somebody else.
    if ((application.step === 'withdrawn' || application.decision) && !wasMet(desk, id)) continue
    if (room-- <= 0) break
    if (waiting(application)) invite.push(id)
  }
  return [...again, ...invite]
}

/** Whether an interview with this person has been held, even if they took the application back later. */
function wasMet({ log }: Pick<Desk, 'log'>, application: string): boolean {
  return log.some((e) => e.what === 'rated' && e.application === application)
}

/** Somebody in their own words: name and contact, the language they wrote in, what draws them to the work, what they say about each fact of the first day, and their answers. */
export type Person = Dossier['person'] & Pick<Dossier, 'lang' | 'why' | 'dayOne' | 'answers'>

/**
 * Who somebody is, once it is settled whom you meet or the person has to be called. Before that
 * nobody sees any of it, because a few words about oneself tell as much as a name. What draws them
 * to the work and what they say about the first day open the conversation, and are never rated.
 */
export function personOf(desk: Desk, application: string): Person | null {
  const found = applicationOn(desk, application)
  if (!found.ok) return null
  const { step, dossier } = found.value
  if (step === 'received' || (step === 'read' && !choiceOf(desk))) return null
  const { person, lang, why, dayOne, answers } = dossier
  return { ...person, lang, why, dayOne, answers }
}

/* ───────── interviews ───────── */

/** Whether somebody has put a value or "not answered" to every question of an interview. */
export function ratedAll(desk: Desk, { interviewRatings }: Application, by: string): boolean {
  return desk.guide.questions.every((q) => ownRating(interviewRatings, by, q.id) !== null)
}

/** How many questions somebody has left open after beginning to rate an interview. */
export function leftToRate(desk: Desk, { interviewRatings }: Application, by: string): number {
  const own = desk.guide.questions.filter((q) => ownRating(interviewRatings, by, q.id) !== null).length
  return own === 0 ? 0 : desk.guide.questions.length - own
}

/** People who are still to be met before the round is complete and cards can open. */
export function stillToMeet(desk: Desk): string[] {
  return [...whomToMeet(desk).invite, ...present(desk).filter((a) => a.step === 'invited').map(idOf)]
}

/**
 * The ratings of one person that somebody may see: always their own. Those of others come out once
 * their own are complete or the cards are open, so that everybody rates alone.
 */
export function ratingsFor(desk: Desk, application: string, reader: string): Result<{ answers: Rating[]; interview: Rating[] }> {
  const found = applicationOn(desk, application)
  if (!found.ok) return found
  const { value } = found
  const own = (r: Rating): boolean => nameKey(r.by) === nameKey(reader)
  const together = ratedAll(desk, value, reader) || hasOpened(desk, application, reader)
  return { ok: true, value: { answers: answersSettled(desk, value) ? value.answerRatings : value.answerRatings.filter(own), interview: together ? value.interviewRatings : value.interviewRatings.filter(own) } }
}

/** The two things from the quest to talk about at the end of an interview, for somebody who has rated every question. They are not rated. */
export function momentsOf(desk: Desk, application: string, reader: string): Result<Text[]> {
  const found = applicationOn(desk, application)
  if (!found.ok) return found
  if (!found.value.invitation) return refuse(WHY.noInterview)
  return ratedAll(desk, found.value, reader) || hasOpened(desk, application, reader) ? { ok: true, value: momentsFor(desk, found.value) } : refuse(WHY.rateFirst)
}

/** The same two moments for the letter of invitation. Pages of the House take `momentsOf`, which knows when they may be seen. */
export function momentsFor(desk: Desk, { dossier }: Application): Text[] {
  const usable = (station: StationId, facet: FacetId): boolean => !desk.stopped.some((s) => s.station === station) && !dossier.cards.some((c) => c.facet === facet && c.status === 'set-aside')
  return talkingPoints(dossier.moments.filter((m) => usable(m.station, m.facet)), hashString(`${desk.seed}/moments/${dossier.application}`))
}

/* ───────── cards ───────── */

/** Whether somebody has opened the cards of this person, and they have not been closed since. */
export function hasOpened(desk: Pick<Desk, 'log'>, application: string, reader: string): boolean {
  const about = recordOf(desk, application)
  const since = about.slice(about.findLastIndex((e) => e.what === 'cards-closed') + 1)
  return since.some((e) => e.what === 'cards-opened' && nameKey(e.by) === nameKey(reader))
}

/** The cards of one person, for somebody who has opened them. Places the House no longer uses are gone from them, with the reason. */
export function cardsOf(desk: Desk, application: string, reader: string): Result<Card[]> {
  const found = applicationOn(desk, application)
  if (!found.ok) return found
  if (!hasOpened(desk, application, reader)) return refuse(WHY.cardsClosed)
  return { ok: true, value: found.value.dossier.cards.map((card) => withoutStopped(desk, card)) }
}

function withoutStopped({ stopped }: Desk, card: Card): Card {
  if (card.status === 'set-aside') return { ...card, seen: [], otherwise: null }
  const seen = card.seen.filter((s) => !stopped.some((p) => p.station === s.station))
  const reasons = stopped.filter((p) => card.seen.some((s) => s.station === p.station)).map((p) => p.reason)
  return seen.length === 0 && reasons.length > 0 ? { ...card, status: 'set-aside', because: reasons.join(' '), seen, otherwise: null } : { ...card, seen }
}
