import { randomBytes } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import { seenGrowing } from './beats.ts'
import { applicantOf, houseOf, TurnedDown, type Guard } from './guard.ts'
import type { ApplicationRow, JobRow, Store } from './store.ts'

/** A request after everything has been checked that can be checked for all alike. */
interface Asked {
  names: { job: string; application: string }
  /** Whatever the mailbox knows under these names, always of the one who asks. */
  job: JobRow | undefined
  application: ApplicationRow | undefined
  /** The key of the House, or the fingerprint of the applicant's secret. */
  who: string
  body: Buffer
  now: number
}

/** Goes out as JSON or, if it is bytes, as it is. Nothing means that there is no such thing here. */
type Given = object | null | undefined
type Route = [path: string, who: 'anybody' | 'house' | 'applicant', mostBytes: number, run: (asked: Asked) => Given]

const YEAR = 365 * 86_400_000
const LINK = /^[\w-]{43}$/

/** Everything that can be asked of the mailbox. `houses` holds the keys that may publish; when it is empty, every House may. */
export function api(store: Store, guard: Guard, houses: ReadonlySet<string>): (request: IncomingMessage, path: string) => Promise<object> {
  const publish = ({ names, job, who, body, now }: Asked): Given => {
    const { house, code, answersBy } = json(body)
    if (houses.size > 0 && !houses.has(who)) throw new TurnedDown(403)
    if (job && job.closed !== null) throw new TurnedDown(409)
    const until = fits(answersBy, /^\d{4}-\d\d-\d\d$/) ? Date.parse(answersBy) : NaN
    if (!fits(house, /^h-[0-9a-z-]{3,40}$/) || !fits(code, /^[\w-]{100,16000}$/) || Number.isNaN(until)) throw new TurnedDown(400)
    if (!store.putJob(names.job, house, who, code, Math.min(until, now + YEAR))) throw new TurnedDown(401)
    return {}
  }

  /** An application comes into being here with the first thing that is sent for it, as long as its job is open. */
  const begun = ({ names, job, application, who }: Asked): Given => {
    if (job && !application) {
      if (job.closed !== null) throw new TurnedDown(409)
      store.begin(names.application, job.id, who)
    }
    return job && {}
  }

  const beat = (asked: Asked): Given => {
    const { link, entropy } = json(asked.body)
    const done = begun(asked)
    if (done && fits(entropy, LINK)) store.dealtFrom(asked.names.application, entropy)
    if (done && fits(link, LINK)) store.beat(asked.names.application, link, asked.now)
    return done
  }

  const share = (asked: Asked): Given => {
    if (asked.job && asked.job.closed !== null) throw new TurnedDown(409)
    const done = begun(asked)
    if (done) store.share(asked.names.application, asked.body, asked.now)
    return done
  }

  const handIn = (asked: Asked): Given => {
    if (asked.job && asked.job.closed !== null) throw new TurnedDown(409)
    const done = begun(asked)
    if (done) store.handIn(asked.names.application, asked.body)
    return done
  }

  const watched = ({ application, body }: Asked): Given => {
    const { places } = json(body)
    if (!Array.isArray(places) || !places.every((links): links is string[] => Array.isArray(links) && links.every((l) => fits(l, LINK)))) throw new TurnedDown(400)
    if (!application) return null
    const stamps = store.beats(application.id)
    return { entropy: application.entropy, watched: places.map((links) => seenGrowing(links, stamps)) }
  }

  const giveOut = ({ now }: Asked): Given => {
    const entropy = randomBytes(32).toString('base64url')
    store.giveOut(entropy, now)
    return { entropy, on: new Date(now).toISOString() }
  }

  const routes: Route[] = [
    ['GET jobs', 'anybody', 0, () => ({ jobs: store.openJobs().map(posted) })],
    ['GET jobs/:job', 'anybody', 0, ({ job }) => job && posted(job)],
    ['PUT jobs/:job', 'house', 20_000, publish],
    ['DELETE jobs/:job', 'house', 0, ({ job, now }) => job && (store.closeJob(job.id, now), {})],
    ['GET jobs/:job/applications', 'house', 0, ({ job }) => job && { applications: store.handedIn(job.id) }],
    ['GET jobs/:job/progress', 'house', 0, ({ job, now }) => job && { players: store.players(job.id).map(({ id, sealed, on_time }) => ({ id, sealed: Buffer.from(sealed).toString('base64url'), ago: Math.max(0, now - on_time) })) }],
    ['GET jobs/:job/applications/:application', 'house', 0, ({ application }) => application?.dossier],
    ['POST jobs/:job/applications/:application/watched', 'house', 2_000_000, watched],
    ['POST jobs/:job/applications/:application/replies', 'house', 64_000, ({ application, body }) => application && (store.reply(application.id, body), {})],
    ['POST entropy', 'anybody', 0, giveOut],
    ['POST jobs/:job/applications/:application/beats', 'applicant', 500, beat],
    ['PUT jobs/:job/applications/:application/progress', 'applicant', 100_000, share],
    ['PUT jobs/:job/applications/:application', 'applicant', 1_000_000, handIn],
    ['DELETE jobs/:job/applications/:application', 'applicant', 0, ({ application }) => application && (store.withdraw(application.id), {})],
    ['GET jobs/:job/applications/:application/replies', 'applicant', 0, ({ application }) => application && { replies: store.replies(application.id).map((r) => Buffer.from(r).toString('base64url')) }],
  ]
  const table = routes.map(([path, who, most, run]) => ({ way: new RegExp(`^${path.replace(':job', '(?<job>j-[0-9a-z-]{3,40})').replace(':application', '(?<application>a-[0-9a-z-]{3,40})')}$`), who, most, run }))

  return async (request, path) => {
    const method = request.method ?? 'GET'
    for (const { way, who: kind, most, run } of table) {
      const found = way.exec(`${method} ${path}`)
      if (!found) continue
      const body = await read(request, most, guard)
      const who = kind === 'house' ? houseOf(method, path, request.headers.authorization, body) : kind === 'applicant' ? applicantOf(request.headers.authorization) : ''
      const names = { job: found.groups?.job ?? '', application: found.groups?.application ?? '' }
      const [job, application] = [store.job(names.job), store.application(names.application)]
      if (application && (application.job !== names.job || application.withdrawn === 1)) throw new TurnedDown(404)
      if (kind === 'house' && job && job.key !== who) throw new TurnedDown(401)
      if (kind === 'applicant' && application && application.token !== who) throw new TurnedDown(401)
      const given = run({ names, job, application, who, body, now: Date.now() })
      if (!given) break
      return given
    }
    throw new TurnedDown(404)
  }
}

/** What anybody may know about a job. When it was closed is part of it: nobody should play for a job that is over. */
function posted({ id, code, applications, closed }: JobRow): object {
  return { id, code, applications, closedOn: closed === null ? null : new Date(closed).toISOString() }
}

async function read(request: IncomingMessage, most: number, guard: Guard): Promise<Buffer> {
  // Turned down before anything is read, so that the sender still hears why. Browsers always say how much is coming.
  if (request.headers['transfer-encoding']) throw new TurnedDown(411)
  const size = Number(request.headers['content-length'] ?? 0)
  if (size > most) throw new TurnedDown(413)
  if (!guard.admits(request, size)) throw new TurnedDown(429)
  const parts: Buffer[] = []
  for await (const part of request) parts.push(part)
  return Buffer.concat(parts)
}

function json(body: Buffer): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(body.toString())
    if (typeof value === 'object' && value !== null) return { ...value }
  } catch {
    // Said below, in the same way as for everything else that does not fit.
  }
  throw new TurnedDown(400)
}

function fits(value: unknown, pattern: RegExp): value is string {
  return typeof value === 'string' && pattern.test(value)
}
