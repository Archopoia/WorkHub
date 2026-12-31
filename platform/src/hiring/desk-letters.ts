import { said, type Phrase } from '@/core/schema'
import { bothWays, moment } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { FACET_IDS, facet } from '@/science/taxonomy'
import { built } from './cards'
import { answersSettled, applicationOn, callQuestions, choiceOf, idOf, momentsFor, personOf, recordOf, reopened, type Result } from './desk-state'
import { topicsOf } from './guide'
import type { Desk, DeskEntry, Dossier, Reply } from './model'

/** What leaves a desk: the letter to somebody who applied, and the record in sentences. */

const T = {
  published: { en: '{by} put the job online.', fr: '{by} a mis le poste en ligne.' },
  locked: { en: '{by} locked the interview questions. Number of questions: {n}.', fr: '{by} a verrouillé les questions de l’entretien. Nombre de questions : {n}.' },
  received: { en: 'An application arrived.', fr: 'Une candidature est arrivée.' },
  anAnswer: { en: 'the answer to question {n}', fr: 'la réponse à la question {n}' },
  aCall: { en: 'question {n} of the call', fr: 'la question {n} de l’appel' },
  aQuestion: { en: 'question {n} of the interview', fr: 'la question {n} de l’entretien' },
  rated: { en: '{by} rated {thing}.', fr: '{by} a noté {thing}.' },
  changed: { en: '{by} changed the rating of {thing}.', fr: '{by} a changé la note de {thing}.' },
  changedFrom: { en: '{by} changed the rating of {thing}, from {from} to {to}.', fr: '{by} a changé la note de {thing}, de {from} à {to}.' },
  noted: { en: '{by} changed the notes on {thing}.', fr: '{by} a modifié les remarques sur {thing}.' },
  notAnswered: { en: '“not answered”', fr: '« sans réponse »' },
  called: { en: '{by} chose a short call for {who}, as for everybody whose answers met the job.', fr: '{by} a choisi un court appel pour {who}, comme pour toutes les personnes dont les réponses convenaient au poste.' },
  meetAll: { en: '{by} decided to meet everybody whose answers met the job. Interviews: {n}.', fr: '{by} a décidé de rencontrer toutes les personnes dont les réponses convenaient au poste. Entretiens : {n}.' },
  drawn: { en: '{by} drew lots among {n} people. Interviews: {places}. The draw has the number {number}.', fr: '{by} a tiré au sort parmi {n} personnes. Entretiens : {places}. Le tirage porte le numéro {number}.' },
  inLine: { en: 'The draw put {who} in place {n} of the line.', fr: 'Le tirage a mis {who} à la place {n} de la file.' },
  amongAll: { en: 'An interview for {who}.', fr: 'Un entretien pour {who}.' },
  invited: { en: '{by} invited {who} to an interview on {when}.', fr: '{by} a invité {who} à un entretien le {when}.' },
  opened: { en: '{by} opened the cards of {who}.', fr: '{by} a ouvert les cartes qui concernent {who}.' },
  closedAgain: { en: 'The cards of {who} were closed again.', fr: 'Les cartes qui concernent {who} ont été refermées.' },
  aside: { en: '{by} set the card “{about}” of {who} aside: {why}', fr: 'Pour {who}, {by} a mis de côté la carte « {about} » : {why}' },
  stopped: { en: '{by} stopped using “{about}” for everybody: {why}', fr: '{by} a cessé d’utiliser « {about} » pour tout le monde : {why}' },
  hired: { en: '{by} decided to hire {who}: {why}', fr: '{by} a décidé d’engager {who} : {why}' },
  declined: { en: '{by} decided not to hire {who}: {why}', fr: '{by} a décidé de ne pas engager {who} : {why}' },
  answered: { en: '{by} sent {who} the answer.', fr: '{by} a envoyé la réponse à {who}.' },
  withdrawn: { en: 'Somebody took an application back.', fr: 'Quelqu’un a retiré sa candidature.' },
  asked: { en: 'Another look was asked for by {who}.', fr: 'Un nouveau regard a été demandé par {who}.' },
  askedWhy: { en: 'Another look was asked for by {who}: “{why}”', fr: 'Un nouveau regard a été demandé par {who} : « {why} »' },
  kept: { en: '{by} looked at {who} again and kept the decision: {why}', fr: '{by} a revu la décision pour {who} et l’a gardée : {why}' },
  taken: { en: '{by} looked at {who} again and took the decision back: {why}', fr: '{by} a revu la décision pour {who} et l’a retirée : {why}' },
  retake: { en: '{by} looked at {who} again, took the decision back and offered a second visit to part of the quest: {why}', fr: '{by} a revu la décision pour {who}, l’a retirée et a proposé de refaire une partie de la quête : {why}' },
  removed: { en: '{by} looked at {who} again, took the decision back and removed a card: {why}', fr: '{by} a revu la décision pour {who}, l’a retirée et a enlevé une carte : {why}' },
  closed: { en: '{by} closed the job.', fr: '{by} a clos le poste.' },
  somebody: { en: 'one person', fr: 'une personne' },
  forgotten: { en: 'the reason was deleted with the application.', fr: 'la raison a été effacée avec la candidature.' },
} satisfies Record<string, Text>

/**
 * The latest letter to one person, ready for the post: that the application has arrived, the
 * invitation, the decision, or what came of another look. It is made from the desk alone, so
 * sending it twice sends the same letter.
 *
 * An invitation holds the two moments to be talked about, because the person sees them first. A
 * page of the House must not show them before the last rating; `momentsOf` knows when.
 */
export function letterTo(desk: Desk, application: string): Result<Reply> {
  const found = applicationOn(desk, application)
  if (!found.ok) return found
  const { dossier, decision, review, invitation, receivedOn } = found.value
  const { house, id: job } = desk.job
  const about = recordOf(desk, application)
  const last = (what: DeskEntry['what']): DeskEntry | undefined => about.findLast((e) => e.what === what)
  const letter = { application, house, job, meeting: null, quest: null, reviewUntil: null }
  // Whoever has looked again signs what they found. It is the news in this letter.
  const secondLook = signed(review?.reason ?? '', review?.by ?? '', '', dossier)
  if (decision) {
    const { outcome: kind, reason, by, quest } = decision
    const on = last('answered')?.on ?? decision.on
    if (review?.outcome === 'kept') return { ok: true, value: { ...letter, kind, on, words: secondLook, quest } }
    // Another look can be asked for once.
    const reviewUntil = kind === 'declined' && !review ? decision.reviewUntil : null
    return { ok: true, value: { ...letter, kind, on, words: signed(reason, by.name, by.role, dossier), quest, reviewUntil } }
  }
  const [invited, looked] = [last('invited'), last('reviewed')]
  if (invitation && invited && (!looked || about.lastIndexOf(invited) > about.lastIndexOf(looked))) {
    const meeting = { ...invitation, topics: topicsOf(desk.job), moments: momentsFor(desk, found.value) }
    return { ok: true, value: { ...letter, kind: 'invited', on: invited.on, words: invited.words.replace(/^\S+ /, ''), meeting } }
  }
  if (reopened(review) && looked) return { ok: true, value: { ...letter, kind: 'received', on: looked.on, words: secondLook } }
  return { ok: true, value: { ...letter, kind: 'received', on: receivedOn, words: '' } }
}

/** A letter ends with the name of whoever wrote it, so that the person knows who has decided. */
function signed(words: string, name: string, role: Phrase, { lang }: Pick<Dossier, 'lang'>): string {
  const whole = `${words}\n\n${[name, role && said(role, lang)].filter(Boolean).join(', ')}`
  return whole.length > 3000 ? words : whole
}

/** One line of the record as a sentence. People are named only where their names may be seen. */
export function logLine(desk: Desk, { what, by, words, application }: DeskEntry): Text {
  const who = (application && personOf(desk, application)?.name) || T.somebody
  const [, head = '', why = T.forgotten] = /^([\w-]+):(?: ([\s\S]+))?$/.exec(words) ?? []
  const value = desk.applications.find((a) => idOf(a) === application)
  switch (what) {
    case 'published':
      return trBoth(T.published, { by })
    case 'criteria-locked':
      return trBoth(T.locked, { by, n: words })
    case 'received':
      return T.received
    case 'answer-rated': {
      const calls = callQuestions(desk).map((q) => q.id)
      if (calls.includes(words.split(' ')[0] ?? '')) return ratingLine(by, words, T.aCall, calls, choiceOf(desk) !== null)
      return ratingLine(by, words, T.anAnswer, desk.job.questions.map((q) => q.id), value !== undefined && answersSettled(desk, value))
    }
    case 'called':
      return trBoth(T.called, { by, who })
    case 'drawn': {
      if (application) return words === '' ? trBoth(T.amongAll, { who }) : trBoth(T.inLine, { who, n: words })
      const settled = choiceOf(desk)
      const n = settled?.line.length ?? 0
      return settled?.number ? trBoth(T.drawn, { by, n, places: settled.places ?? n, number: settled.number }) : trBoth(T.meetAll, { by, n })
    }
    case 'invited': {
      const [on = ''] = words.split(' ')
      return trBoth(T.invited, { by, who, when: bothWays((language) => moment(on, language)) })
    }
    case 'rated':
      return ratingLine(by, words, T.aQuestion, desk.guide.questions.map((q) => q.id), value?.step === 'opened' || value?.step === 'decided' || value?.step === 'answered')
    case 'cards-opened':
      return trBoth(T.opened, { by, who })
    case 'cards-closed':
      return trBoth(T.closedAgain, { who })
    case 'card-set-aside': {
      const id = FACET_IDS.find((f) => f === head)
      return trBoth(T.aside, { by, who, about: id ? facet(id).name : head, why })
    }
    case 'place-stopped': {
      const station = desk.job.quest.stops.find((s) => s.station === head)?.station
      return trBoth(T.stopped, { by, about: (station && built(station)?.name) ?? head, why })
    }
    case 'decided':
      return trBoth(head === 'hired' ? T.hired : T.declined, { by, who, why })
    case 'answered':
      return trBoth(T.answered, { by, who })
    case 'withdrawn':
      return T.withdrawn
    case 'review-asked':
      return words === '' ? trBoth(T.asked, { who }) : trBoth(T.askedWhy, { who, why: words })
    case 'reviewed':
      return trBoth({ kept: T.kept, retake: T.retake, 'card-removed': T.removed }[head] ?? T.taken, { by, who, why })
    case 'closed':
      return trBoth(T.closed, { by })
  }
}

/** A rating in the record: which question, and what was done. What a changed rating was before is told once nobody has to rate alone any more. */
function ratingLine(by: string, words: string, question: Text, ids: readonly string[], together: boolean): Text {
  const [id = '', from, , to] = words.split(' ')
  const thing = trBoth(question, { n: ids.indexOf(id) + 1 })
  const told = (value: string): string | Text => (value === '–' ? T.notAnswered : value)
  if (from && to) return together ? trBoth(T.changedFrom, { by, thing, from: told(from), to: told(to) }) : trBoth(T.changed, { by, thing })
  return trBoth(from ? T.noted : T.rated, { by, thing })
}
