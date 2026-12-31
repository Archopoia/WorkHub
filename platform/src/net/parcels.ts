import { z } from 'zod'
import { Both, idOf } from '@/core/schema'
import { Dossier, Progress, Reply, type House, type Job } from '@/hiring/model'
import type { Candidacy } from '@/journey/model'
import { Refusal } from '@/journey/refusal'
import { fromBase64, toBase64 } from './base64'
import { jobCode, readJobCode } from './links'
import { seal, unseal } from './seal'
import { squeeze, unsqueeze } from './squeeze'

/**
 * What goes into an envelope, and envelopes as files.
 *
 * Where there is no mailbox, applications, answers and long jobs travel as small files that people
 * send each other. Whoever opens one in a text editor reads what it is and what to do with it.
 */

const T = {
  noFile: { en: 'This is not a file from WorkHub, or a part of it is missing. Ask for it to be sent again.', fr: 'Ce n’est pas un fichier WorkHub, ou il en manque une partie. Demandez un nouvel envoi.' },
  noKey: { en: 'This House cannot receive applications yet, because it has no key. Ask it for a new link.', fr: 'Cette Maison ne peut pas encore recevoir de candidatures, car elle n’a pas de clé. Demandez-lui un nouveau lien.' },
  unknown: { en: 'This was opened, but its content cannot be read. It may come from an older or a newer page.', fr: 'L’envoi s’ouvre, mais son contenu est illisible. Il vient peut-être d’une page plus ancienne ou plus récente.' },
  otherJob: { en: 'This application is for another job.', fr: 'Cette candidature concerne une autre offre.' },
  otherReply: { en: 'This answer belongs to another application.', fr: 'Cette réponse concerne une autre candidature.' },
}

const NOTES = {
  job: { en: 'An open job. Open this file on the jobs page of WorkHub.', fr: 'Une offre d’emploi. Ouvrez ce fichier sur la page des offres de WorkHub.' },
  dossier: { en: 'A sealed application. Only the House it is for can open it, on its own page of WorkHub.', fr: 'Une candidature scellée. Seule la Maison à qui elle s’adresse peut l’ouvrir, sur sa page WorkHub.' },
  reply: { en: 'A sealed answer to an application. Only the person who applied can open it, on the device they applied from.', fr: 'Une réponse scellée à une candidature. Seule la personne qui a postulé peut l’ouvrir, sur l’appareil utilisé pour postuler.' },
}

/** More than any application needs, unfolded; a stranger's file stops here. */
const LARGEST = 8_000_000

/** A file of ours. What is sealed stays closed until the right person opens it. */
const Parcel = z.discriminatedUnion('workhub', [
  z.object({ workhub: z.literal('job'), note: Both, job: idOf('job'), content: z.string() }),
  z.object({ workhub: z.enum(['dossier', 'reply']), note: Both, job: idOf('job'), application: idOf('application'), content: z.string() }),
])

/** The private half of an applicant's keys, as their device keeps it. */
export const OwnKey = z.object({ kty: z.literal('EC'), crv: z.literal('P-256'), x: z.string(), y: z.string(), d: z.string() })

/** What a file turned out to hold. The sealed bytes go to openDossier or openReply. */
export type Unpacked = { kind: 'job'; house: House; job: Job } | { kind: 'dossier' | 'reply'; job: string; application: string; sealed: Uint8Array }

export interface TakeAway {
  name: string
  text: string
}

/** An application, closed for the House it goes to. */
export async function sealDossier(dossier: Dossier, house: House): Promise<Uint8Array> {
  if (!house.key) throw new Refusal(T.noKey)
  return seal(squeeze(dossier), house.key)
}

/** Opens an application on the House's side. One that was written for another job is refused with a sentence. */
export async function openDossier(sealed: Uint8Array, job: Job, privateKey: JsonWebKey): Promise<Dossier> {
  const dossier = await opened(sealed, privateKey, Dossier)
  if (dossier.job !== job.id || dossier.house !== job.house) throw new Refusal(T.otherJob)
  return dossier
}

/** How far somebody has come, closed for the House that follows them. */
export async function sealProgress(progress: Progress, house: House): Promise<Uint8Array> {
  if (!house.key) throw new Refusal(T.noKey)
  return seal(squeeze(progress), house.key)
}

/** Opens what somebody who is still playing has sent. What was meant for another job is refused with a sentence. */
export async function openProgress(sealed: Uint8Array, job: Job, privateKey: JsonWebKey): Promise<Progress> {
  const progress = await opened(sealed, privateKey, Progress)
  if (progress.job !== job.id || progress.house !== job.house) throw new Refusal(T.otherJob)
  return progress
}

/** An answer, closed for the person who applied. `replyKey` came with their application. */
export function sealReply(reply: Reply, replyKey: string): Promise<Uint8Array> {
  return seal(squeeze(reply), replyKey)
}

/** Opens an answer on the applicant's side, with the key that belongs to this one application. */
export async function openReply(sealed: Uint8Array, { id, keys }: Pick<Candidacy, 'id' | 'keys'>): Promise<Reply> {
  const own = OwnKey.safeParse(keys?.privateKey)
  if (!own.success) throw new Refusal(T.otherReply)
  const reply = await opened(sealed, own.data, Reply)
  if (reply.application !== id) throw new Refusal(T.otherReply)
  return reply
}

/** A job as a file, for when its link is too long to be sent. */
export function jobFile(house: House, job: Job): TakeAway {
  return packed({ workhub: 'job', note: NOTES.job, job: job.id, content: jobCode(house, job) }, job.id)
}

/** A sealed application or answer as a file. Its name tells nobody who applied. */
export function sealedFile(kind: 'dossier' | 'reply', { application, job }: { application: string; job: string }, sealed: Uint8Array): TakeAway {
  return packed({ workhub: kind, note: NOTES[kind], job, application, content: toBase64(sealed) }, application)
}

/** Reads a file somebody was sent. Throws a Refusal with a sentence for the reader when it is something else, or not whole. */
export function readFile(text: string): Unpacked {
  const parcel = Parcel.safeParse(json(text))
  if (!parcel.success) throw new Refusal(T.noFile)
  if (parcel.data.workhub === 'job') return { kind: 'job', ...readJobCode(parcel.data.content) }
  const { workhub: kind, job, application, content } = parcel.data
  const sealed = fromBase64(content)
  if (!sealed) throw new Refusal(T.noFile)
  return { kind, job, application, sealed }
}

function packed(parcel: z.infer<typeof Parcel>, id: string): TakeAway {
  return { name: `workhub-${parcel.workhub}-${id}.json`, text: `${JSON.stringify(parcel, null, 2)}\n` }
}

async function opened<T>(sealed: Uint8Array, privateKey: JsonWebKey, shape: z.ZodType<T>): Promise<T> {
  const read = unsqueeze(await unseal(sealed, privateKey), LARGEST)
  const found = typeof read === 'string' ? null : shape.safeParse(read.value)
  if (!found?.success) throw new Refusal(T.unknown)
  return found.data
}

function json(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
