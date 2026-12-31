import { z } from 'zod'
import { EXAMPLE_HOUSES } from '@/data/examples'
import { follow, unfollow } from '@/hiring/desk'
import { composeDossier, composeProgress, recount } from '@/hiring/dossier'
import type { Dossier, Reply } from '@/hiring/model'
import { trBoth, type Text } from '@/i18n/text'
import { addCandidacy, beginCandidacy, keepKeys, markSent, withdraw, write } from '@/journey/candidacy'
import { newJourney } from '@/journey/journey'
import { candidacyOf } from '@/journey/ledger'
import type { Candidacy, Journey } from '@/journey/model'
import { Refusal } from '@/journey/refusal'
import { dated, together } from '@/journey/words'
import { jobLink, SAFE_LINK } from '@/net/links'
import { jobFile, openDossier, sealDossier, sealedFile, sealReply, type TakeAway } from '@/net/parcels'
import { makeKeys } from '@/net/seal'
import { awaited, deskFor, fetchFor, lands, leaves, onDesk, ownKey, returns } from './arrivals'
import { thisDevice, type Device } from './device'
import type { Offer } from './examples'
import type { SavedFile } from './file'

/**
 * How things travel between a person and a House.
 *
 * When both live in this browser, an application lands on the desk at once, and an answer in the
 * journey. Otherwise the mailbox takes it. Where there is none, it becomes a sealed file that
 * somebody sends themselves. Whatever the way, it is sealed first and opened with the other half
 * of the key, so what works on one device works between two.
 */
export interface Delivery {
  /** 'file' and 'words' have to be carried by the person who sends. 'nobody': the other side is an example. */
  way: 'here' | 'mailbox' | 'file' | 'words' | 'nobody'
  /** Where it is now, or what to do so that it gets there. */
  say: Text
  /** To be saved and sent to `to`. */
  file: SavedFile | null
  /** Where the person has to send it: an email address, or whatever somebody left as their contact. */
  to: string | null
}

const T = {
  here: { en: 'Your application is on the desk of {house} now. This House lives in the same browser as you.', fr: 'Votre candidature est maintenant sur le bureau de {house}. Cette Maison vit dans le même navigateur que vous.' },
  mailbox: { en: 'Your application is in the mailbox, sealed for {house}. You have an answer by {day}. It will be here, on this device.', fr: 'Votre candidature est dans la boîte aux lettres, scellée pour {house}. Vous avez une réponse au plus tard le {day}. Elle sera ici, sur cet appareil.' },
  file: { en: 'Your application is in this file, sealed for {house}. Save the file and send it to {contact} by {day}.', fr: 'Votre candidature est dans ce fichier, scellée pour {house}. Enregistrez le fichier et envoyez-le à {contact}, au plus tard le {day}.' },
  nobody: { en: 'You have sent it, and nobody has received it: {house} is an example. What you did in the places stays yours.', fr: 'Vous l’avez envoyée, et personne ne l’a reçue : {house} est un exemple. Ce que vous avez fait dans les lieux reste à vous.' },

  back: { en: 'You have taken this application back. {house} has nothing of it.', fr: 'Vous avez retiré cette candidature. {house} n’en a rien.' },
  backMailbox: { en: 'You have taken this application back. The mailbox has deleted it. {house} deletes its copy the next time it looks.', fr: 'Vous avez retiré cette candidature. La boîte aux lettres l’a effacée. {house} effacera sa copie en relevant son courrier.' },
  backFile: { en: 'You have taken this application back. If you have sent the file already, write to {contact}, so that {house} deletes it too.', fr: 'Vous avez retiré cette candidature. Si vous avez déjà envoyé le fichier, écrivez à {contact} pour que {house} l’efface aussi.' },

  answerHere: { en: 'Your answer has arrived. {person} applied from this same browser.', fr: 'Votre réponse est arrivée. {person} a postulé depuis ce même navigateur.' },
  answerMailbox: { en: 'Your answer is in the mailbox, sealed for {person}. They read it the next time they open WorkHub.', fr: 'Votre réponse est dans la boîte aux lettres, scellée pour {person}, qui la lira en ouvrant WorkHub la prochaine fois.' },
  answerFile: { en: 'Your answer is in this file, sealed for {person}. Save the file and send it to {contact}.', fr: 'Votre réponse est dans ce fichier, scellée pour {person}. Enregistrez le fichier et envoyez-le à {contact}.' },
  answerWords: { en: 'Nothing here can carry your answer. {person} left this contact: {contact}. Give them there what you have written.', fr: 'Rien ici ne peut porter votre réponse. {person} a laissé ce contact : {contact}. Transmettez-y ce que vous avez écrit.' },
  answerNobody: { en: 'Nobody receives this answer: {person} is invented.', fr: 'Personne ne reçoit cette réponse : {person} est un personnage inventé.' },

  gone: { en: 'This job is not on this device any more.', fr: 'Ce poste n’est plus sur cet appareil.' },
  online: { en: 'Everybody who opens the desert finds this job now. You can also send its link.', fr: 'Toutes les personnes qui ouvrent le désert trouvent maintenant ce poste. Vous pouvez aussi envoyer son lien.' },
  linked: { en: 'This job travels in its link. Put the link where people look for work. Their applications reach {contact} as files, and you open them on your desk.', fr: 'Ce poste voyage dans son lien. Mettez le lien là où les gens cherchent du travail. Leurs candidatures arrivent à {contact} sous forme de fichiers, que vous ouvrez sur votre bureau.' },
  long: { en: 'The link is long, and some mail programs cut long links. For those, send the file of the job.', fr: 'Le lien est long, et certaines messageries coupent les longs liens. Pour elles, envoyez le fichier du poste.' },
} satisfies Record<string, Text>

/* ───────── from the person to the House ───────── */

/**
 * Begins an application and gives back its id: fresh numbers, a road dealt from them, and a pair
 * of keys to which the answers will be sealed. Only the mailbox can say later that a record was
 * made after it gave these numbers out. Without one the device draws them itself. `name` is how the
 * House will know the person while they play; it can still be changed before sending.
 */
export async function startApplication({ house, job }: Offer, notice: Candidacy['notice'], name: string, device: Device = thisDevice): Promise<string> {
  const { journeys, box } = device
  const journey = await journeyIn(device)
  const given = house.example || deskFor(job.id, device) ? null : await box.entropy().catch(unanswered)
  const { candidacy } = await beginCandidacy(journey, house, job, notice, given?.bytes ?? crypto.getRandomValues(new Uint8Array(32)), new Date().toISOString())
  const { publicKey, privateKey } = await makeKeys()
  const keys = { publicKey, privateKey: { ...privateKey } }
  await journeys.change((j) => keepKeys(write(addCandidacy(j, candidacy), candidacy.id, { person: { name } }), candidacy.id, keys))
  if (given) await box.begin({ ...candidacy, keys }, given.bytes).catch(unanswered)
  return candidacy.id
}

/**
 * Lets the House see how far somebody has come: their name, the places behind them, and what was
 * counted there. Call it when something has changed and now and then while they play. It says
 * nothing when it does not work, because a lost connection must not disturb whoever plays. Without
 * a mailbox, a House in another browser hears nothing before the application itself.
 */
export async function shareProgress(application: string, device: Device = thisDevice): Promise<void> {
  const journey = await journeyIn(device)
  const candidacy = journey.candidacies.find((c) => c.id === application)
  if (!candidacy || candidacy.sentOn || candidacy.state === 'withdrawn' || candidacy.house.example) return
  const progress = composeProgress(candidacy, journey.visits)
  if (!progress) return
  if (deskFor(progress.job, device)) await device.houses.step(progress.job, (desk) => follow(desk, progress, new Date().toISOString()))
  else await device.box.share(progress, candidacy).catch(unanswered)
}

/** Sends an application on the best way there is. Doing it again for one that is on its way sends the same once more, in case it was lost. */
export function sendApplication(application: string, device: Device = thisDevice): Promise<Delivery> {
  return handOver(application, device, async (dossier, candidacy) => {
    const { house, job } = candidacy
    if (house.example) {
      // As far as the hands of a House, and no further: what does not work there has to show here.
      const { publicKey, privateKey } = await makeKeys()
      await recount(await openDossier(await sealDossier(dossier, { ...house, key: publicKey }), job, privateKey))
      return done('nobody', trBoth(T.nobody, { house: house.name }))
    }
    const desk = deskFor(job.id, device)
    if (desk) {
      if (awaited(desk, dossier)) await lands(await sealDossier(dossier, house), job.id, device)
      return done('here', trBoth(T.here, { house: house.name }))
    }
    if (await device.box.send(dossier, candidacy)) return done('mailbox', trBoth(T.mailbox, { house: house.name, day: dated(job.pledge.answersBy) }))
    return inFile(dossier, candidacy)
  })
}

/** The application as a sealed file, for when the mailbox could not take it. */
export function applicationFile(application: string, device: Device = thisDevice): Promise<Delivery> {
  return handOver(application, device, inFile)
}

/** Takes an application back, wherever it is by now, and says what became of it. */
export async function takeBack(application: string, device: Device = thisDevice): Promise<Text> {
  const candidacy = candidacyOf(await journeyIn(device), application)
  const { house, sentOn } = candidacy
  const here = onDesk(candidacy, device)
  const away = sentOn !== null && !here && !house.example
  // An answer that lies in the mailbox already cannot be undone by taking the application back.
  if (away) await fetchFor(candidacy, device)
  // Says why when it is too late, before anything is deleted anywhere.
  withdraw(await journeyIn(device), application)
  let say = T.back
  if (here) await leaves(candidacy, device)
  else if (away) say = (await device.box.withdraw(candidacy)) ? T.backMailbox : T.backFile
  // One that was never sent has still told the House how far it had come.
  else if (deskFor(candidacy.job.id, device)) await device.houses.step(candidacy.job.id, (desk) => ({ ok: true, value: unfollow(desk, application) }))
  else if (!house.example) await device.box.withdraw(candidacy).catch(unanswered)
  await device.journeys.change((j) => withdraw(j, application))
  return trBoth(say, { house: house.name, contact: house.contact.email })
}

async function inFile(dossier: Dossier, { id, house, job }: Candidacy): Promise<Delivery> {
  const { email } = house.contact
  const file = sealedFile('dossier', { application: id, job: job.id }, await sealDossier(dossier, house))
  return { way: 'file', say: trBoth(T.file, { house: house.name, contact: email, day: dated(job.pledge.closesOn) }), file: saved(file), to: email }
}

/** Composes the dossier, has it carried, and only then remembers that it was sent. If anything goes wrong on the way, the application is as it was. */
async function handOver(application: string, device: Device, carry: (dossier: Dossier, candidacy: Candidacy) => Promise<Delivery>): Promise<Delivery> {
  const journey = await journeyIn(device)
  const candidacy = candidacyOf(journey, application)
  const again = candidacy.sentOn !== null && candidacy.state !== 'withdrawn'
  const now = candidacy.sentOn ?? new Date().toISOString()
  // Says what is missing before anything leaves the device.
  if (!again) markSent(journey, application, now)
  const delivery = await carry(composeDossier(candidacy, journey.visits, now), candidacy)
  if (!again) await device.journeys.change((j) => markSent(j, application, now))
  return delivery
}

async function journeyIn({ journeys, houses }: Device): Promise<Journey> {
  await Promise.all([journeys.load(), houses.load()])
  return journeys.getState().journey ?? newJourney(new Date().toISOString())
}

/* ───────── from the House to the person ───────── */

/** Sends an answer to somebody who applied, on the best way there is. */
export async function sendAnswer(reply: Reply, dossier: Pick<Dossier, 'replyKey' | 'person'>, device: Device = thisDevice): Promise<Delivery> {
  const { replyKey, person } = dossier
  if (EXAMPLE_HOUSES.some((h) => h.id === reply.house)) return done('nobody', trBoth(T.answerNobody, { person: person.name }))
  const { candidacies } = await journeyIn(device)
  if (replyKey && candidacies.some((c) => c.id === reply.application)) {
    await returns(await sealReply(reply, replyKey), reply.application, device)
    return done('here', trBoth(T.answerHere, { person: person.name }))
  }
  if (device.box.here && (await device.box.answer(reply, replyKey, await ownKey(device)))) return done('mailbox', trBoth(T.answerMailbox, { person: person.name }))
  return answerFile(reply, dossier)
}

/** An answer as a sealed file, for when the mailbox could not take it. Where no file can go, the words have to do. */
export async function answerFile(reply: Reply, { replyKey, person }: Pick<Dossier, 'replyKey' | 'person'>): Promise<Delivery> {
  const { name, contact } = person
  const file = replyKey && z.email().safeParse(contact).success ? saved(sealedFile('reply', reply, await sealReply(reply, replyKey))) : null
  return { way: file ? 'file' : 'words', say: trBoth(file ? T.answerFile : T.answerWords, { person: name, contact }), file, to: contact }
}

/** What a House has in hand once its job is out. */
export interface Online {
  link: string
  /** What happens now, or what to do so that people find it. */
  say: Text
  /** The job as a file, where its link is too long for some mail programs. */
  file: SavedFile | null
}

/** Puts a job that has its desk in this browser online, or its new edition. `base` is the address of this page. */
export async function putOnline(id: string, base: string, device: Device = thisDevice): Promise<Online> {
  await device.houses.load()
  const { house } = device.houses.getState()
  const job = deskFor(id, device)?.job
  if (!house || !job) throw new Refusal(T.gone)
  // Also where no mailbox asks for it: nobody shall apply where nothing can be opened.
  const key = await ownKey(device)
  const link = jobLink(house, job, base)
  const posted = await device.box.publish(house, job, key)
  const long = link.length > SAFE_LINK
  const says = [posted ? T.online : trBoth(T.linked, { contact: house.contact.email }), ...(long ? [T.long] : [])]
  return { link, say: together(says), file: long ? saved(jobFile(house, job)) : null }
}

/** Takes a job off the mailbox, so that nobody plays for it any more. A link that somebody has cannot be called back; the last day stands in it. */
export async function takeOffline(job: string, device: Device = thisDevice): Promise<void> {
  await device.houses.load()
  if (device.box.here) await device.box.close({ id: job }, await ownKey(device))
}

function done(way: Delivery['way'], say: Text): Delivery {
  return { way, say, file: null, to: null }
}

function saved({ name, text }: TakeAway): SavedFile {
  return { name, type: 'application/json', content: text }
}

/** A mailbox that does not answer must not keep anybody from beginning. */
function unanswered(error: unknown): null {
  if (error instanceof Refusal) return null
  throw error
}
