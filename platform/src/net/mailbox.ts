import { z } from 'zod'
import { idOf } from '@/core/schema'
import type { Dossier, House, Job, Player, Progress, Reply } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import type { Candidacy } from '@/journey/model'
import { Refusal } from '@/journey/refusal'
import { catalogue } from '@/quests/catalogue'
import type { Leg } from '@/quests/model'
import { dealRoad } from '@/quests/road'
import type { StationId } from '@/science/evidence'
import { fromBase64, toBase64 } from './base64'
import { Chain } from './chain'
import { jobCode, readJobCode } from './links'
import { openDossier, openProgress, openReply, OwnKey, sealDossier, sealProgress, sealReply } from './parcels'
import { publicHalf, sign } from './seal'

/**
 * The mailbox: an optional server that keeps jobs, sealed applications and sealed answers until
 * the other side comes by (see server/README.md). It cannot read what is sealed.
 *
 * Without a mailbox everything here quietly does nothing: lists are empty, answers are null or
 * false, and nothing is asked for. With one, a request that goes wrong throws a Refusal with a
 * sentence for the reader. Beats are the exception, they are always silent: a lost connection is
 * normal and must neither disturb nor count against whoever plays.
 */

const T = {
  away: { en: 'The mailbox does not answer. Nothing is lost. Try again in a while.', fr: 'La boîte aux lettres ne répond pas. Rien n’est perdu. Réessayez dans un moment.' },
  notYou: { en: 'The mailbox does not know this key. This was started or published from another device.', fr: 'La boîte aux lettres ne connaît pas cette clé. Ceci a été commencé ou publié depuis un autre appareil.' },
  notInvited: { en: 'This mailbox only takes jobs from Houses it knows. Ask whoever runs it to add yours.', fr: 'Cette boîte aux lettres n’accepte que les offres des Maisons qu’elle connaît. Demandez à la personne qui la gère d’ajouter la vôtre.' },
  closed: { en: 'This job is closed. It takes no more applications.', fr: 'Cette offre est close. Elle n’accepte plus de candidatures.' },
  tooLarge: { en: 'This is too large for the mailbox. Save it as a file and send the file.', fr: 'C’est trop volumineux pour la boîte aux lettres. Enregistrez un fichier et envoyez-le.' },
  busy: { en: 'The mailbox has a lot to do. Try again in a minute.', fr: 'La boîte aux lettres est très sollicitée. Réessayez dans une minute.' },
  full: { en: 'The mailbox is full. Save a file and send it, and tell whoever runs the mailbox.', fr: 'La boîte aux lettres est pleine. Enregistrez un fichier, envoyez-le, et prévenez la personne qui gère la boîte.' },
} satisfies Record<string, Text>

const SAID: Readonly<Record<number, Text>> = { 401: T.notYou, 403: T.notInvited, 409: T.closed, 413: T.tooLarge, 429: T.busy, 507: T.full }

/** While somebody plays, a beat goes out this often. */
const BEAT = 30_000
/** How long to wait for an answer. */
const PATIENCE = 20_000
/** Nobody does this much on one road. A longer record would only keep the page and the mailbox busy. */
const MOST_ACTIONS = 20_000

const PostedJob = z.object({ id: idOf('job'), code: z.string(), applications: z.int().min(0), closedOn: z.iso.datetime().nullable() })
const Board = z.object({ jobs: z.array(PostedJob) })
const Numbers = z.object({ entropy: z.string(), on: z.iso.datetime() })
const Answers = z.object({ replies: z.array(z.string()) })
const Listed = z.object({ applications: z.array(z.object({ id: idOf('application'), withdrawn: z.boolean() })) })
const Players = z.object({ players: z.array(z.object({ id: idOf('application'), sealed: z.string(), ago: z.number().min(0) })) })
const Watched = z.object({ entropy: z.string().nullable(), watched: z.array(z.boolean()) })

/** An open job with the number of people who have applied so far. Whoever thinks of playing is owed that number first. */
export interface PostedOffer {
  house: House
  job: Job
  applications: number
}

type Applicant = Pick<Candidacy, 'id' | 'keys'> & { job: Pick<Job, 'id'> }

export class Mailbox {
  /** Address of the server's own paths, or null when no mailbox stands behind this page. */
  private readonly base: string | null
  /** The mailbox's clock minus ours, in milliseconds, once we know that they differ. */
  private ahead = 0
  /** Envelopes that could not be opened. Fetched once and not again while this page is open, so that a heap of junk never keeps the others waiting. */
  private readonly unreadable = new Set<string>()

  constructor(base: string | null = announced()) {
    this.base = base
  }

  /** Whether a mailbox stands behind this page. */
  get here(): boolean {
    return this.base !== null
  }

  /** Every open job. One whose code cannot be read, or that carries another job than it says, is left out. */
  async jobs(): Promise<PostedOffer[]> {
    const answer = await this.ask('GET', 'jobs')
    return answer ? (await read(answer, Board)).jobs.flatMap(offer) : []
  }

  /** One job by its id, also after it was closed, which its `closedOn` then says. Null when this mailbox does not know it. */
  async job(id: string): Promise<PostedOffer | null> {
    const answer = await this.ask('GET', `jobs/${id}`)
    return answer ? (offer(await read(answer, PostedJob))[0] ?? null) : null
  }

  /** Puts a job up, or its new edition. The first key that publishes a job is the only one that can change it. */
  async publish(house: House, job: Job, privateKey: JsonWebKey): Promise<boolean> {
    return !!(await this.ask('PUT', `jobs/${job.id}`, { house: privateKey, body: { house: job.house, code: jobCode(house, job), answersBy: job.pledge.answersBy } }))
  }

  /** Takes a job down. Applications can still be collected and answered until the mailbox deletes them. */
  async close(job: Pick<Job, 'id'>, privateKey: JsonWebKey): Promise<boolean> {
    return !!(await this.ask('DELETE', `jobs/${job.id}`, { house: privateKey }))
  }

  /**
   * Applications that are not in `known` yet, in no meaningful order, and the ids of those that were
   * withdrawn. Anybody can put an envelope into a mailbox, so some may be unreadable.
   *
   * `more` says that the mailbox stopped answering half way. What has come so far is good, and the
   * next call goes on from there; many hundreds at once take several calls, a minute apart.
   */
  async collect(job: Job, privateKey: JsonWebKey, known: ReadonlySet<string>): Promise<{ arrived: Dossier[]; withdrawn: string[]; unreadable: string[]; more: boolean }> {
    const answer = await this.ask('GET', `jobs/${job.id}/applications`, { house: privateKey })
    const listed = answer ? (await read(answer, Listed)).applications : []
    const waiting = listed.filter((a) => !a.withdrawn && !known.has(a.id)).map((a) => a.id)
    const arrived: Dossier[] = []
    let more = false
    for (const id of waiting.filter((w) => !this.unreadable.has(w))) {
      const envelope = await this.ask('GET', `jobs/${job.id}/applications/${id}`, { house: privateKey }).catch((error: unknown) => {
        more = true
        return refused(error)
      })
      if (more) break
      // Withdrawn between the list and now.
      if (!envelope) continue
      const dossier = await openDossier(new Uint8Array(await envelope.arrayBuffer()), job, privateKey).catch(refused)
      // The content has to say who it is from, too.
      if (dossier?.application === id) arrived.push(dossier)
      else this.unreadable.add(id)
    }
    return { arrived, withdrawn: listed.filter((a) => a.withdrawn).map((a) => a.id), unreadable: waiting.filter((w) => this.unreadable.has(w)), more }
  }

  /**
   * For each place in the proof, whether the mailbox saw its record grow while it was played, on a
   * form drawn from numbers the mailbox had given out. False means that nothing can be said: that is
   * normal after a lost connection or an earlier visit. It never tells times, not even how many.
   */
  async watched(dossier: Dossier, job: Job, privateKey: JsonWebKey): Promise<Array<{ station: StationId; watched: boolean }>> {
    const { application, proof, replyKey } = dossier
    const actions = proof.reduce((sum, p) => sum + p.actions.length, 0)
    if (!this.here || !replyKey || actions === 0 || actions > MOST_ACTIONS) return proof.map(({ station }) => ({ station, watched: false }))
    const places = await Promise.all(
      proof.map(async (p) => {
        const chain = await Chain.start(replyKey, application, p)
        await chain.follow(p.actions.map(([, action]) => action))
        return chain.links
      }),
    )
    const answer = await this.ask('POST', `jobs/${job.id}/applications/${application}/watched`, { house: privateKey, body: { places } })
    const { entropy, watched } = answer ? await read(answer, Watched) : { entropy: null, watched: [] }
    const seeds = await seedsFrom(entropy, job, application)
    return proof.map(({ station, deal }, i) => ({ station, watched: watched[i] === true && seeds.includes(deal.seed) }))
  }

  /** Sends an answer. False when there is no mailbox or the person left no key: then it has to go to their contact. */
  async answer(reply: Reply, replyKey: string | null, privateKey: JsonWebKey): Promise<boolean> {
    if (!this.here || !replyKey) return false
    return !!(await this.ask('POST', `jobs/${reply.job}/applications/${reply.application}/replies`, { house: privateKey, body: await sealReply(reply, replyKey) }))
  }

  /** Fresh numbers for dealing a road, with the moment they were given out. Null: take them from the device. */
  async entropy(): Promise<{ bytes: Uint8Array; on: string } | null> {
    const answer = await this.ask('POST', 'entropy')
    if (!answer) return null
    const { entropy, on } = await read(answer, Numbers)
    const bytes = fromBase64(entropy)
    return bytes && { bytes, on }
  }

  /** Tells the mailbox which application was dealt from its numbers. Called once, right after the road was dealt. */
  async begin(candidacy: Applicant, entropy: Uint8Array): Promise<boolean> {
    return !!candidacy.keys && !!(await this.ask('POST', `${way(candidacy)}/beats`, { applicant: candidacy, body: { entropy: toBase64(entropy) } }))
  }

  /**
   * Lets the mailbox see a record grow while a place is played: now, every half minute, and once
   * more when the returned function is called at the end. `actions` gives everything done so far.
   */
  watch(candidacy: Applicant, leg: Leg, actions: () => readonly unknown[]): () => Promise<void> {
    if (!this.here || !candidacy.keys) return async () => {}
    const chain = Chain.start(candidacy.keys.publicKey, candidacy.id, leg)
    let line = Promise.resolve()
    let wanted = true
    const beat = (): Promise<void> => {
      // One after the other, so that the chain is never followed twice at once.
      line = line
        .then(async () => {
          const link = await (await chain).follow(actions())
          // A mailbox that does not know the job is not asked again.
          if (wanted) wanted = !!(await this.ask('POST', `${way(candidacy)}/beats`, { applicant: candidacy, body: { link } }))
        })
        .catch(() => {})
      return line
    }
    void beat()
    const timer = setInterval(() => void beat(), BEAT)
    return () => {
      clearInterval(timer)
      return beat()
    }
  }

  /** Leaves for the House how far somebody has come, in place of what lay there before. False when there is no mailbox or it does not know the job. */
  async share(progress: Progress, candidacy: Applicant & Pick<Candidacy, 'house'>): Promise<boolean> {
    if (!this.here || !candidacy.keys) return false
    return !!(await this.ask('PUT', `${way(candidacy)}/progress`, { applicant: candidacy, body: await sealProgress(progress, candidacy.house) }))
  }

  /**
   * Everybody who is on the road for a job and has not handed anything in yet, with the moment they
   * were last there, told by our own clock. Null when there is nobody to ask. One that cannot be opened is left out.
   */
  async players(job: Job, privateKey: JsonWebKey): Promise<Player[] | null> {
    const answer = await this.ask('GET', `jobs/${job.id}/progress`, { house: privateKey })
    if (!answer) return null
    const { players } = await read(answer, Players)
    const now = Date.now()
    const opened = await Promise.all(
      players.map(async ({ id, sealed, ago }): Promise<Player[]> => {
        const progress = await openProgress(fromBase64(sealed) ?? new Uint8Array(0), job, privateKey).catch(refused)
        // The content has to say who it is from, too.
        return progress?.application === id ? [{ ...progress, seenOn: new Date(now - ago).toISOString() }] : []
      }),
    )
    return opened.flat()
  }

  /** Hands an application in. False when there is no mailbox or it does not know the job: then a file has to travel. */
  async send(dossier: Dossier, candidacy: Applicant & Pick<Candidacy, 'house'>): Promise<boolean> {
    if (!this.here || !candidacy.keys) return false
    return !!(await this.ask('PUT', way(candidacy), { applicant: candidacy, body: await sealDossier(dossier, candidacy.house) }))
  }

  /** Everything the House has answered so far, oldest first. An answer that cannot be opened is counted, so that nobody waits for what has already come. */
  async replies(candidacy: Applicant): Promise<{ arrived: Reply[]; unreadable: number }> {
    const answer = candidacy.keys && (await this.ask('GET', `${way(candidacy)}/replies`, { applicant: candidacy }))
    const sealed = answer ? (await read(answer, Answers)).replies : []
    const opened = await Promise.all(sealed.map((text) => openReply(fromBase64(text) ?? new Uint8Array(0), candidacy).catch(refused)))
    const arrived = opened.filter((reply) => reply !== null)
    return { arrived, unreadable: opened.length - arrived.length }
  }

  /** Takes an application back. The mailbox deletes everything about it and only remembers to tell the House. */
  async withdraw(candidacy: Applicant): Promise<boolean> {
    return !!candidacy.keys && !!(await this.ask('DELETE', way(candidacy), { applicant: candidacy }))
  }

  /** One request. Null when there is no mailbox, or when it does not have what was asked for. */
  private async ask(method: string, path: string, { house, applicant, body }: { house?: JsonWebKey; applicant?: Applicant; body?: object } = {}, again = true): Promise<Response | null> {
    if (this.base === null) return null
    const bytes = body === undefined ? null : new Uint8Array(body instanceof Uint8Array ? body : new TextEncoder().encode(JSON.stringify(body)))
    const headers: Record<string, string> = {}
    if (house) headers.authorization = await this.signed(method, path, bytes ?? new Uint8Array(0), house)
    if (applicant) headers.authorization = `Applicant ${await tokenOf(applicant)}`
    const answer = await fetch(new URL(path, this.base), { method, headers, body: bytes, cache: 'no-store', credentials: 'omit', keepalive: (bytes?.length ?? 0) < 1000, signal: AbortSignal.timeout(PATIENCE) }).catch(() => {
      throw new Refusal(T.away)
    })
    if (answer.ok) return answer
    if (answer.status === 404) return null
    if (answer.status === 401 && house && again) {
      // A signature only holds for a few minutes. If our clock is wrong, sign by the clock of the mailbox.
      this.ahead = Date.parse(answer.headers.get('date') ?? '') - Date.now() || 0
      return this.ask(method, path, { house, applicant, body }, false)
    }
    throw new Refusal(SAID[answer.status] ?? T.away)
  }

  /** Shows who a House is, for this one request and for a few minutes. */
  private async signed(method: string, path: string, body: Uint8Array<ArrayBuffer>, privateKey: JsonWebKey): Promise<string> {
    const on = Date.now() + this.ahead
    const text = ['workhub mailbox', method, path, on, await digest(body)].join('\n')
    return `House ${toBase64(publicHalf(privateKey))}.${on}.${await sign(text, privateKey)}`
  }
}

/** The server writes the address of its mailbox into the page it hands out. A static host has nothing to write, so nothing is ever asked for in vain. */
function announced(): string | null {
  const mark = globalThis.document?.querySelector('meta[name="workhub-mailbox"]')?.getAttribute('content')
  return mark ? new URL(mark, document.baseURI).href : null
}

async function read<T>(answer: Response, shape: z.ZodType<T>): Promise<T> {
  const found = shape.safeParse(await answer.json().catch(() => null))
  if (!found.success) throw new Refusal(T.away)
  return found.data
}

function offer({ id, code, applications, closedOn }: z.infer<typeof PostedJob>): PostedOffer[] {
  try {
    const { house, job } = readJobCode(code)
    return job.id === id ? [{ house, job: { ...job, closedOn }, applications }] : []
  } catch {
    return []
  }
}

function way({ id, job }: Applicant): string {
  return `jobs/${job.id}/applications/${id}`
}

/** What shows the mailbox that a request comes from the applicant. Made from their own key, so there is nothing more to keep, and it says nothing about the key. */
async function tokenOf({ keys }: Applicant): Promise<string> {
  const own = OwnKey.parse(keys?.privateKey)
  return digest(new TextEncoder().encode(`workhub applicant ${own.d}`))
}

/** The seeds of a road that is dealt from these numbers. Which set of rules came up is not told by them, so it is not looked at. */
async function seedsFrom(entropy: string | null, job: Job, application: string): Promise<number[]> {
  const bytes = entropy && fromBase64(entropy)
  if (!bytes) return []
  const road = await dealRoad(job, application, bytes, [], catalogue()).catch(() => null)
  return road?.legs.map((leg) => leg.deal.seed) ?? []
}

/** Lets a sentence for the reader pass as "nothing", and every other error through. */
function refused(error: unknown): null {
  if (error instanceof Refusal) return null
  throw error
}

async function digest(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return toBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
}
