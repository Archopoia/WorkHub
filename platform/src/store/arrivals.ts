import { follow, receive, unfollow, withdraw } from '@/hiring/desk'
import { awaitsRetake, type Result } from '@/hiring/desk-state'
import { recount } from '@/hiring/dossier'
import type { Desk, Dossier, Player } from '@/hiring/model'
import { trBoth, type Text } from '@/i18n/text'
import { takeReply } from '@/journey/candidacy'
import { candidacyOf, closed } from '@/journey/ledger'
import type { Candidacy } from '@/journey/model'
import { Refusal } from '@/journey/refusal'
import { theirs } from '@/journey/words'
import { openDossier, openReply, readFile } from '@/net/parcels'
import { readBackup, type Backup } from './backup'
import { thisDevice, type Device } from './device'

/**
 * What happens to everything that comes in, whichever way it came: from the other side of this
 * browser, from the mailbox, or as a file that somebody was sent.
 */

const T = {
  noDesk: { en: 'This application is for a job that is not on this device. Open the file where the job was published.', fr: 'Cette candidature concerne un poste qui n’est pas sur cet appareil. Ouvrez le fichier là où le poste a été publié.' },
  noKey: { en: 'The key of your House is not on this device, and nothing opens without it. Open the file in which you saved your House.', fr: 'La clé de votre Maison n’est pas sur cet appareil, et rien ne s’ouvre sans elle. Ouvrez le fichier dans lequel vous avez enregistré votre Maison.' },
  locked: { en: 'One application for “{job}” cannot be opened. If somebody asks you about theirs, have them send it as a file.', fr: 'Une candidature pour « {job} » ne s’ouvre pas. Si quelqu’un vous demande des nouvelles de la sienne, faites-la envoyer sous forme de fichier.' },
  lockedMany: { en: '{n} applications for “{job}” cannot be opened. If somebody asks you about theirs, have them send it as a file.', fr: '{n} candidatures pour « {job} » ne s’ouvrent pas. Si quelqu’un vous demande des nouvelles de la sienne, faites-la envoyer sous forme de fichier.' },
  more: { en: 'Not everything has come out of the mailbox yet. The rest comes the next time you look.', fr: 'Tout n’est pas encore sorti de la boîte aux lettres. Le reste viendra la prochaine fois.' },
  lockedAnswer: { en: '{house} has answered, but the answer cannot be opened here. Write to {contact}.', fr: '{house} a répondu, mais la réponse ne s’ouvre pas ici. Écrivez à {contact}.' },
  job: { en: 'The job “{job}” of {house} is in the desert now.', fr: 'Le poste « {job} » de {house} est maintenant dans le désert.' },
  application: { en: 'The application is on the desk for “{job}” now.', fr: 'La candidature est maintenant sur le bureau du poste « {job} ».' },
  answer: { en: '{house} has answered your application for “{job}”.', fr: '{house} a répondu à votre candidature pour « {job} ».' },
} satisfies Record<string, Text>

/* ───────── one at a time ───────── */

/** The desk in this browser for a job, or undefined when its House lives elsewhere. */
export function deskFor(job: string, { houses }: Pick<Device, 'houses'>): Desk | undefined {
  return houses.getState().desks.find((d) => d.job.id === job)
}

/** Whether an application lies on a desk in this browser. */
export function onDesk({ id, job }: Pick<Candidacy, 'id' | 'job'>, device: Pick<Device, 'houses'>): boolean {
  return deskFor(job.id, device)?.applications.some((a) => a.dossier.application === id) ?? false
}

/** Whether a desk waits for this edition of an application: it has none yet, or it has offered the person a second visit and this one was sent after the one it has. */
export function awaited(desk: Desk, { application, sentOn }: Pick<Dossier, 'application' | 'sentOn'>): boolean {
  const known = desk.applications.find((a) => a.dossier.application === application)
  return !known || (awaitsRetake(desk, known) !== null && Date.parse(sentOn) > Date.parse(known.dossier.sentOn))
}

/** The half of the key of this House that nobody else has. */
export async function ownKey({ houses, keys }: Pick<Device, 'houses' | 'keys'>): Promise<JsonWebKey> {
  const publicKey = houses.getState().house?.key
  const own = publicKey ? await keys.get(publicKey) : null
  if (!own) throw new Refusal(T.noKey)
  return own
}

/** Opens a sealed application and puts it on its desk. Throws a Refusal when it does not belong there. */
export async function lands(sealed: Uint8Array, job: string, device: Device): Promise<void> {
  const desk = deskFor(job, device)
  if (!desk) throw new Refusal(T.noDesk)
  await takeIn(await openDossier(sealed, desk.job, await ownKey(device)), device)
}

/** Takes an application off its desk again, for the person who sent it. */
export async function leaves({ id, job }: Pick<Candidacy, 'id'> & { job: { id: string } }, { houses }: Pick<Device, 'houses'>): Promise<void> {
  // The window may have been closed after the desk had let go of it and before the journey knew.
  if (deskFor(job.id, { houses })?.applications.some((a) => a.dossier.application === id && a.step === 'withdrawn')) return
  done(await houses.step(job.id, (desk) => withdraw(desk, id, new Date().toISOString())))
}

/** Opens a sealed answer and puts it into the journey it belongs to. */
export async function returns(sealed: Uint8Array, application: string, { journeys }: Pick<Device, 'journeys'>): Promise<void> {
  const reply = await openReply(sealed, candidacyOf({ candidacies: [], ...journeys.getState().journey }, application))
  await journeys.change((journey) => takeReply(journey, reply))
}

/** What was done in the places is counted again before anything of it lies on a desk, and what it was counted from is not kept. */
async function takeIn(dossier: Dossier, { houses }: Pick<Device, 'houses'>): Promise<void> {
  const counted = await recount(dossier)
  done(await houses.step(dossier.job, (desk) => receive(desk, dossier, counted, new Date().toISOString())))
}

function done(result: Result<unknown>): void {
  if (!result.ok) throw new Refusal(result.why)
}

/* ───────── everything in the mailbox ───────── */

/** What came out of the mailbox. */
export interface News {
  /** The ids of applications that are new on a desk, or that have a new answer. */
  applications: string[]
  /** What could not be fetched or opened, each thing said once. */
  troubles: Text[]
}

/**
 * Looks into the mailbox for every job of the House in this browser. New applications go to their
 * desks, those that people have taken back leave them, and whoever is still playing is where they
 * are now. Trouble with one never keeps the others
 * waiting. Without a mailbox nothing happens.
 */
export async function collectApplications(device: Device = thisDevice): Promise<News> {
  const { journeys, houses, box } = device
  await Promise.all([journeys.load(), houses.load()])
  const { desks } = houses.getState()
  const news: News = { applications: [], troubles: [] }
  if (!box.here || desks.length === 0) return news
  await tellingOf(news, async () => {
    const key = await ownKey(device)
    for (const desk of desks) await tellingOf(news, () => collectFor(desk, key, news, device))
  })
  return news
}

async function collectFor(desk: Desk, key: JsonWebKey, news: News, device: Device): Promise<void> {
  const { job, applications } = desk
  // A second visit comes under the name of the first, so whoever was offered one is looked for again.
  const known = new Set(applications.filter((a) => awaitsRetake(desk, a) === null).map((a) => a.dossier.application))
  const { arrived, withdrawn, unreadable, more } = await device.box.collect(job, key, known)
  for (const dossier of arrived.filter((d) => awaited(desk, d))) {
    await tellingOf(news, async () => {
      await takeIn(dossier, device)
      news.applications.push(dossier.application)
    })
  }
  // Whoever has an answer already cannot take the application back any more, even if both crossed on the way.
  const open = applications.filter((a) => withdrawn.includes(a.dossier.application) && a.step !== 'withdrawn' && a.step !== 'answered')
  for (const { dossier } of open) await tellingOf(news, () => leaves({ id: dossier.application, job }, device))
  if (unreadable.length > 0) tell(news, trBoth(unreadable.length === 1 ? T.locked : T.lockedMany, { n: unreadable.length, job: theirs(job.title) }))
  if (more) tell(news, T.more)
  const players = job.closedOn ? null : await device.box.players(job, key)
  if (players) done(await device.houses.step(job.id, (now) => ({ ok: true, value: following(now, players, device) })))
}

/** A desk on which exactly these people are still playing, and those who play in this very browser, of whom the mailbox knows nothing. */
function following(desk: Desk, players: readonly Player[], { journeys }: Pick<Device, 'journeys'>): Desk {
  const here = journeys.getState().journey?.candidacies ?? []
  const gone = desk.playing.filter(({ application: id }) => !players.some((p) => p.application === id) && !here.some((c) => c.id === id))
  return players.reduce(
    (d, { seenOn, ...progress }) => {
      const followed = follow(d, progress, seenOn)
      return followed.ok ? followed.value : d
    },
    gone.reduce((d, p) => unfollow(d, p.application), desk),
  )
}

/** Looks into the mailbox for answers to everything the person in this browser has sent. Without a mailbox nothing happens. */
export async function fetchAnswers(device: Device = thisDevice): Promise<News> {
  const { journeys, houses, box } = device
  await Promise.all([journeys.load(), houses.load()])
  const news: News = { applications: [], troubles: [] }
  if (!box.here) return news
  const sent = (journeys.getState().journey?.candidacies ?? []).filter((c) => c.sentOn && c.state !== 'withdrawn' && !c.house.example && !onDesk(c, device))
  await Promise.all(
    sent.map((candidacy) =>
      tellingOf(news, async () => {
        const { id, house } = candidacy
        const { fresh, unreadable } = await fetchFor(candidacy, device)
        if (fresh > 0) news.applications.push(id)
        if (unreadable > 0) tell(news, trBoth(T.lockedAnswer, { house: house.name, contact: house.contact.email }))
      }),
    ),
  )
  return news
}

/** Fetches the answers to one application, puts them into the journey, and says how many were new and how many could not be opened. */
export async function fetchFor(candidacy: Candidacy, { journeys, box }: Pick<Device, 'journeys' | 'box'>): Promise<{ fresh: number; unreadable: number }> {
  const { arrived, unreadable } = await box.replies(candidacy)
  let fresh = 0
  if (arrived.length > 0) {
    await journeys.change((journey) => {
      const after = arrived.reduce(takeReply, journey)
      fresh = candidacyOf(after, candidacy.id).replies.length - candidacyOf(journey, candidacy.id).replies.length
      return after
    })
  }
  return { fresh, unreadable }
}

/** Does something, and if it is refused puts the reason among the news. */
async function tellingOf(news: News, act: () => Promise<void>): Promise<void> {
  try {
    await act()
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    tell(news, error.text)
  }
}

/** A mailbox that is away is away for every desk alike, and one sentence is enough. */
function tell({ troubles }: News, text: Text): void {
  if (!troubles.some((t) => t.en === text.en)) troubles.push(text)
}

/* ───────── a file ───────── */

/**
 * What a file turned out to be. A job, an application or an answer is where it belongs now, and
 * `say` tells where that is. A backup has changed nothing yet: show what it says, then call `restore`.
 */
export type Opened = { kind: 'backup'; backup: Backup } | { kind: 'job' | 'application' | 'answer'; job: string; application: string | null; say: Text }

/** Opens any file from WorkHub that somebody chose or dropped on the page. Throws a Refusal with a sentence when it can do nothing here. */
export async function openFile(bytes: Uint8Array, device: Device = thisDevice): Promise<Opened> {
  const { journeys, houses, board } = device
  // Every zip begins with these two letters, and our other files begin with a bracket.
  if (new TextDecoder().decode(bytes.subarray(0, 2)) === 'PK') return { kind: 'backup', backup: await readBackup(bytes, device) }
  const parcel = readFile(new TextDecoder().decode(bytes))
  await Promise.all([journeys.load(), houses.load()])
  if (parcel.kind === 'job') {
    const { house, job } = parcel
    const late = closed(job, new Date().toISOString())
    if (late) throw new Refusal(late)
    await board.add({ house, job })
    return { kind: 'job', job: job.id, application: null, say: trBoth(T.job, { job: theirs(job.title), house: house.name }) }
  }
  const { application, sealed } = parcel
  if (parcel.kind === 'dossier') {
    await lands(sealed, parcel.job, device)
    const title = deskFor(parcel.job, device)?.job.title ?? ''
    return { kind: 'application', job: parcel.job, application, say: trBoth(T.application, { job: theirs(title) }) }
  }
  await returns(sealed, application, device)
  const { house, job } = candidacyOf({ candidacies: [], ...journeys.getState().journey }, application)
  return { kind: 'answer', job: job.id, application, say: trBoth(T.answer, { house: house.name, job: theirs(job.title) }) }
}
