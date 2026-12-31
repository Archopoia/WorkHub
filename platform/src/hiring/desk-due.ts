import { bothWays, moment } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { awaitsRetake, callRated, dated, dayOf, idOf, leftToRate, leftToRead, nameKey, owedBy, personOf, present, readingOrder, stillToMeet, whomToMeet, type Choice } from './desk-state'
import type { Application, Desk } from './model'

/** What to do next at a desk, told to one person who works at it. */

/** From the thing that takes one click to the thing that can wait. Decides between steps that are due on the same day. */
const STEPS = ['answer', 'review', 'rate', 'guide', 'call', 'invite', 'cards', 'decide', 'choose', 'read', 'interview', 'retake', 'close', 'wait'] as const

/** One thing to do, ready to be shown. */
export interface Due {
  /** Which step it is, so that a page can put the right button beside the sentence. */
  what: (typeof STEPS)[number]
  text: Text
  /** Whom it is about, or null when it is about all of them. */
  application: string | null
  /** The day by which it should be done, or on which it happens. */
  until: string | null
  /** That day has passed. */
  late: boolean
}

const T = {
  // Both are also true when people have applied and taken it back.
  nobodyYet: { en: 'There are no applications at the moment. People can apply until {day}.', fr: 'Il n’y a pas de candidature pour le moment. On peut postuler jusqu’au {day}.' },
  nobody: { en: 'There are no applications. You can close the job.', fr: 'Il n’y a pas de candidature. Vous pouvez clore le poste.' },
  waitOne: { en: 'One person has applied so far. All answers are read together from {day}.', fr: 'Une personne a postulé jusqu’ici. Toutes les réponses se lisent ensemble à partir du {day}.' },
  wait: { en: '{n} people have applied so far. All answers are read together from {day}.', fr: '{n} personnes ont postulé jusqu’ici. Toutes les réponses se lisent ensemble à partir du {day}.' },
  readOne: { en: 'Read one answer, without the name. You promised to answer by {day}.', fr: 'Lisez une réponse, sans le nom. Vous avez promis de répondre au plus tard le {day}.' },
  read: { en: 'Read {n} answers to one question, without the names. You promised to answer by {day}.', fr: 'Lisez {n} réponses à une question, sans les noms. Vous avez promis de répondre au plus tard le {day}.' },
  meetAll: { en: 'Say whom you meet. There is room for everybody whose answers meet the job.', fr: 'Dites qui vous rencontrez. Il y a de la place pour toutes les personnes dont les réponses conviennent au poste.' },
  meetNobody: { en: 'No answers reached the middle description. Read them once more, or settle that you meet nobody.', fr: 'Aucune réponse n’atteint la description du milieu. Relisez-les, ou décidez de ne rencontrer personne.' },
  choose: { en: 'Say whom you meet. {n} people are suitable, and there is room for {places}.', fr: 'Dites qui vous rencontrez. {n} personnes conviennent, et il y a de la place pour {places}.' },
  callNew: { en: 'More answers have come in that meet the job. Call these people too.', fr: 'D’autres réponses qui conviennent au poste sont arrivées. Appelez aussi ces personnes.' },
  call: { en: 'Call {name} for ten minutes and rate the answers.', fr: 'Appelez {name} pendant dix minutes et notez les réponses.' },
  guide: { en: 'Go through the interview questions and lock them. The first interview is on {day}.', fr: 'Parcourez les questions de l’entretien et verrouillez-les. Le premier entretien a lieu le {day}.' },
  guideAhead: { en: 'Go through the interview questions and lock them before the first interview.', fr: 'Parcourez les questions de l’entretien et verrouillez-les avant le premier entretien.' },
  invite: { en: 'Give {name} a date for the interview, no later than {day}.', fr: 'Donnez à {name} une date d’entretien, au plus tard le {day}.' },
  yours: { en: 'You meet {name} on {when}.', fr: 'Vous rencontrez {name} le {when}.' },
  others: { en: '{name} has an interview with {with} on {when}.', fr: '{name} a un entretien avec {with} le {when}.' },
  rate: { en: 'Rate the interview with {name}. It was on {day}.', fr: 'Notez l’entretien avec {name}. Il a eu lieu le {day}.' },
  finish: { en: 'Finish rating the interview with {name}. Questions still open: {n}.', fr: 'Terminez les notes de l’entretien avec {name}. Questions encore ouvertes : {n}.' },
  cards: { en: 'Open the cards of {name}, then decide by {day}.', fr: 'Ouvrez les cartes qui concernent {name}, puis décidez au plus tard le {day}.' },
  decide: { en: 'Decide about {name} by {day}.', fr: 'Décidez pour {name} au plus tard le {day}.' },
  answer: { en: 'Send {name} your answer by {day}.', fr: 'Envoyez votre réponse à {name} au plus tard le {day}.' },
  retake: { en: '{name} may play part of the quest again. Give them until {day}.', fr: '{name} peut refaire une partie de la quête. Laissez-lui le temps jusqu’au {day}.' },
  review: { en: '{name} asks for another look. {decider} decided the first time, so somebody else answers by {day}.', fr: '{name} demande un nouveau regard. {decider} a décidé la première fois : quelqu’un d’autre répond au plus tard le {day}.' },
  reviewNotYou: { en: '{name} asks for another look. You decided the first time, so ask somebody else to answer by {day}.', fr: '{name} demande un nouveau regard. Vous avez décidé la première fois : demandez à quelqu’un d’autre de répondre au plus tard le {day}.' },
  close: { en: 'Everybody has an answer. You can close the job.', fr: 'Tout le monde a une réponse. Vous pouvez clore le poste.' },

  lateOne: { en: 'You promised {name} an answer by {day}. {next}', fr: 'Vous avez promis une réponse à {name} au plus tard le {day}. {next}' },
  lateAll: { en: 'You promised everybody an answer by {day}. {next}', fr: 'Vous avez promis une réponse à tout le monde au plus tard le {day}. {next}' },
  nextRead: { en: 'Read the answers now.', fr: 'Lisez les réponses maintenant.' },
  nextChoose: { en: 'Say now whom you meet.', fr: 'Dites maintenant qui vous rencontrez.' },
  nextCall: { en: 'Call now.', fr: 'Appelez maintenant.' },
  nextInvite: { en: 'Offer a date now.', fr: 'Proposez une date maintenant.' },
  nextInterview: { en: 'The interview is on {when}.', fr: 'L’entretien a lieu le {when}.' },
  nextRate: { en: 'Rate the interview now.', fr: 'Notez l’entretien maintenant.' },
  nextRound: { en: 'First finish the interviews that are left.', fr: 'Terminez d’abord les entretiens qui restent.' },
  nextDecide: { en: 'Decide now.', fr: 'Décidez maintenant.' },
  nextAnswer: { en: 'It is written. Send it now.', fr: 'Elle est écrite. Envoyez-la maintenant.' },
  nextReview: { en: 'Look at the decision again now.', fr: 'Revoyez la décision maintenant.' },
  nextReviewNotYou: { en: 'Ask somebody else to look at your decision again now.', fr: 'Demandez maintenant à quelqu’un d’autre de revoir votre décision.' },
} satisfies Record<string, Text>

/** One thing to do. `next` is set when somebody waits for an answer behind it: it is what to say once the promised day has passed. */
interface Step {
  what: Due['what']
  application: Application | null
  until: string | null
  text: Text
  next?: Text
}

/**
 * What to do next, most urgent first: answers that are late, then whatever else is late, then by
 * the day. Among people it follows the reader's own random order, and nothing that somebody did in
 * a quest or wrote about themselves can move them up or down.
 */
export function dueList(desk: Desk, now: string, reader: string): Due[] {
  const today = dayOf(now)
  const choice = whomToMeet(desk)
  const roundOpen = choice.next === 'read' || stillToMeet(desk).length > 0
  const steps = [...forEverybody(desk, choice, now, reader), ...present(desk).flatMap((a) => forOne(desk, choice, roundOpen, a, now, reader) ?? [])]
  const order = new Map(readingOrder(desk, reader).map((id, i) => [id, i]))
  return steps
    .map((step) => {
      const { what, application, next } = step
      const promised = next ? (application ? owedBy(desk, application) : desk.job.pledge.answersBy) : null
      const owed = promised !== null && today > promised
      const until = owed ? promised : step.until
      const late = owed || (until !== null && today > until)
      const id = application && idOf(application)
      const text = owed && next ? trBoth(application ? T.lateOne : T.lateAll, { name: nameOf(desk, application), day: dated(promised, now), next }) : step.text
      const due: Due = { what, text, application: id, until, late }
      return { due, urgency: [owed ? 0 : late ? 1 : 2, until ?? '9999', STEPS.indexOf(what), (id && order.get(id)) ?? 0] }
    })
    .toSorted((a, b) => compare(a.urgency, b.urgency))
    .map(({ due }) => due)
}

/** What concerns everybody at once. */
function forEverybody(desk: Desk, { next, suitable, places, invite }: Choice, now: string, reader: string): Step[] {
  const { pledge, closedOn } = desk.job
  const { closesOn, readingOn, answersBy } = pledge
  const today = dayOf(now)
  const people = present(desk)
  const all = { application: null, until: answersBy }
  if (closedOn) return []
  if (people.every((a) => a.step === 'answered')) {
    if (people.some((a) => a.review && !a.review.outcome)) return []
    if (today <= closesOn) return [{ ...all, what: 'wait', until: closesOn, text: trBoth(T.nobodyYet, { day: dated(closesOn, now) }) }]
    return [{ ...all, what: 'close', until: null, text: people.length === 0 ? T.nobody : T.close }]
  }
  if (today < readingOn) return [{ ...all, what: 'wait', until: readingOn, text: trBoth(people.length === 1 ? T.waitOne : T.wait, { n: people.length, day: dated(readingOn, now) }) }]
  const steps: Step[] = []
  const left = leftToRead(desk, reader)
  const begun = people.some((a) => a.answerRatings.some((r) => nameKey(r.by) === nameKey(reader)))
  // Ratings only count from somebody who has read everybody, so whoever has begun is asked to finish.
  if (left && (next === 'read' || (next === 'choose' && begun))) steps.push({ ...all, what: 'read', text: trBoth(left.answers === 1 ? T.readOne : T.read, { n: left.answers, day: dated(answersBy, now) }), next: T.nextRead })
  if (next === 'choose') steps.push({ ...all, what: 'choose', text: suitable.length === 0 ? T.meetNobody : suitable.length <= places ? T.meetAll : trBoth(T.choose, { n: suitable.length, places }), next: T.nextChoose })
  if (next === 'call') steps.push({ ...all, what: 'call', text: T.callNew, next: T.nextCall })
  const dates = people.flatMap((a) => (a.step === 'invited' && a.invitation ? [a.invitation.on] : [])).toSorted((a, b) => Date.parse(a) - Date.parse(b))
  if (!desk.guide.lockedOn && (dates.length > 0 || invite.length > 0)) {
    const [first] = dates
    steps.push({ ...all, what: 'guide', until: first ? dayOf(first) : answersBy, text: first ? trBoth(T.guide, { day: dated(first, now) }) : T.guideAhead })
  }
  return steps
}

/** What comes next for one person, or null while they wait for something that concerns everybody. While the round of interviews is open, no cards are. */
function forOne(desk: Desk, { next, invite }: Choice, roundOpen: boolean, application: Application, now: string, reader: string): Step | null {
  const { step, invitation, decision, review } = application
  const until = owedBy(desk, application)
  const name = nameOf(desk, application)
  const day = dated(until, now)
  const todo = (what: Due['what'], text: Text, more: { until?: string; next?: Text } = {}): Step => ({ what, application, until, text, ...more })
  if (step === 'answered') {
    if (!review || review.outcome || !decision) return null
    const decider = decision.by.name
    const mine = nameKey(decider) === nameKey(reader)
    return todo('review', trBoth(mine ? T.reviewNotYou : T.review, { name, decider, day }), { next: mine ? T.nextReviewNotYou : T.nextReview })
  }
  if (step === 'decided') return todo('answer', trBoth(T.answer, { name, day }), { next: T.nextAnswer })
  if (step === 'read' || step === 'called') {
    if (next === 'rate-calls' && step === 'called' && !callRated(desk, application)) return todo('call', trBoth(T.call, { name }), { next: T.nextCall })
    if (next !== 'invite') return null
    return invite.includes(idOf(application)) ? todo('invite', trBoth(T.invite, { name, day }), { next: T.nextInvite }) : todo('decide', trBoth(T.decide, { name, day }), { next: T.nextDecide })
  }
  if (!invitation) return null
  if (step === 'invited' && Date.parse(now) < Date.parse(invitation.on)) {
    const when = bothWays((language) => moment(invitation.on, language))
    return todo('interview', trBoth(isAmong(reader, invitation.with) ? T.yours : T.others, { name, when, with: invitation.with }), { until: dayOf(invitation.on), next: trBoth(T.nextInterview, { when }) })
  }
  const open = leftToRate(desk, application, reader)
  if (step === 'invited' || (step === 'rated' && open > 0)) {
    const text = open > 0 ? trBoth(T.finish, { name, n: open }) : trBoth(T.rate, { name, day: dated(invitation.on, now) })
    return todo('rate', text, { until: dayOf(invitation.on), next: T.nextRate })
  }
  const retake = awaitsRetake(desk, application)
  if (retake && dayOf(now) <= retake) return todo('retake', trBoth(T.retake, { name, day: dated(retake, now) }), { until: retake })
  if (roundOpen) return dayOf(now) > until ? todo('decide', trBoth(T.decide, { name, day }), { next: T.nextRound }) : null
  return step === 'rated' ? todo('cards', trBoth(T.cards, { name, day }), { next: T.nextDecide }) : todo('decide', trBoth(T.decide, { name, day }), { next: T.nextDecide })
}

/** Whether somebody is one of those who hold an interview, as in "Solange Loquet and Reto Boulon". */
function isAmong(reader: string, names: string): boolean {
  const words = (text: string): string => ` ${nameKey(text).replace(/[^\p{L}\p{N}'’-]+/gu, ' ').trim()} `
  return words(names).includes(words(reader))
}

/** Names appear once they may be seen; until then a step is told for everybody. */
function nameOf(desk: Desk, application: Application | null): string {
  return (application && personOf(desk, idOf(application))?.name) ?? ''
}

/** Compares two lists place by place; the first difference decides. */
function compare(a: ReadonlyArray<string | number>, b: ReadonlyArray<string | number>): number {
  for (const [i, x] of a.entries()) {
    const y = b[i]
    if (y !== undefined && x !== y) return x < y ? -1 : 1
  }
  return 0
}
