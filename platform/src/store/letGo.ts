import type { Application, Desk } from '@/hiring/model'
import type { Household } from './houseShape'

/**
 * Lets go of what a House has promised to delete.
 *
 * The notice says to everybody who applies: the House keeps an application until three months after
 * its answer, counted from the promised day at the latest. The notes, the decision and the notice
 * itself may stay for five years, in case of a dispute. Nobody at a House should have to remember
 * that, so it happens by itself whenever the desks are opened or changed.
 *
 * Somebody who played and never sent anything is forgotten as soon as nobody can apply any more.
 *
 * Whoever still waits for an answer, or for another look, stays until they have it: without a name
 * and a contact nobody could give them one.
 */
export function letGo(household: Household, now: string): Household {
  const today = now.slice(0, 10)
  const desks = household.desks.map((desk) => tidied(desk, today))
  return desks.every((desk, i) => desk === household.desks[i]) ? household : { ...household, desks }
}

const KEPT_MONTHS = 3
const ARCHIVED_MONTHS = 60

function tidied(before: Desk, today: string): Desk {
  const over = before.job.closedOn !== null || today > before.job.pledge.closesOn
  const desk = over && before.playing.length > 0 ? { ...before, playing: [] } : before
  const settledOn = new Map<string, string>()
  for (const { application, what, on } of desk.log) if (application && (what === 'answered' || what === 'withdrawn')) settledOn.set(application, on.slice(0, 10))
  const { answersBy } = desk.job.pledge
  const emptied = new Set<string>()
  const removed = new Set<string>()

  const applications = desk.applications.flatMap((application) => {
    const { step, review, dossier } = application
    const id = dossier.application
    if ((step !== 'answered' && step !== 'withdrawn') || (review && !review.outcome)) return [application]
    const on = settledOn.get(id) ?? answersBy
    const from = on < answersBy ? on : answersBy
    if (today > monthsAfter(from, ARCHIVED_MONTHS)) {
      removed.add(id)
      return []
    }
    if (today <= monthsAfter(from, KEPT_MONTHS) || dossier.person.contact === id) return [application]
    emptied.add(id)
    return [withoutPerson(application)]
  })
  if (emptied.size === 0 && removed.size === 0) return desk

  const log = desk.log.flatMap((entry) => {
    if (entry.application && removed.has(entry.application)) return []
    // The one line of the record in which the person speaks.
    return [entry.what === 'review-asked' && entry.application && emptied.has(entry.application) ? { ...entry, words: '' } : entry]
  })
  return { ...desk, applications, log }
}

/**
 * What the person wrote, and what was written down about it, goes. The numbers of the ratings stay:
 * people were chosen on them, and a dispute would be about that.
 */
function withoutPerson(application: Application): Application {
  const { dossier, answerRatings, interviewRatings, review } = application
  const id = dossier.application
  return {
    ...application,
    dossier: { ...dossier, person: { name: id, contact: id }, why: '', answers: [], dayOne: [], moments: [], proof: [], replyKey: null },
    answerRatings: answerRatings.map((r) => ({ ...r, note: '' })),
    interviewRatings: interviewRatings.map((r) => ({ ...r, note: '' })),
    review: review && { ...review, words: '' },
  }
}

/** The same day some months later, or the last day of a month that is shorter. */
function monthsAfter(day: string, months: number): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + months, Math.min(date, last))).toISOString().slice(0, 10)
}
