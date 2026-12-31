import { createRng, type Rng } from '@/core/rng'
import { Instant, said, type Phrase } from '@/core/schema'
import { bothWays } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import type { StationId } from '@/science/evidence'
import { facet, type FacetId } from '@/science/taxonomy'
import { built } from './cards'
import { answerOf, answersSettled, applicationOn, awaitsRetake, callQuestions, choiceOf, dated, dayOf, hasOpened, hasRead, idOf, leftToRate, nameKey, notReadable, owedBy, ownRating, plusDays, present, ratedAll, recordOf, refuse, reopened, REVIEW_DAYS, stillToMeet, theirs, whomToMeet, type Refused, type Result } from './desk-state'
import { NOTE, WHY } from './desk-words'
import { playedAsAsked } from './dossier'
import { checkJob, checkReason, checkWords } from './guards'
import { described, draftGuide, minutesFor, slotsIn } from './guide'
import { GuideQuestion, type Application, type Card, type Decision, type Desk, type DeskEntry, type Dossier, type House, type Job, type Member, type Rating } from './model'

/**
 * The House's side of a job, from the day it goes online to the day everybody has an answer.
 *
 * Every step takes the desk, what is to be done, who does it and when, in this order. It gives back
 * a new desk with one more line in its record, or a plain sentence that says why it cannot be done.
 * A page shows that sentence as it is. Steps never change what they are given, so a page can
 * try one just to learn whether it would work.
 *
 *   The job        openDesk · closeJob
 *   Coming in      receive · withdraw
 *   Reading        answersToRead → rateAnswer: all answers to one question, then the next, without names
 *   Whom to meet   whomToMeet → meetAll, call or drawLots. From then on personOf says who somebody is
 *   The interview  writeGuide · lockGuide · invite → rate → momentsOf
 *   The cards      openCards → cardsOf, one person at a time · setAside · stopPlace
 *   The answer     decide → answer → letterTo, which is what is sent
 *   Another look   askReview → review
 *   Every day      dueList says what to do next, recordOf and logLine what has been done
 *
 * Whoever shows a list of people takes `readingOrder` and never `desk.applications`, which lies in
 * the order of arrival. There is no way here to sort, filter or count people by what their cards say.
 */
export { answersToRead, callQuestions, cardsOf, choiceOf, leftToRate, leftToRead, momentsOf, personOf, ratingsFor, readingOrder, recordOf, stillToMeet, whomToMeet } from './desk-state'
export type { AnswerToRead, Choice, Person, Result, Settled } from './desk-state'
export { letterTo, logLine } from './desk-letters'
export { dueList, type Due } from './desk-due'

const DAY = 86_400_000
/** A reason shorter than this is a formula. */
const REASON = 40

/* ───────── the job ───────── */

/** Puts a job on the desk at the moment it goes online. It is checked once more, the interview is drafted, and the record begins. `seed` is any whole number: it makes the orders of this desk. */
export function openDesk(house: House, job: Job, seed: number, by: string, now: string): Result<Desk> {
  if (job.house !== house.id) return refuse(WHY.otherHouse)
  const stop = checkJob(job, house).find((f) => f.stops)
  if (stop) return refuse(stop.why)
  return nameless(by) ?? { ok: true, value: { job, guide: draftGuide(job), seed: seed >>> 0, applications: [], stopped: [], log: [entry(now, by, 'published')] } }
}

/** Ends a job. Possible only when everybody who applied has an answer. */
export function closeJob(desk: Desk, by: string, now: string): Result<Desk> {
  const { job } = desk
  if (job.closedOn) return refuse(WHY.closed)
  if (dayOf(now) <= job.pledge.closesOn) return refuse(WHY.stillOpen, { day: dated(job.pledge.closesOn, now) })
  const waiting = present(desk).filter((a) => a.step !== 'answered').length
  if (waiting > 0) return waiting === 1 ? refuse(WHY.oneWaits) : refuse(WHY.someWait, { n: waiting })
  if (present(desk).some((a) => a.review && !a.review.outcome)) return refuse(WHY.reviewWaits)
  return nameless(by) ?? { ok: true, value: { ...desk, job: { ...job, closedOn: now }, log: [...desk.log, entry(now, by, 'closed')] } }
}

/* ───────── coming in, and going ───────── */

/**
 * Takes in an application. `counted` is what `await recount(dossier)` found. Notes that do not come
 * out the same when the House counts again are never shown, and nobody is refused for them,
 * because a mistake of ours can be behind it. The proof is forgotten afterwards.
 */
export function receive(desk: Desk, dossier: Dossier, counted: ReadonlyArray<{ station: StationId; agrees: boolean }>, now: string): Result<Desk> {
  const { job } = desk
  const { application, person, sentOn } = dossier
  if (dossier.house !== job.house || dossier.job !== job.id) return refuse(WHY.otherJob)
  const line = entry(now, '', 'received', application)
  const before = desk.applications.find((a) => idOf(a) === application)
  if (before) {
    const found = applicationOn(desk, application)
    if (!found.ok) return found
    if (!awaitsRetake(desk, before) || Date.parse(sentOn) <= Date.parse(before.dossier.sentOn)) return refuse(WHY.here)
    // A second visit replaces the notes and nothing else.
    return change(desk, before, { dossier: { ...before.dossier, ...countedAgain(dossier, job, counted), sentOn } }, line)
  }
  // A clock on the other side that runs ahead must not cost anybody the application.
  const sent = Math.min(Date.parse(sentOn), Date.parse(now))
  if (sent >= Date.parse(`${job.pledge.closesOn}T24:00:00-12:00`)) return refuse(WHY.late, { day: dated(job.pledge.closesOn, now), ...person })
  if (job.closedOn) return refuse(WHY.afterClosing, { ...person })
  const arrived: Application = { dossier: { ...dossier, ...countedAgain(dossier, job, counted), proof: [] }, receivedOn: now, step: 'received', answerRatings: [], interviewRatings: [], invitation: null, decision: null, review: null }
  // Where nothing was written there is nothing to read, and nobody waits for a reader.
  const step = job.questions.every((q) => answerOf(arrived, q.id) === '') ? 'read' : 'received'
  return { ok: true, value: { ...desk, applications: [...desk.applications, { ...arrived, step }], log: [...desk.log, line] } }
}

/** Takes an application back for the person who sent it. Everything they wrote and did leaves the desk; the record only keeps that it happened. */
export function withdraw(desk: Desk, application: string, now: string): Result<Desk> {
  const found = applicationOn(desk, application)
  if (!found.ok) return found
  if (found.value.step === 'answered') return refuse(WHY.answered)
  const { dossier } = found.value
  const emptied: Dossier = {
    ...dossier,
    person: { name: application, contact: application },
    why: '',
    answers: [],
    dayOne: [],
    cards: dossier.cards.map(({ facet: id, task, silent, rung }) => ({ facet: id, task, status: 'set-aside', because: null, seen: [], silent, otherwise: null, rung, remark: null })),
    moments: [],
    proof: [],
    replyKey: null,
  }
  const log = desk.log.map((e) => (e.application === application ? unsaid(e) : e))
  return change({ ...desk, log }, found.value, { dossier: emptied, step: 'withdrawn', answerRatings: [], interviewRatings: [], invitation: null, decision: null, review: null }, entry(now, '', 'withdrawn', application))
}

/** A line of the record without what was said by somebody or about them. What was done stays, and the place in a draw, which has to stay repeatable. */
function unsaid(line: DeskEntry): DeskEntry {
  const words = line.what === 'drawn' ? line.words : line.what === 'review-asked' ? '' : (line.words.split(' ')[0] ?? '')
  return words === line.words ? line : { ...line, words }
}

/** Cards and moments as the House may see them: one card for each skill of the job, and only what came out the same when it was counted again. */
function countedAgain(dossier: Dossier, job: Job, counted: ReadonlyArray<{ station: StationId; agrees: boolean }>): Pick<Dossier, 'cards' | 'moments'> {
  const asAsked = playedAsAsked(dossier, job)
  const differs = (station: StationId): boolean => !asAsked || counted.some((c) => c.station === station && !c.agrees)
  const known = (station: StationId): boolean => counted.some((c) => c.station === station)
  const cards = job.needs.map(({ facet: id, task }): Card => {
    const card = dossier.cards.find((c) => c.facet === id)
    if (!card) return { facet: id, task, status: 'not-measured', because: NOTE.noCard, seen: [], silent: NOTE.empty, otherwise: null, rung: 'E0', remark: null }
    const seen = card.seen.filter((s) => !differs(s.station))
    if (card.seen.length > 0 && seen.length === 0) return { ...card, status: 'set-aside', because: NOTE.countDiffers, seen, silent: NOTE.empty, otherwise: null }
    const more = [
      ...card.seen.filter((s) => differs(s.station)).map((s) => trBoth(NOTE.placeDiffers, { place: placeName(s.station) })),
      ...seen.filter((s) => !known(s.station)).map((s) => trBoth(NOTE.notCounted, { place: placeName(s.station) })),
    ]
    return { ...card, seen, silent: together([card.silent, ...more]) }
  })
  return { cards, moments: dossier.moments.filter((m) => !differs(m.station) && job.needs.some((n) => n.facet === m.facet)) }
}

/* ───────── reading, and whom to meet ───────── */

/** A rating as somebody gives it. Null means "not answered", and is never a low rating. */
export type Mark = Pick<Rating, 'question' | 'value'> & { note?: string }

/**
 * Rates one written answer, or one question of a call (their ids come from `callQuestions`).
 * `answersToRead` has the answers in the order of this reader. A rating can be changed until people are chosen on it.
 */
export function rateAnswer(desk: Desk, application: string, mark: Mark, by: string, now: string): Result<Desk> {
  const found = workable(desk, application, by)
  if (!found.ok) return found
  const { value } = found
  if (callQuestions(desk).some((q) => q.id === mark.question)) {
    if (value.step !== 'called') return refuse(WHY.notCalled)
    if (choiceOf(desk)) return refuse(WHY.settledRatings)
  } else {
    const closed = notReadable(desk, by, mark.question, now)
    if (closed) return closed
    if (answersSettled(desk, value)) return refuse(WHY.settledRatings)
    if (mark.value !== null && answerOf(value, mark.question) === '') return refuse(WHY.nothingWritten)
  }
  const marked = withMark(value.answerRatings, mark, by, now)
  if (!marked.ok) return marked
  const { ratings: answerRatings, words } = marked.value
  if (words === null) return { ok: true, value: desk }
  const read = value.step === 'received' && hasRead(desk, { ...value, answerRatings }, by)
  return change(desk, value, { answerRatings, step: read ? 'read' : value.step }, entry(now, by, 'answer-rated', application, words))
}

/** Gives an interview to everybody whose answers meet the job, whether that is fewer or more than promised. Their names come out. */
export function meetAll(desk: Desk, by: string, now: string): Result<Desk> {
  const closed = notChoosable(desk, by)
  if (closed) return closed
  const { suitable } = whomToMeet(desk)
  return { ok: true, value: { ...desk, log: [...desk.log, entry(now, by, 'drawn', null, 'all'), ...suitable.map((id) => entry(now, by, 'drawn', id))] } }
}

/** When more people are suitable than there are places: a ten-minute call to every one of them, with the same questions. Doing it again later includes whoever has come in since. */
export function call(desk: Desk, by: string, now: string): Result<Desk> {
  if (desk.job.closedOn) return refuse(WHY.closed)
  const { next, options, suitable } = whomToMeet(desk)
  if (next === 'read') return refuse(unread(desk))
  if (next === 'invite') return refuse(WHY.settled)
  if (next === 'rate-calls') return refuse(WHY.callsFirst)
  if (next === 'choose' && !options.includes('call')) return refuse(options.includes('draw') ? WHY.calledAlready : WHY.roomForAll)
  const people = suitable.filter((id) => desk.applications.some((a) => idOf(a) === id && a.step === 'read'))
  return (
    nameless(by) ?? {
      ok: true,
      value: { ...desk, applications: desk.applications.map((a) => (people.includes(idOf(a)) ? { ...a, step: 'called' } : a)), log: [...desk.log, ...people.map((id) => entry(now, by, 'called', id))] },
    }
  )
}

/**
 * Draws who is met when more people are suitable than there are places, once for each job. The
 * number of the draw and the whole line stay in the record, so that anybody can draw it again with
 * `drawnLine`. When somebody in front takes the application back, the next in line moves up.
 */
export function drawLots(desk: Desk, places: number, rng: Rng, by: string, now: string): Result<Desk> {
  const closed = notChoosable(desk, by)
  if (closed) return closed
  const { suitable, places: promised } = whomToMeet(desk)
  const held = Math.floor(places)
  if (!(held >= promised)) return refuse(WHY.fewer, { places: promised })
  if (suitable.length <= held) return refuse(WHY.roomForAll)
  const number = rng.int(1, 999_999_999)
  const line = drawnLine(suitable, number).map((id, i) => entry(now, by, 'drawn', id, String(i + 1)))
  return { ok: true, value: { ...desk, log: [...desk.log, entry(now, by, 'drawn', null, `${held} #${number}`), ...line] } }
}

/** The line that a number draws from a group of people: the same number and the same people always give the same line. */
export function drawnLine(people: readonly string[], number: number): string[] {
  return createRng(number).shuffle(people.toSorted())
}

function notChoosable(desk: Desk, by: string): Refused | null {
  if (desk.job.closedOn) return refuse(WHY.closed)
  const why = { read: unread(desk), invite: WHY.settled, 'rate-calls': WHY.callsFirst, call: WHY.callNew, choose: null }[whomToMeet(desk).next]
  return why ? refuse(why) : nameless(by)
}

/** That somebody still has to be read, before the choice or because they came in after it. */
function unread(desk: Desk): Text {
  return desk.log.some((e) => e.what === 'called' || e.what === 'drawn') ? WHY.newFirst : WHY.readFirst
}

/* ───────── the interview ───────── */

/** Keeps the questions as the House has rewritten them. They have to be locked afterwards, also when they were locked before. */
export function writeGuide(desk: Desk, questions: readonly GuideQuestion[]): Result<Desk> {
  if (desk.job.closedOn) return refuse(WHY.closed)
  if (desk.log.some((e) => e.what === 'rated')) return refuse(WHY.guideFixed)
  if (questions.length < 1 || questions.length > 12 || new Set(questions.map((q) => q.id)).size < questions.length) return refuse(WHY.guideSize)
  // A desk that holds an empty question could not be read back from where it is kept.
  const written = questions.flatMap((q) => GuideQuestion.safeParse(q).data ?? [])
  if (written.length < questions.length) return refuse(WHY.blank)
  const minutes = minutesFor(questions.length)
  const told = Math.min(...desk.applications.map((a) => a.invitation?.minutes ?? Infinity))
  if (minutes > told) return refuse(WHY.longer, { minutes: told })
  return { ok: true, value: { ...desk, guide: { lockedOn: null, minutes, questions: written } } }
}

/** Fixes the questions, the descriptions and what counts double. Without this no interview can be rated, and after the first one nothing changes any more. */
export function lockGuide(desk: Desk, by: string, now: string): Result<Desk> {
  const { guide, job } = desk
  if (job.closedOn) return refuse(WHY.closed)
  if (guide.lockedOn) return refuse(WHY.lockedAlready)
  for (const question of guide.questions) {
    const { ask, anchors } = question
    const [slot] = slotsIn(question)
    if (slot) return refuse(WHY.slot, { slot: bothWays((language) => slotsIn({ ask: said(ask, language) })[0] ?? slot) })
    if (!described(anchors)) return refuse(WHY.anchors, { ask: theirs(ask) })
    const stop = [ask, anchors.low, anchors.middle, anchors.high].map(notToBeAsked).find((why) => why !== null)
    if (stop) return refuse(stop)
  }
  const without = job.needs.find((n) => !guide.questions.some((q) => q.about === n.facet))
  if (without) return refuse(WHY.noQuestionFor, { need: facet(without.facet).name })
  if (guide.questions.filter((q) => q.about === 'unseen').length < job.unseen.length) return refuse(WHY.unseenFirst, { n: job.unseen.length })
  return nameless(by) ?? { ok: true, value: { ...desk, guide: { ...guide, lockedOn: now }, log: [...desk.log, entry(now, by, 'criteria-locked', null, String(guide.questions.length))] } }
}

/** Why something may not stand in an interview, or null. What somebody typed in one language is read as both. */
function notToBeAsked(phrase: Phrase): Text | null {
  const { en, fr } = typeof phrase === 'string' ? { en: phrase, fr: phrase } : phrase
  return [...checkWords(en, 'en'), ...checkWords(fr, 'fr')].find((f) => f.stops)?.why ?? null
}

/** An interview to be offered. `words` say where it is, and whatever else the person should know. */
export interface Meeting {
  on: string
  with: string
  words: string
}

/** Invites one of those you meet (`whomToMeet(desk).invite`), or changes the time. The letter goes out with `letterTo`: it names the topics and the two moments, and says how long it takes. */
export function invite(desk: Desk, application: string, meeting: Meeting, by: string, now: string): Result<Desk> {
  const found = workable(desk, application, by)
  if (!found.ok) return found
  const { value } = found
  if (value.step !== 'invited') {
    if (value.decision) return refuse(WHY.decided)
    if (value.invitation) return refuse(WHY.metAlready)
    const { next, invite: people } = whomToMeet(desk)
    if (next !== 'invite') return refuse(next === 'read' ? unread(desk) : WHY.settleFirst)
    if (!people.includes(application)) return refuse(WHY.notChosen)
  }
  if (!Instant.safeParse(meeting.on).success) return refuse(WHY.when)
  const day = dayOf(meeting.on)
  const first = plusDays(dayOf(now), 2)
  if (day < first) return refuse(WHY.twoDays, { day: dated(first, now) })
  const promised = owedBy(desk, value)
  // Once the promise cannot be kept any more, a late interview is better than none.
  if (day > promised && first <= promised) return refuse(WHY.beforeAnswers, { day: dated(promised, now) })
  const host = meeting.with.trim()
  if (!isName(host)) return refuse(WHY.withWhom)
  const words = meeting.words.trim()
  if (words.length < 3) return refuse(WHY.where)
  const invitation = { on: meeting.on, minutes: desk.guide.minutes, with: host }
  return tooLong(words, 1900) ?? change(desk, value, { invitation, step: 'invited' }, entry(now, by, 'invited', application, `${meeting.on} ${words}`))
}

/**
 * Rates one question of an interview, right after the answer. Everybody who listens rates alone:
 * the ratings of others come out when one's own are complete. A rating changed after the cards were
 * open closes them again, and the record says so.
 */
export function rate(desk: Desk, application: string, mark: Mark, by: string, now: string): Result<Desk> {
  const found = workable(desk, application, by)
  if (!found.ok) return found
  const { value } = found
  const { step, invitation, interviewRatings } = value
  if (step === 'decided' || step === 'answered') return refuse(WHY.decided)
  if (!invitation) return refuse(WHY.notInvited)
  if (!desk.guide.lockedOn) return refuse(WHY.lockFirst)
  if (dayOf(now) < dayOf(invitation.on)) return refuse(WHY.interviewAhead, { day: dated(invitation.on, now) })
  const at = desk.guide.questions.findIndex((q) => q.id === mark.question)
  if (at < 0) return refuse(WHY.notInGuide)
  if (step === 'opened' && !ownRating(interviewRatings, by, mark.question)) return refuse(WHY.cardsAreOpen)
  const before = desk.guide.questions.slice(0, at).find((q) => !ownRating(interviewRatings, by, q.id))
  if (before) return refuse(WHY.inOrder, { ask: theirs(before.ask) })
  const marked = withMark(interviewRatings, mark, by, now)
  if (!marked.ok) return marked
  const { ratings, words } = marked.value
  if (words === null) return { ok: true, value: desk }
  const lines = [entry(now, by, 'rated', application, words), ...(step === 'opened' ? [entry(now, by, 'cards-closed', application)] : [])]
  return change(desk, value, { interviewRatings: ratings, step: step === 'opened' || ratedAll(desk, { ...value, interviewRatings: ratings }, by) ? 'rated' : step }, ...lines)
}

/* ───────── the cards ───────── */

/**
 * Opens the cards of one person for one member of the House, when all interviews of the round are
 * rated. `cardsOf` then shows them. Doing it twice changes nothing.
 */
export function openCards(desk: Desk, application: string, by: Member, now: string): Result<Desk> {
  const found = applicationOn(desk, application)
  if (!found.ok) return found
  const { value } = found
  if (!by.trainedOn) return refuse(WHY.learnFirst)
  if (!value.invitation) return refuse(WHY.needsInterview)
  if (value.step === 'invited') return refuse(WHY.rateAll)
  // Whoever looks at a refusal again must not wait for interviews with others.
  const closed = value.review && !value.review.outcome ? null : roundOpen(desk)
  if (closed) return closed
  if (value.step === 'rated') {
    const early = unfinished(desk, value, by.name, now)
    if (early) return early
    const busy = value.interviewRatings.find((r) => leftToRate(desk, value, r.by) > 0 && Date.parse(now) - Date.parse(r.on) < DAY)
    if (busy) return refuse(WHY.othersRating, { name: busy.by })
  }
  if (hasOpened(desk, application, by.name)) return { ok: true, value: desk }
  return nameless(by.name) ?? change(desk, value, { step: value.step === 'rated' ? 'opened' : value.step }, entry(now, by.name, 'cards-opened', application))
}

/** Why the round of interviews is not complete yet, or null. */
function roundOpen(desk: Desk): Refused | null {
  if (whomToMeet(desk).next === 'read') return refuse(unread(desk))
  const [first, ...more] = stillToMeet(desk)
  if (!first) return null
  const person = applicationOn(desk, first)
  return more.length === 0 && person.ok ? refuse(WHY.oneToMeet, { name: person.value.dossier.person.name }) : refuse(WHY.moreToMeet, { n: more.length + 1 })
}

/** Why somebody cannot go on with a person they have met, or null: their own ratings have gaps, or a second visit is on its way. */
function unfinished(desk: Desk, value: Application, by: string, now: string): Refused | null {
  const own = leftToRate(desk, value, by)
  if (own > 0) return refuse(WHY.finishYours, { n: own })
  const retake = awaitsRetake(desk, value)
  return retake && dayOf(now) <= retake ? refuse(WHY.retakeAhead, { day: dated(retake, now) }) : null
}

/** Puts one card of one person aside, with the reason: a noise, an interruption, a doubt. It is not used from then on. */
export function setAside(desk: Desk, application: string, about: FacetId, reason: string, by: Member, now: string): Result<Desk> {
  const found = workable(desk, application, by.name)
  if (!found.ok) return found
  const { value } = found
  if (value.decision) return refuse(WHY.decided)
  if (!hasOpened(desk, application, by.name)) return refuse(WHY.openFirst)
  const card = value.dossier.cards.find((c) => c.facet === about)
  if (!card) return refuse(WHY.noCardHere)
  if (card.status === 'set-aside') return refuse(WHY.asideAlready)
  const why = reason.trim()
  if (why.length < 10) return refuse(WHY.sayWhy)
  return tooLong(why, 1900) ?? change(desk, value, { dossier: withoutCard(value.dossier, about, why) }, entry(now, by.name, 'card-set-aside', application, `${about}: ${why}`))
}

/** Stops using one place for this job, for everybody alike, with the reason. Its sentences and moments are gone from all cards, also from those still to come. */
export function stopPlace(desk: Desk, station: StationId, reason: string, by: Member, now: string): Result<Desk> {
  if (desk.job.closedOn) return refuse(WHY.closed)
  if (!desk.job.quest.stops.some((s) => s.station === station)) return refuse(WHY.noPlace)
  if (desk.stopped.some((s) => s.station === station)) return refuse(WHY.stoppedAlready)
  const why = reason.trim()
  if (why.length < 10) return refuse(WHY.sayWhy)
  return nameless(by.name) ?? tooLong(why, 1900) ?? { ok: true, value: { ...desk, stopped: [...desk.stopped, { station, reason: why }], log: [...desk.log, entry(now, by.name, 'place-stopped', null, `${station}: ${why}`)] } }
}

/* ───────── the answer ───────── */

/** A decision as somebody writes it. `quest` says what part the quest played; the person reads that too. */
export type Verdict = Pick<Decision, 'outcome' | 'reason' | 'quest'>

/**
 * Decides about one person, in the words of whoever decides. Until the answer has gone out it can
 * be corrected. `hasty` has a sentence for somebody who goes very fast.
 */
export function decide(desk: Desk, application: string, { outcome, reason, quest }: Verdict, by: Member, now: string): Result<Desk> {
  const found = workable(desk, application, by.name)
  if (!found.ok) return found
  const { value } = found
  if (value.step === 'answered') return refuse(WHY.sent)
  if (value.review?.outcome === 'kept') return refuse(WHY.reviewStands)
  if (!by.trainedOn) return refuse(WHY.learnFirst)
  const first = firstDecider(desk, value)
  if (first && nameKey(first) === nameKey(by.name)) return refuse(WHY.somebodyElse)
  const early = tooEarly(desk, value, outcome, by.name, now)
  if (early) return early
  const words = reason.trim()
  if (quest !== 'none' && !value.invitation) return refuse(WHY.noTalk)
  if (quest === 'one-of-several' && !hasOpened(desk, application, by.name)) return refuse(WHY.cardsUnopened)
  const unusable = notOwnWords(desk, value, words)
  if (unusable) return unusable
  const decision: Decision = { outcome, reason: words, quest, by: { name: by.name.trim(), role: by.role }, on: now, reviewUntil: plusDays(dayOf(now), REVIEW_DAYS) }
  return change(desk, value, { decision, step: 'decided' }, entry(now, by.name, 'decided', application, `${outcome}: ${words}`))
}

/** A sentence for somebody who decided about another person less than half a minute ago, or null. Show it beside the button; it stops nobody. */
export function hasty({ log }: Pick<Desk, 'log'>, by: string, now: string): Text | null {
  const last = log.findLast((e) => e.what === 'decided' && nameKey(e.by) === nameKey(by))
  return last && Date.parse(now) - Date.parse(last.on) < 30_000 ? NOTE.hasty : null
}

/** Remembers that the answer goes out. From this day the person can ask for another look, for thirty days. Send `letterTo` afterwards. */
export function answer(desk: Desk, application: string, by: string, now: string): Result<Desk> {
  const found = applicationOn(desk, application)
  if (!found.ok) return found
  const { value } = found
  if (value.step === 'answered') return refuse(WHY.answered)
  if (value.step !== 'decided' || !value.decision) return refuse(WHY.decideFirst)
  const decision = value.review ? value.decision : { ...value.decision, reviewUntil: plusDays(dayOf(now), REVIEW_DAYS) }
  return nameless(by) ?? change(desk, value, { decision, step: 'answered' }, entry(now, by, 'answered', application))
}

/** Why it is too early to decide about somebody, or null. */
function tooEarly(desk: Desk, value: Application, outcome: Decision['outcome'], by: string, now: string): Refused | null {
  const { invitation, step } = value
  const { next, invite: people } = whomToMeet(desk)
  if (invitation && step === 'invited') return refuse(WHY.meetFirst, { day: dated(invitation.on, now) })
  if (next === 'read') return refuse(unread(desk))
  if (!invitation) {
    if (outcome === 'hired') return refuse(WHY.hireAfterInterview)
    if (next !== 'invite') return refuse(WHY.settleFirst)
    return people.includes(idOf(value)) ? refuse(WHY.hasPlace) : null
  }
  const early = unfinished(desk, value, by, now)
  if (early) return early
  const waiting = stillToMeet(desk).length
  return outcome === 'hired' && waiting > 0 ? refuse(WHY.roundFirst, { n: waiting }) : null
}

/** Whoever made a decision that was taken back later. The next one has to come from somebody else. */
function firstDecider(desk: Desk, { dossier, review: look }: Application): string | null {
  if (!reopened(look)) return null
  const about = recordOf(desk, dossier.application)
  return about.slice(0, about.findLastIndex((e) => e.what === 'reviewed')).findLast((e) => e.what === 'decided')?.by ?? null
}

/** Why a reason cannot go to the person like this, or null: too short, the same as one of the last three, or resting on something that may not decide. */
function notOwnWords(desk: Desk, value: Application, reason: string): Refused | null {
  if (reason.length < REASON) return refuse(WHY.ownWords)
  // Neither another name nor other commas make two sentences different. The record keeps the first 1900 characters.
  const names = new Set(desk.applications.flatMap((a) => nameKey(a.dossier.person.name).split(' ')))
  const bare = (words: string): string => (nameKey(words.slice(0, 1900)).match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !names.has(w)).join(' ')
  const last = desk.log.filter((e) => (e.what === 'decided' || e.what === 'reviewed') && e.application !== idOf(value)).slice(-3)
  if (last.some((e) => bare(e.words.replace(/^[\w-]+: /, '')) === bare(reason))) return refuse(WHY.sameWords)
  const stop = checkReason(reason).find((f) => f.stops)
  return stop ? refuse(stop.why) : tooLong(reason, 3000)
}

/* ───────── another look ───────── */

/** The person asks for somebody else to look again. Once, within thirty days of the answer, also after the job has closed. */
export function askReview(desk: Desk, application: string, words: string, now: string): Result<Desk> {
  const found = applicationOn(desk, application)
  if (!found.ok) return found
  const { value } = found
  if (value.review) return refuse(WHY.onceOnly)
  if (value.step !== 'answered' || !value.decision) return refuse(WHY.noAnswerYet)
  if (value.decision.outcome === 'hired') return refuse(WHY.hired)
  if (dayOf(now) > value.decision.reviewUntil) return refuse(WHY.reviewOver, { day: dated(value.decision.reviewUntil, now) })
  const theirWords = words.trim()
  return tooLong(theirWords, 2000) ?? change(desk, value, { review: { askedOn: now, words: theirWords, by: null, outcome: null, reason: null } }, entry(now, '', 'review-asked', application, theirWords))
}

/** What somebody else found when they looked again. 'card-removed' takes `about`: the skill whose card goes. */
export type SecondLook = { outcome: 'kept' | 'changed' | 'retake'; reason: string } | { outcome: 'card-removed'; about: FacetId; reason: string }

/**
 * Somebody other than the decider looks again and answers in their own words. 'kept' leaves the
 * decision as it is. Everything else takes it back, and somebody other than the first decider
 * decides anew: a person who was never met gets an interview now, whatever the number of places.
 */
export function review(desk: Desk, application: string, look: SecondLook, by: Member, now: string): Result<Desk> {
  const found = applicationOn(desk, application)
  if (!found.ok) return found
  const { value } = found
  const { decision, dossier } = value
  const { outcome } = look
  if (!value.review || value.review.outcome || !decision) return refuse(WHY.notAsked)
  if (nameKey(by.name) === nameKey(decision.by.name)) return refuse(WHY.otherEyes)
  if (!by.trainedOn) return refuse(WHY.learnFirst)
  if ((outcome === 'retake' || outcome === 'card-removed') && decision.quest === 'none') return refuse(WHY.questNoPart)
  if (look.outcome === 'card-removed' && !dossier.cards.some((c) => c.facet === look.about)) return refuse(WHY.noCardHere)
  const reason = look.reason.trim()
  const unusable = nameless(by.name) ?? notOwnWords(desk, value, reason)
  if (unusable) return unusable
  const looked = { ...value.review, by: by.name.trim(), outcome, reason }
  const line = entry(now, by.name, 'reviewed', application, `${outcome}: ${reason}`)
  if (outcome === 'kept') return change(desk, value, { review: looked, step: 'decided' }, line)
  const back = value.invitation ? 'rated' : value.answerRatings.some((r) => r.question.startsWith('call.')) ? 'called' : 'read'
  const wasOpen = recordOf(desk, application).some((e) => e.what === 'cards-opened')
  return change(
    { ...desk, job: { ...desk.job, closedOn: null } },
    value,
    { review: looked, decision: null, step: back, dossier: look.outcome === 'card-removed' ? withoutCard(dossier, look.about, reason) : dossier },
    line,
    ...(wasOpen ? [entry(now, by.name, 'cards-closed', application)] : []),
  )
}

/* ───────── small helpers ───────── */

/** An application that can still be worked on, by somebody who has said who they are. */
function workable(desk: Desk, application: string, by: string): Result<Application> {
  if (desk.job.closedOn) return refuse(WHY.closed)
  return nameless(by) ?? applicationOn(desk, application)
}

const isName = (name: string): boolean => name.trim().length >= 2 && name.trim().length <= 80

const nameless = (by: string): Refused | null => (isName(by) ? null : refuse(WHY.who))

/** Everybody else's application, and every line written so far, stays the very same object. */
function change(desk: Desk, value: Application, news: Partial<Application>, ...lines: DeskEntry[]): Result<Desk> {
  return { ok: true, value: { ...desk, applications: desk.applications.map((a) => (idOf(a) === idOf(value) ? { ...a, ...news } : a)), log: [...desk.log, ...lines] } }
}

function entry(on: string, by: string, what: DeskEntry['what'], application: string | null = null, words = ''): DeskEntry {
  return { on, by: by.trim(), what, application, words: words.slice(0, 2000) }
}

/** Puts a rating where it belongs. `words` are for the record: the question, and what a change has changed. Null: everything is as it was. */
function withMark(ratings: readonly Rating[], { question, value, note = '' }: Mark, by: string, on: string): Result<{ ratings: Rating[]; words: string | null }> {
  const mine = ownRating(ratings, by, question)
  const rating: Rating = { by: by.trim(), question, value, note: note.trim(), on }
  const long = tooLong(rating.note, 2000)
  if (long) return long
  if (!mine) return { ok: true, value: { ratings: [...ratings, rating], words: question } }
  const words = mine.value !== value ? `${question} ${mine.value ?? '–'} → ${value ?? '–'}` : mine.note !== rating.note ? `${question} note` : null
  return { ok: true, value: { ratings: ratings.map((r) => (r === mine ? rating : r)), words } }
}

function withoutCard(dossier: Dossier, about: FacetId, because: string): Dossier {
  return { ...dossier, cards: dossier.cards.map((c) => (c.facet === about ? { ...c, status: 'set-aside', because } : c)) }
}

function tooLong({ length }: string, room: number): Refused | null {
  return length > room ? refuse(WHY.tooLong, { room, length }) : null
}

const placeName = (station: StationId): Text => built(station)?.name ?? NOTE.onePlace

function together(sentences: readonly Text[]): Text {
  return { en: sentences.map((s) => s.en).join(' '), fr: sentences.map((s) => s.fr).join(' ') }
}
