import { bothWays, number } from '@/i18n/format'
import { plural, trBoth, type Text } from '@/i18n/text'
import { dated, theirs } from '@/journey/words'
import { thisDevice, type Device } from './device'

/**
 * Deleting everything: the journey, the House with its desks and keys, the jobs that came by link
 * and the settings, in every open window. What has already left this device cannot be called back
 * from here, so that is said first, one line for each place where something stays.
 */

const T = {
  sent: {
    en: '{house} has your application for “{job}”, sent on {day}. If you want it deleted there too, write to {contact}.',
    fr: '{house} a votre candidature pour « {job} », envoyée le {day}. Si vous voulez qu’elle soit effacée là-bas aussi, écrivez à {contact}.',
  },
  waiting: {
    en: '“{job}”: {people} still waiting for your answer. Their names and contacts will be gone.',
    fr: '« {job} » : {people} encore votre réponse. Leurs noms et leurs contacts auront disparu.',
  },
  open: {
    en: '“{job}” is still open. Whoever has its link can still apply, and nobody will be able to open what arrives. Close the job first.',
    fr: '« {job} » est encore ouvert. Les personnes qui ont le lien peuvent toujours postuler, et plus personne ne pourra ouvrir ce qui arrive. Commencez par clore le poste.',
  },
}

/** What stays elsewhere, or comes to nothing, once everything here is deleted. Shown before the last question; empty when nothing does. */
export function beyondReach({ journeys, houses }: Pick<Device, 'journeys' | 'houses'> = thisDevice): Text[] {
  const { desks } = houses.getState()
  // An application to the House in this browser goes together with it, and an example never received one.
  const stays = (application: string): boolean => !desks.some((d) => d.applications.some((a) => a.dossier.application === application))
  const sent = (journeys.getState().journey?.candidacies ?? []).flatMap(({ id, house, job, sentOn }): Text[] =>
    sentOn && !house.example && stays(id) ? [trBoth(T.sent, { house: house.name, job: theirs(job.title), day: dated(sentOn), contact: house.contact.email })] : [],
  )
  const left = desks.flatMap(({ job, applications }): Text[] => {
    const title = theirs(job.title)
    const waiting = applications.filter((a) => a.step !== 'answered' && a.step !== 'withdrawn').length
    return [
      ...(waiting > 0 ? [trBoth(T.waiting, { job: title, people: bothWays((l) => `${number(waiting, 0, l)} ${l === 'fr' ? plural(waiting, 'personne attend', 'personnes attendent', l) : plural(waiting, 'person is', 'people are')}`) })] : []),
      ...(job.closedOn === null ? [trBoth(T.open, { job: title })] : []),
    ]
  })
  return [...sent, ...left]
}

/** Deletes everything in this browser, in every window. Throws a Refusal that says where to do it by hand if the browser does not allow it. */
export async function forgetEverything({ journeys, houses, keys, board }: Pick<Device, 'journeys' | 'houses' | 'keys' | 'board'> = thisDevice): Promise<void> {
  await Promise.all([journeys.forget(), houses.forget(), board.forget(), keys.forget()])
  forgetSettings()
}

/** Language, loudness and the like, which other parts of the page keep by themselves under names that begin with ours. */
function forgetSettings(): void {
  try {
    for (const kept of [globalThis.localStorage, globalThis.sessionStorage]) for (const key of Object.keys(kept ?? {})) if (key.startsWith('workhub.')) kept.removeItem(key)
  } catch {
    // Where the browser refuses to open them, nothing was ever kept in them.
  }
}
