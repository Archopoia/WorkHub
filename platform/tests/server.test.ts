import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import { composeDossier, composeProgress } from '@/hiring/dossier'
import type { Dossier, House, Job, Reply } from '@/hiring/model'
import type { Candidacy, VisitRecord } from '@/journey/model'
import { closed } from '@/journey/ledger'
import { Refusal } from '@/journey/refusal'
import { toBase64 } from '@/net/base64'
import { jobCode } from '@/net/links'
import { Mailbox } from '@/net/mailbox'
import { makeKeys, sign } from '@/net/seal'
import { catalogue } from '@/quests/catalogue'
import type { Leg } from '@/quests/model'
import { dealRoad } from '@/quests/road'
import { seenGrowing, type Stamp } from '../server/beats'
import { applying, cisternVisit, dairy, pumpRoom } from './fixtures/dairy'

const { DatabaseSync } = process.getBuiltinModule('node:sqlite')
const MAIN = fileURLToPath(new URL('../server/main.ts', import.meta.url))
/** Windows ends a program without letting it tidy up. Nothing is lost by that, but its files look different. */
const ASKS_FIRST = process.platform !== 'win32'

// Every test starts programs and waits for them, and other work may be going on beside.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })

const folder = mkdtempSync(join(tmpdir(), 'workhub-mailbox-'))
const site = join(folder, 'play')

interface Running {
  url: string
  box: Mailbox
  /** Everything it wrote, also to the error output. */
  said: () => string
  stop: () => Promise<number | null>
}

const running = new Set<Running>()

/** Starts the mailbox the way README.md says, on a free port. */
async function open(file: string, settings: Record<string, string> = {}): Promise<Running> {
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', MAIN], { env: { ...process.env, PORT: '0', SITE: site, MAILBOX: join(folder, file), ...settings } })
  let said = ''
  const url = await new Promise<string>((found, lost) => {
    const listen = (part: Buffer): void => {
      said += part.toString()
      const [address] = /http:\/\/\S+/.exec(said) ?? []
      if (address) found(address)
    }
    child.stdout.on('data', listen)
    child.stderr.on('data', listen)
    child.once('exit', () => lost(new Error(`It did not start: ${said}`)))
  })
  const mine: Running = {
    url,
    box: new Mailbox(`${url}api/`),
    said: () => said,
    stop: () =>
      new Promise((done) => {
        running.delete(mine)
        child.once('exit', (code) => done(code))
        child.kill('SIGTERM')
      }),
  }
  running.add(mine)
  return mine
}

beforeAll(() => {
  mkdirSync(join(site, 'assets'), { recursive: true })
  writeFileSync(join(site, 'index.html'), '<!doctype html><html><head><title>WorkHub</title></head><body></body></html>')
  writeFileSync(join(site, 'assets', 'main-Ab3_x-9Z.js'), 'export {}')
  writeFileSync(join(site, '.env'), 'HIDDEN')
  writeFileSync(join(site, '.notes.txt'), 'HIDDEN')
  writeFileSync(join(site, 'left-behind.db'), 'HIDDEN')
  writeFileSync(join(folder, 'secret.txt'), 'SECRET')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

afterAll(async () => {
  await Promise.all([...running].map((r) => r.stop()))
  rmSync(folder, { recursive: true })
})

/** What a person reads when the mailbox turns something down. */
async function refusal(work: Promise<unknown>): Promise<string> {
  try {
    await work
  } catch (error) {
    if (error instanceof Refusal) return error.text.en
    throw error
  }
  return 'nothing was refused'
}

/** Asks for a path exactly as it is written, which a browser would tidy up first. */
function raw(url: string, path: string, { method = 'GET', headers = {}, body = '' }: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<{ status: number; headers: Record<string, unknown>; text: string }> {
  const { hostname, port } = new URL(url)
  return new Promise((done, lost) => {
    request({ hostname, port, path, method, headers }, (answer) => {
      let text = ''
      answer.on('data', (part: Buffer) => (text += part.toString()))
      answer.on('end', () => done({ status: answer.statusCode ?? 0, headers: answer.headers, text }))
    })
      .on('error', lost)
      .end(body)
  })
}

interface Side {
  house: House
  job: Job
  key: JsonWebKey
}

/** A request signed by a House, put together by hand as the README describes it. */
async function signed({ house, key }: Side, method: string, path: string, body = '', on = Date.now()): Promise<Record<string, string>> {
  const content = toBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))))
  return { authorization: `House ${house.key}.${on}.${await sign(['workhub mailbox', method, path, on, content].join('\n'), key)}` }
}

/** A House with a key of its own and one open job. */
async function newHouse(name: string): Promise<Side> {
  const { publicKey, privateKey } = await makeKeys()
  const house: House = { ...dairy, id: `h-${name}`, key: publicKey }
  return { house, job: { ...pumpRoom, id: `j-${name}`, house: house.id }, key: privateKey }
}

/** Somebody who applies there, on a road dealt from these numbers, with a record played by the rules. */
async function newApplicant({ house, job }: Side, id: string, entropy: Uint8Array): Promise<{ candidacy: Candidacy; leg: Leg; visit: VisitRecord; dossier: Dossier }> {
  const { publicKey, privateKey } = await makeKeys()
  const road = await dealRoad(job, id, entropy, [], catalogue())
  const [leg] = road.legs
  if (!leg) throw new Error('no place on this road')
  const visit = cisternVisit(`v-of-${id}`, leg.deal, { application: id })
  const candidacy = applying(job, [visit], { id, house, road, keys: { publicKey, privateKey: { ...privateKey } } })
  return { candidacy, leg, visit, dossier: composeDossier(candidacy, [visit], '2027-02-10T16:20:00.000Z') }
}

/** Plays a record in front of the mailbox: this many actions between one beat and the next. */
async function play(box: Mailbox, candidacy: Candidacy, leg: Leg, visit: VisitRecord, perBeat: number): Promise<void> {
  const actions = visit.actions.map(([, a]) => a)
  const ask = globalThis.fetch
  let answered = 0
  vi.stubGlobal('fetch', async (...given: Parameters<typeof fetch>) => {
    const answer = await ask(...given)
    answered++
    return answer
  })
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  let done = 0
  const stop = box.watch(candidacy, leg, () => actions.slice(0, done))
  for (let beats = 1; ; beats++) {
    while (answered < beats) await new Promise((soon) => setTimeout(soon, 1))
    done += perBeat
    if (done >= actions.length) break
    vi.advanceTimersByTime(30_000)
  }
  await stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
}

describe('a mailbox between a House and somebody who applies', () => {
  let post: Running
  beforeAll(async () => {
    post = await open('post.db')
  })

  it('takes a job, an application and an answer to where they belong', async () => {
    const { box } = post
    const side = await newHouse('whole-way')
    expect(await box.publish(side.house, side.job, side.key)).toBe(true)

    // Somebody finds the job, on another device.
    const visitor = new Mailbox(`${post.url}api/`)
    const [offer] = (await visitor.jobs()).filter((o) => o.job.id === side.job.id)
    expect(offer).toMatchObject({ house: side.house, job: { title: side.job.title, needs: side.job.needs }, applications: 0 })
    expect(await visitor.job(side.job.id)).toEqual(offer)
    expect(await visitor.job('j-nobody-knows')).toBeNull()

    // Plays, while the mailbox looks on, and sends.
    const numbers = await visitor.entropy()
    if (!numbers) throw new Error('no numbers')
    expect(numbers.bytes).toHaveLength(32)
    expect(Math.abs(Date.now() - Date.parse(numbers.on))).toBeLessThan(5000)
    const { candidacy, leg, visit, dossier } = await newApplicant(side, 'a-whole-way', numbers.bytes)
    expect(await visitor.begin(candidacy, numbers.bytes)).toBe(true)
    await play(visitor, candidacy, leg, visit, 4)
    expect(await visitor.replies(candidacy)).toEqual({ arrived: [], unreadable: 0 })
    // What is only begun is nobody's business yet.
    expect(await box.collect(side.job, side.key, new Set())).toEqual({ arrived: [], withdrawn: [], unreadable: [], more: false })
    expect(await visitor.send(dossier, candidacy)).toBe(true)

    // The House comes by.
    expect((await visitor.job(side.job.id))?.applications).toBe(1)
    expect(await box.collect(side.job, side.key, new Set())).toEqual({ arrived: [dossier], withdrawn: [], unreadable: [], more: false })
    expect(await box.collect(side.job, side.key, new Set([dossier.application]))).toEqual({ arrived: [], withdrawn: [], unreadable: [], more: false })
    expect(await box.watched(dossier, side.job, side.key)).toEqual([{ station: 'cistern', watched: true }])

    // And answers, twice.
    const first: Reply = { application: candidacy.id, house: side.house.id, job: side.job.id, kind: 'invited', on: '2027-02-20T09:00:00.000Z', words: 'Venez mardi à neuf heures.', meeting: null, quest: null, reviewUntil: null }
    const second: Reply = { ...first, kind: 'hired', on: '2027-03-01T09:00:00.000Z', words: 'Bienvenue au dépôt.' }
    for (const reply of [first, second]) expect(await box.answer(reply, dossier.replyKey, side.key)).toBe(true)
    expect(await visitor.replies(candidacy)).toEqual({ arrived: [first, second], unreadable: 0 })
    // One that cannot be opened does not hide the others.
    expect(await box.answer(second, (await makeKeys()).publicKey, side.key)).toBe(true)
    expect(await visitor.replies(candidacy)).toEqual({ arrived: [first, second], unreadable: 1 })

    // After closing, answers still go out, but nothing new comes in, also from somebody who had begun before.
    const slow = await newApplicant(side, 'a-too-slow', new Uint8Array(32))
    await play(visitor, slow.candidacy, slow.leg, slow.visit, 1000)
    expect(await box.close(side.job, side.key)).toBe(true)
    expect((await visitor.jobs()).map((o) => o.job.id)).not.toContain(side.job.id)
    // Whoever still has the address reads that it is over, before they play and not after.
    const over = (await visitor.job(side.job.id))?.job
    expect(over?.title).toBe(side.job.title)
    expect(closed(over ?? side.job, new Date().toISOString())?.en).toContain('Applications for this job closed on')
    // Closing it once more does not put off the day on which everything about it is deleted.
    await new Promise((soon) => setTimeout(soon, 5))
    await box.close(side.job, side.key)
    expect((await visitor.job(side.job.id))?.job.closedOn).toBe(over?.closedOn)
    expect(await box.answer(first, dossier.replyKey, side.key)).toBe(true)
    const late = await newApplicant(side, 'a-too-late', numbers.bytes)
    for (const work of [() => visitor.begin(late.candidacy, numbers.bytes), () => visitor.send(late.dossier, late.candidacy), () => visitor.send(slow.dossier, slow.candidacy)]) expect(await refusal(work())).toBe('This job is closed. It takes no more applications.')
    expect(await refusal(box.publish(side.house, side.job, side.key))).toBe('This job is closed. It takes no more applications.')
  })

  it('says of a record that was not played in front of it that it cannot tell', async () => {
    const { box } = post
    const side = await newHouse('looking-on')
    await box.publish(side.house, side.job, side.key)
    const said = async (id: string, prepare: (numbers: Uint8Array) => Promise<{ entropy: Uint8Array; begun: Uint8Array | null; perBeat: number }>): Promise<boolean | undefined> => {
      const numbers = await box.entropy()
      if (!numbers) throw new Error('no numbers')
      const { entropy, begun, perBeat } = await prepare(numbers.bytes)
      const { candidacy, leg, visit, dossier } = await newApplicant(side, id, entropy)
      if (begun) await box.begin(candidacy, begun)
      if (perBeat > 0) await play(box, candidacy, leg, visit, perBeat)
      await box.send(dossier, candidacy)
      return (await box.watched(dossier, side.job, side.key))[0]?.watched
    }
    const own = crypto.getRandomValues(new Uint8Array(32))
    let used = own
    expect(await said('a-as-it-should-be', async (n) => ((used = new Uint8Array(n)), { entropy: n, begun: n, perBeat: 4 }))).toBe(true)
    // Ready beforehand and handed over in one go.
    expect(await said('a-all-at-once', async (n) => ({ entropy: n, begun: n, perBeat: 1000 }))).toBe(false)
    // Played without a connection.
    expect(await said('a-nobody-looked', async (n) => ({ entropy: n, begun: n, perBeat: 0 }))).toBe(false)
    // On a form of one's own choice, whether it is owned up to or not.
    expect(await said('a-own-numbers', async () => ({ entropy: own, begun: own, perBeat: 4 }))).toBe(false)
    expect(await said('a-other-numbers', async (n) => ({ entropy: own, begun: n, perBeat: 4 }))).toBe(false)
    expect(await said('a-no-numbers', async (n) => ({ entropy: n, begun: null, perBeat: 4 }))).toBe(false)
    // Numbers serve one application only.
    expect(await said('a-second-hand', async () => ({ entropy: used, begun: used, perBeat: 4 }))).toBe(false)
    // And one application has only one set of numbers, also if somebody would rather have others.
    const [first, second] = [await box.entropy(), await box.entropy()]
    if (!first || !second) throw new Error('no numbers')
    const { candidacy, leg, visit, dossier } = await newApplicant(side, 'a-second-thought', second.bytes)
    for (const { bytes } of [first, second]) await box.begin(candidacy, bytes)
    await play(box, candidacy, leg, visit, 4)
    await box.send(dossier, candidacy)
    expect(await box.watched(dossier, side.job, side.key)).toEqual([{ station: 'cistern', watched: false }])
  })

  it('remembers how long a record stood still, so that a pause is no gap', async () => {
    const { box } = post
    const side = await newHouse('long-pause')
    await box.publish(side.house, side.job, side.key)
    const { candidacy, leg } = await newApplicant(side, 'a-long-pause', new Uint8Array(32))
    const stamps = (): unknown[] => rows('post.db', "SELECT first < last AS longer FROM beats WHERE application = 'a-long-pause'")
    const stop = box.watch(candidacy, leg, () => [])
    while (stamps().length === 0) await new Promise((soon) => setTimeout(soon, 5))
    expect(stamps()).toEqual([{ longer: 0 }])
    await new Promise((soon) => setTimeout(soon, 5))
    await stop()
    expect(stamps()).toEqual([{ longer: 1 }])
  })

  it('looks at no record that is far too long for a road', async () => {
    const side = await newHouse('endless')
    const { dossier } = await newApplicant(side, 'a-endless', new Uint8Array(32))
    const asked = vi.fn()
    vi.stubGlobal('fetch', asked)
    expect(await post.box.watched(swollen(dossier, 20_001), side.job, side.key)).toEqual([{ station: 'cistern', watched: false }])
    expect(asked).not.toHaveBeenCalled()
  })

  it('writes down no more beats than anybody needs', async () => {
    const { box } = post
    const side = await newHouse('many-beats')
    await box.publish(side.house, side.job, side.key)
    const { candidacy, leg } = await newApplicant(side, 'a-many-beats', new Uint8Array(32))
    await box.watch(candidacy, leg, () => [])()
    const db = new DatabaseSync(join(folder, 'post.db'))
    db.exec("INSERT INTO beats WITH RECURSIVE n(i) AS (SELECT 2 UNION ALL SELECT i + 1 FROM n WHERE i < 3000) SELECT 'a-many-beats', 'link-' || i, 0, 0 FROM n")
    db.close()
    await box.watch(candidacy, leg, () => ['one more'])()
    expect(rows('post.db', "SELECT count(*) AS n FROM beats WHERE application = 'a-many-beats'")).toEqual([{ n: 3000 }])
  })

  it('forgets an application that is taken back, down to the last byte in its file', async () => {
    const { box } = post
    const side = await newHouse('taken-back')
    await box.publish(side.house, side.job, side.key)
    const { candidacy, dossier, leg, visit } = await newApplicant(side, 'a-taken-back', new Uint8Array(32))
    await play(box, candidacy, leg, visit, 4)
    const sealed: Uint8Array[] = []
    const ask = globalThis.fetch
    vi.stubGlobal('fetch', (...given: Parameters<typeof fetch>) => {
      if (given[1]?.method === 'PUT' && given[1].body instanceof Uint8Array) sealed.push(given[1].body)
      return ask(...given)
    })
    await box.send(dossier, candidacy)
    const middle = sealed[0]?.slice(200, 264) ?? new Uint8Array(0)
    expect(middle).toHaveLength(64)
    expect(holds('post.db', middle)).toBe(true)

    await box.answer({ application: candidacy.id, house: side.house.id, job: side.job.id, kind: 'received', on: dossier.sentOn, words: '', meeting: null, quest: null, reviewUntil: null }, dossier.replyKey, side.key)
    const left = (): unknown => rows('post.db', "SELECT (SELECT count(*) > 0 FROM beats WHERE application = 'a-taken-back') AS beats, (SELECT count(*) FROM replies WHERE application = 'a-taken-back') AS replies")[0]
    expect(left()).toEqual({ beats: 1, replies: 1 })

    expect(await box.withdraw(candidacy)).toBe(true)
    expect(holds('post.db', middle)).toBe(false)
    expect(left()).toEqual({ beats: 0, replies: 0 })
    expect(rows('post.db', "SELECT * FROM applications WHERE id = 'a-taken-back'")).toEqual([{ id: 'a-taken-back', job: side.job.id, token: '', entropy: null, dossier: null, withdrawn: 1 }])
    // The House is told, once and for all, and learns nothing else.
    expect(await box.collect(side.job, side.key, new Set())).toEqual({ arrived: [], withdrawn: ['a-taken-back'], unreadable: [], more: false })
    expect((await box.job(side.job.id))?.applications).toBe(0)
    expect(await box.send(dossier, candidacy)).toBe(false)
    expect(await box.withdraw(candidacy)).toBe(false)
    // Whoever never sent anything leaves no trace at all.
    const other = await newApplicant(side, 'a-never-sent', new Uint8Array(32))
    await play(box, other.candidacy, other.leg, other.visit, 4)
    await box.withdraw(other.candidacy)
    expect(holds('post.db', 'a-never-sent')).toBe(false)
  })

  it('lets nobody but the House in, and nobody but the applicant', async () => {
    const { box } = post
    const [side, stranger] = [await newHouse('own-door'), await newHouse('stranger')]
    await box.publish(side.house, side.job, side.key)
    const { candidacy, dossier } = await newApplicant(side, 'a-own-door', new Uint8Array(32))
    await box.send(dossier, candidacy)
    const notYou = 'The mailbox does not know this key. This was started or published from another device.'

    // Somebody else’s key, for the same job and for a new job under the same name.
    expect(await refusal(box.publish(side.house, side.job, stranger.key))).toBe(notYou)
    expect(await refusal(box.publish(side.house, { ...side.job, id: 'j-under-false-name' }, stranger.key))).toBe(notYou)
    expect(await refusal(box.close(side.job, stranger.key))).toBe(notYou)
    expect(await refusal(box.collect(side.job, stranger.key, new Set()))).toBe(notYou)
    expect(await refusal(box.watched(dossier, side.job, stranger.key))).toBe(notYou)
    expect(await refusal(box.answer({ application: candidacy.id, house: side.house.id, job: side.job.id, kind: 'received', on: dossier.sentOn, words: '', meeting: null, quest: null, reviewUntil: null }, dossier.replyKey, stranger.key))).toBe(notYou)
    const other = { ...candidacy, keys: { publicKey: stranger.house.key ?? '', privateKey: { ...stranger.key } } }
    for (const work of [() => box.send(dossier, other), () => box.withdraw(other), () => box.replies(other)]) expect(await refusal(work())).toBe(notYou)
    expect((await box.collect(side.job, side.key, new Set())).arrived).toEqual([dossier])

    // An application cannot be reached through the door of another job.
    await box.publish(stranger.house, stranger.job, stranger.key)
    const path = `jobs/${stranger.job.id}/applications/${candidacy.id}`
    expect((await raw(post.url, `/api/${path}`, { headers: await signed(stranger, 'GET', path) })).status).toBe(404)

    // A signature is good for one question and a few minutes.
    const list = `jobs/${stranger.job.id}/applications`
    expect((await raw(post.url, `/api/${list}`, { headers: await signed(stranger, 'GET', list) })).status).toBe(200)
    expect((await raw(post.url, `/api/${list}`, { headers: await signed(stranger, 'GET', path) })).status).toBe(401)
    expect((await raw(post.url, `/api/${list}`, { headers: await signed(stranger, 'DELETE', list) })).status).toBe(401)
    expect((await raw(post.url, `/api/${list}`, { headers: await signed(stranger, 'GET', list, '', Date.now() - 6 * 60_000) })).status).toBe(401)
    // Whoever repeats an answer that was signed already adds nothing to it.
    const answers = `jobs/${side.job.id}/applications/${candidacy.id}/replies`
    const again = { method: 'POST', headers: await signed(side, 'POST', answers, 'the same twice'), body: 'the same twice' }
    for (const _ of [1, 2]) expect((await raw(post.url, `/api/${answers}`, again)).status).toBe(200)
    expect(await box.replies(candidacy)).toEqual({ arrived: [], unreadable: 1 })
    for (const authorization of ['', 'House x', `House ${'A'.repeat(87)}.${Date.now()}.${'A'.repeat(86)}`, 'Applicant x']) expect((await raw(post.url, `/api/${list}`, { headers: { authorization } })).status).toBe(401)
  })

  it('shows how far somebody has come to the House of that job, and to nobody else', async () => {
    const { box } = post
    const [side, stranger] = [await newHouse('followed'), await newHouse('follows-nobody')]
    for (const s of [side, stranger]) await box.publish(s.house, s.job, s.key)
    const { candidacy, visit, dossier } = await newApplicant(side, 'a-followed', new Uint8Array(32))
    const progress = composeProgress(candidacy, [visit])
    if (!progress) throw new Error('this person has no name')
    expect(await box.share(progress, candidacy)).toBe(true)
    expect(await box.players(side.job, side.key)).toMatchObject([progress])
    expect(await refusal(box.players(side.job, stranger.key))).toContain('does not know this key')
    // Somebody else cannot speak for this person.
    const other = await newApplicant(side, 'a-followed', new Uint8Array(32))
    expect(await refusal(box.share(progress, other.candidacy))).toContain('does not know this key')
    // The newest replaces the one before, and handing in ends it.
    await box.share({ ...progress, name: 'Awa D.' }, candidacy)
    expect((await box.players(side.job, side.key))?.map((p) => p.name)).toEqual(['Awa D.'])
    await box.send(dossier, candidacy)
    expect(await box.share(progress, candidacy)).toBe(true)
    expect(await box.players(side.job, side.key)).toEqual([])
  })

  it('puts aside what is not what it says, and brings everything else', async () => {
    const { box } = post
    const side = await newHouse('wrong-label')
    await box.publish(side.house, side.job, side.key)
    // Sent in this order. It must not show, or somebody could be read first for having been first.
    const [last, first] = [await newApplicant(side, 'a-zebra', new Uint8Array(32)), await newApplicant(side, 'a-antelope', new Uint8Array(32))]
    for (const { dossier, candidacy } of [last, first]) await box.send(dossier, candidacy)
    const { candidacy, dossier } = await newApplicant(side, 'a-wrong-label', new Uint8Array(32))
    await box.send({ ...dossier, application: 'a-somebody-else' }, candidacy)
    const junk = await raw(post.url, `/api/jobs/${side.job.id}/applications/a-junk`, { method: 'PUT', headers: { authorization: `Applicant ${'x'.repeat(43)}` }, body: 'no envelope at all' })
    expect(junk.status).toBe(200)
    expect(await box.collect(side.job, side.key, new Set())).toEqual({ arrived: [first.dossier, last.dossier], withdrawn: [], unreadable: ['a-junk', 'a-wrong-label'], more: false })
    // What cannot be read is fetched once. If it were fetched every time, a heap of it would use up the share of the House, and nobody behind it would ever be read.
    const fetched: string[] = []
    const ask = globalThis.fetch
    vi.stubGlobal('fetch', (...given: Parameters<typeof fetch>) => {
      fetched.push(String(given[0]).split('/').at(-1) ?? '')
      return ask(...given)
    })
    expect(await box.collect(side.job, side.key, new Set(['a-zebra']))).toEqual({ arrived: [first.dossier], withdrawn: [], unreadable: ['a-junk', 'a-wrong-label'], more: false })
    expect(fetched).toEqual(['applications', 'a-antelope'])

    // The same for a job that stands under another name than its own.
    const path = 'jobs/j-another-name'
    const body = JSON.stringify({ house: side.house.id, code: jobCode(side.house, side.job), answersBy: side.job.pledge.answersBy })
    expect((await raw(post.url, `/api/${path}`, { method: 'PUT', headers: await signed(side, 'PUT', path, body), body })).status).toBe(200)
    expect(await box.job('j-another-name')).toBeNull()
    expect((await box.jobs()).filter((o) => o.job.id === side.job.id)).toHaveLength(1)
  })

  it('keeps what has come when the mailbox stops answering half way', async () => {
    const { box } = post
    const side = await newHouse('half-way')
    await box.publish(side.house, side.job, side.key)
    for (const id of ['a-half-1', 'a-half-2', 'a-half-3', 'a-half-4']) {
      const { candidacy, dossier } = await newApplicant(side, id, new Uint8Array(32))
      await box.send(dossier, candidacy)
    }
    const ask = globalThis.fetch
    let left = 3
    vi.stubGlobal('fetch', (...given: Parameters<typeof fetch>) => (left-- > 0 ? ask(...given) : Promise.resolve(new Response(null, { status: 429 }))))
    // The list and two envelopes, then no more. Once turned down, it does not go on asking.
    const some = await box.collect(side.job, side.key, new Set())
    expect([some.arrived.map((d) => d.application), some.more, left]).toEqual([['a-half-1', 'a-half-2'], true, -1])
    left = 3
    const rest = await box.collect(side.job, side.key, new Set(['a-half-1', 'a-half-2']))
    expect([rest.arrived.map((d) => d.application), rest.more]).toEqual([['a-half-3', 'a-half-4'], false])
    left = 1
    expect(await box.collect(side.job, side.key, new Set())).toEqual({ arrived: [], withdrawn: [], unreadable: [], more: true })
  })

  it('does not stumble over somebody who takes an application back while the House is collecting', async () => {
    const { box } = post
    const side = await newHouse('meanwhile')
    await box.publish(side.house, side.job, side.key)
    const [gone, stays] = [await newApplicant(side, 'a-mean-gone', new Uint8Array(32)), await newApplicant(side, 'a-mean-stays', new Uint8Array(32))]
    for (const { dossier, candidacy } of [gone, stays]) await box.send(dossier, candidacy)
    const ask = globalThis.fetch
    vi.stubGlobal('fetch', async (...given: Parameters<typeof fetch>) => {
      if (given[1]?.method === 'GET' && String(given[0]).endsWith('/a-mean-gone')) await box.withdraw(gone.candidacy)
      return ask(...given)
    })
    expect(await box.collect(side.job, side.key, new Set())).toEqual({ arrived: [stays.dossier], withdrawn: [], unreadable: [], more: false })
    // From then on it is only a name on the list, and nobody asks for its envelope.
    const asked = vi.fn(ask)
    vi.stubGlobal('fetch', asked)
    expect((await box.collect(side.job, side.key, new Set(['a-mean-stays']))).withdrawn).toEqual(['a-mean-gone'])
    expect(asked).toHaveBeenCalledTimes(1)
  })

  it('understands a House whose clock is wrong', async () => {
    const side = await newHouse('wrong-clock')
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 5 * 3_600_000 })
    const box = new Mailbox(`${post.url}api/`)
    expect(await box.publish(side.house, side.job, side.key)).toBe(true)
    expect((await box.collect(side.job, side.key, new Set())).arrived).toEqual([])
  })

  it('knows no names, no addresses and no secrets', async () => {
    const { box } = post
    const side = await newHouse('nothing-known')
    await box.publish(side.house, side.job, side.key)
    const { candidacy, dossier } = await newApplicant(side, 'a-nothing-known', new Uint8Array(32))
    let token = ''
    const ask = globalThis.fetch
    vi.stubGlobal('fetch', (...given: Parameters<typeof fetch>) => {
      token = new Headers(given[1]?.headers).get('authorization')?.split(' ')[1] ?? ''
      return ask(...given)
    })
    await box.send(dossier, candidacy)
    expect(token).toHaveLength(43)
    const secrets = [token, candidacy.keys?.publicKey, String(candidacy.keys?.privateKey['d']), String(side.key.d), 'Awa', 'Diallo', 'awa.diallo', 'grandi', 'cistern', '127.0.0.1', '::1']
    for (const secret of secrets) expect(holds('post.db', secret ?? 'missing'), String(secret)).toBe(false)
    // Two lines when it opened, and not a word about anybody since.
    expect(post.said().trim().split('\n')).toHaveLength(2)
    // What it does know is what anybody may know.
    expect(holds('post.db', side.house.key ?? '')).toBe(true)
  })

  it('serves one address no more than its share, and the others as before', async () => {
    const from = (address: string): Promise<{ status: number }> => raw(post.url, '/api/jobs/j-nobody-knows', { headers: { 'x-forwarded-for': address } })
    const answers = await Promise.all(Array.from({ length: 330 }, () => from('203.0.113.9')))
    const turnedDown = answers.filter((a) => a.status === 429).length
    expect(turnedDown).toBeGreaterThan(0)
    expect(answers.length - turnedDown).toBeGreaterThanOrEqual(300)
    expect((await from('203.0.113.10')).status).toBe(404)
    // Whoever sends a lot has used up their share sooner.
    const heavy = (): Promise<{ status: number }> => raw(post.url, '/api/jobs/j-nobody-knows/applications/a-heavy', { method: 'PUT', headers: { 'x-forwarded-for': '203.0.113.11', authorization: `Applicant ${'x'.repeat(43)}` }, body: 'x'.repeat(1_000_000) })
    for (const status of [404, 404, 404, 404, 429]) expect((await heavy()).status).toBe(status)
    // A long address is one of very many that belong to the same household.
    const block = await Promise.all(Array.from({ length: 330 }, (_, i) => from(`2001:db8:7:7::${i.toString(16)}`)))
    expect(block.some((a) => a.status === 429)).toBe(true)
    expect((await from('2001:db8:7:8::1')).status).toBe(404)
  })

  it('takes nothing that is too large or makes no sense', async () => {
    const { box } = post
    const side = await newHouse('too-much')
    await box.publish(side.house, side.job, side.key)
    const { candidacy, dossier } = await newApplicant(side, 'a-too-much', new Uint8Array(32))
    expect(await refusal(box.send(swollen(dossier, 260_000), candidacy))).toBe('This is too large for the mailbox. Save it as a file and send the file.')
    const away = { authorization: `Applicant ${'x'.repeat(43)}` }
    const to = `/api/jobs/${side.job.id}/applications/a-no-sense`
    // Whoever does not say how much is coming could send any amount.
    expect((await raw(post.url, `${to}/beats`, { method: 'POST', headers: { ...away, 'transfer-encoding': 'chunked' }, body: '{}' })).status).toBe(411)
    for (const body of ['', '[', 'null', '7', '"x"']) expect((await raw(post.url, `${to}/beats`, { method: 'POST', headers: away, body })).status, body).toBe(400)
    for (const [method, path] of [['GET', 'x'], ['GET', 'jobs/'], ['GET', 'jobs/x'], ['PATCH', 'jobs'], ['GET', 'entropy'], ['PUT', `jobs/${side.job.id}/applications/x%27%3B`]] as const) expect((await raw(post.url, `/api/${path}`, { method })).status, path).toBe(404)
    expect(rows('post.db', "SELECT count(*) AS n FROM applications WHERE id = 'a-no-sense'")).toEqual([{ n: 0 }])
  })
})

describe('the site it serves', () => {
  let host: Running
  beforeAll(async () => {
    host = await open('site.db')
  })

  it('comes with rules for what the page may do, and tells the page that a mailbox is there', async () => {
    const { status, headers, text } = await raw(host.url, '/')
    expect(status).toBe(200)
    expect(text).toBe('<!doctype html><html><head><meta name="workhub-mailbox" content="api/" /><title>WorkHub</title></head><body></body></html>')
    expect(headers).toMatchObject({ 'content-type': 'text/html; charset=utf-8', 'content-length': String(text.length), 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' })
    const policy = String(headers['content-security-policy'])
    for (const rule of ["default-src 'none'", "script-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "form-action 'none'"]) expect(policy).toContain(rule)
    expect(policy).not.toContain('unsafe')
    // Only a proxy that speaks https may promise it.
    expect(headers['strict-transport-security']).toBeUndefined()
    expect((await raw(host.url, '/', { headers: { 'x-forwarded-proto': 'https' } })).headers['strict-transport-security']).toBe('max-age=31536000')

    expect((await raw(host.url, '/', { headers: { 'if-none-match': String(headers['etag']) } })).status).toBe(304)
    const asset = await raw(host.url, '/assets/main-Ab3_x-9Z.js')
    expect(asset).toMatchObject({ status: 200, text: 'export {}', headers: { 'cache-control': 'public, max-age=31536000, immutable', 'content-type': 'text/javascript; charset=utf-8' } })
    expect(await raw(host.url, '/', { method: 'HEAD' })).toMatchObject({ status: 200, text: '' })
    expect((await raw(host.url, '/', { method: 'POST' })).status).toBe(405)
  })

  it('is all that can be read from the disk', async () => {
    const ways = ['/../secret.txt', '/..%2fsecret.txt', '/%2e%2e/secret.txt', '/assets/../../secret.txt', '/assets/..%2f..%2fsecret.txt', '/..%5csecret.txt', '//secret.txt', '/./../secret.txt', '/.env', '/%2eenv', '/.notes.txt', '/left-behind.db', '/index.html%00.txt', '/assets', '/assets/', '/site.db', '/../site.db', '/nothing.html']
    for (const way of ways) {
      const { status, text } = await raw(host.url, way)
      expect([way, status]).toEqual([way, 404])
      expect(text).not.toMatch(/SECRET|HIDDEN|SQLite/)
    }
    expect((await raw(host.url, '/%zz')).status).toBe(400)
    expect(host.said()).not.toMatch(/error/i)
  })
})

describe('running a mailbox', () => {
  it('does not take it for a mistake when somebody goes away in the middle', async () => {
    const { url, said, stop } = await open('gone.db')
    const { hostname, port } = new URL(url)
    const line = connect(Number(port), hostname)
    line.write(`PUT /api/jobs/j-gone/applications/a-gone HTTP/1.1\r\nHost: x\r\nAuthorization: Applicant ${'x'.repeat(43)}\r\nContent-Length: 1000\r\n\r\nonly this`)
    await new Promise((soon) => setTimeout(soon, 100))
    line.destroy()
    await new Promise((soon) => setTimeout(soon, 100))
    expect((await raw(url, '/')).status).toBe(200)
    expect(said().trim().split('\n')).toHaveLength(2)
    await stop()
  })

  it('only takes jobs from the Houses it is told about, if it is told about any', async () => {
    const [invited, other] = [await newHouse('invited'), await newHouse('uninvited')]
    const { box, stop } = await open('houses.db', { HOUSES: `${invited.house.key}, ` })
    expect(await box.publish(invited.house, invited.job, invited.key)).toBe(true)
    expect(await refusal(box.publish(other.house, other.job, other.key))).toBe('This mailbox only takes jobs from Houses it knows. Ask whoever runs it to add yours.')
    await stop()
  })

  it('keeps everything over a restart, and deletes a job with all that belongs to it when its time has come', async () => {
    const side = await newHouse('six-months')
    const before = await open('time.db')
    await before.box.publish(side.house, side.job, side.key)
    const { candidacy, dossier, leg, visit } = await newApplicant(side, 'a-six-months', new Uint8Array(32))
    await play(before.box, candidacy, leg, visit, 4)
    await before.box.send(dossier, candidacy)
    const unsent = await newApplicant(side, 'a-only-begun', new Uint8Array(32))
    await play(before.box, unsent.candidacy, unsent.leg, unsent.visit, 4)
    await before.box.entropy()
    await before.box.close(side.job, side.key)
    await before.stop()

    const count = (): unknown => rows('time.db', "SELECT (SELECT count(*) FROM jobs) AS jobs, (SELECT count(*) FROM applications) AS applications, (SELECT count(*) > 0 FROM beats) AS beats, (SELECT count(*) FROM given_out) AS numbers")[0]
    const closedBefore = (days: number): void => {
      const db = new DatabaseSync(join(folder, 'time.db'))
      db.prepare('UPDATE jobs SET closed = ?').run(Date.now() - days * 86_400_000)
      db.prepare('UPDATE given_out SET on_time = on_time - ?').run(23 * 3_600_000)
      db.close()
    }
    expect(count()).toEqual({ jobs: 1, applications: 2, beats: 1, numbers: 1 })
    closedBefore(182)
    const later = await open('time.db')
    expect((await later.box.collect(side.job, side.key, new Set())).arrived).toEqual([dossier])
    await later.stop()
    // What somebody began and never sent goes as soon as the job is closed. Numbers nobody used stay for one day.
    expect(count()).toEqual({ jobs: 1, applications: 1, beats: 1, numbers: 1 })
    closedBefore(184)
    await (await open('time.db')).stop()
    expect(count()).toEqual({ jobs: 0, applications: 0, beats: 0, numbers: 0 })
    expect(holds('time.db', 'a-six-months')).toBe(false)
  })

  it('deletes a job nobody ever closed as well, counted from the day it promised its answers', async () => {
    const side = await newHouse('forgotten')
    const job = { ...side.job, pledge: { ...side.job.pledge, closesOn: '2021-02-14', readingOn: '2021-02-15', answersBy: '2021-03-05' } }
    const { box, stop } = await open('forgotten.db')
    await box.publish(side.house, job, side.key)
    expect(await box.jobs()).toHaveLength(1)
    await stop()
    const again = await open('forgotten.db')
    expect(await again.box.jobs()).toEqual([])
    await again.stop()
  })

  it('says so when its disk is full, and keeps what it has', async () => {
    const side = await newHouse('full-disk')
    const { box, stop } = await open('full.db', { MEGABYTES: '1' })
    await box.publish(side.house, side.job, side.key)
    const said: string[] = []
    for (let i = 0; i < 6; i++) {
      const { candidacy, dossier } = await newApplicant(side, `a-full-disk-${i}`, new Uint8Array(32))
      said.push(await refusal(box.send(swollen(dossier, 60_000), candidacy)))
    }
    expect(said.at(-1)).toBe('The mailbox is full. Save a file and send it, and tell whoever runs the mailbox.')
    const kept = said.filter((s) => s === 'nothing was refused').length
    expect(kept).toBeGreaterThan(0)
    expect((await box.collect(side.job, side.key, new Set())).arrived).toHaveLength(kept)
    await stop()
  })

  it.runIf(ASKS_FIRST)('closes tidily: one file with everything in it, which nobody else on the machine can read', async () => {
    const { box, stop } = await open('tidy.db')
    const side = await newHouse('tidy')
    await box.publish(side.house, side.job, side.key)
    expect(await stop()).toBe(0)
    expect(readdirSync(folder).filter((name) => name.startsWith('tidy.db'))).toEqual(['tidy.db'])
    expect(statSync(join(folder, 'tidy.db')).mode & 0o077).toBe(0)
    expect(rows('tidy.db', 'SELECT id FROM jobs')).toEqual([{ id: side.job.id }])
  })

  it('explains itself when it cannot start', async () => {
    const first = await open('one.db')
    // One line that says what to change, and nothing for programmers around it.
    await expect(open('two.db', { PORT: new URL(first.url).port })).rejects.toThrow(/^It did not start: The mailbox could not open: .+\n$/)
    await expect(open('two.db', { KEEP_DAYS: 'half a year' })).rejects.toThrow(/^It did not start: KEEP_DAYS has to be a number, and it is "half a year"\.\n$/)
    await expect(open(join('no', 'such', 'folder.db'))).rejects.toThrow(/^It did not start: The mailbox cannot use the file .+\n$/)
    await first.stop()
  })
})

describe('whether a record grew while somebody looked', () => {
  /** The same question, asked for every action on its own. */
  function slowly(links: readonly string[], stamps: ReadonlyMap<string, Stamp>): boolean {
    let seen = 0
    for (let action = 1; action < links.length; action++) {
      const before = links.slice(0, action).findLastIndex((l) => stamps.has(l))
      const after = links.findIndex((l, i) => i >= action && stamps.has(l))
      const [from, to] = [stamps.get(links[before] ?? ''), stamps.get(links[after] ?? '')]
      if (!from || !to) continue
      const seconds = (to.first - from.last) / 1000
      if (seconds <= 120 && (after - before) / 4 <= seconds + 1) seen++
    }
    return links.length > 1 && seen / (links.length - 1) >= 0.9
  }

  it('comes out the same as asking about every single action', () => {
    const outcomes = { yes: 0, no: 0 }
    for (let i = 0; i < 4000; i++) {
      const rng = createRng(`beats-${i}`)
      const links = Array.from({ length: rng.int(1, 60) }, (_, n) => `link-${n}`)
      const stamps = new Map<string, Stamp>()
      let now = 0
      for (let at = 0; at < links.length; at += rng.int(1, 9)) {
        now += rng.pick([1, 5, 10, 30, 30, 30, 30, 119, 121]) * 1000
        const last = now + rng.pick([0, 0, 0, 40_000])
        // Now and then a beat gets lost, or they arrive in the wrong order.
        if (rng.next() < 0.9) stamps.set(links[at] ?? '', { first: now, last })
        now = rng.next() < 0.02 ? now - 60_000 : last
      }
      const answer = seenGrowing(links, stamps)
      expect(answer).toBe(slowly(links, stamps))
      outcomes[answer ? 'yes' : 'no']++
    }
    // Both happen often enough for the comparison to mean something.
    expect(Math.min(outcomes.yes, outcomes.no)).toBeGreaterThan(400)
  })

  it('is a clear yes for a normal visit, also with a lost connection, and a clear no for everything prepared', () => {
    const links = Array.from({ length: 121 }, (_, n) => `link-${n}`)
    const stamp = (at: number): Stamp => ({ first: at * 1000, last: at * 1000 })
    // Six minutes, a third of an action per second, a beat every thirty seconds.
    const normal = new Map(Array.from({ length: 13 }, (_, i) => [`link-${i * 10}`, stamp(i * 30)] as const))
    expect(seenGrowing(links, normal)).toBe(true)
    const gap = new Map([...normal].filter(([link]) => !['link-40', 'link-50', 'link-60'].includes(link)))
    expect(seenGrowing(links, gap)).toBe(true)
    const outage = new Map([...normal].filter(([link]) => !['link-40', 'link-50', 'link-60', 'link-70'].includes(link)))
    expect(seenGrowing(links, outage)).toBe(false)
    expect(seenGrowing(links, new Map([['link-0', stamp(0)], ['link-120', stamp(20)]]))).toBe(false)
    expect(seenGrowing(links, new Map([['link-120', stamp(20)]]))).toBe(false)
    expect(seenGrowing(links, new Map())).toBe(false)
    expect(seenGrowing(['link-0'], new Map([['link-0', stamp(0)]]))).toBe(false)
    expect(seenGrowing([], new Map())).toBe(false)
  })
})

/** An application with a very long record that cannot be squeezed. */
function swollen(dossier: Dossier, actions: number): Dossier {
  const rng = createRng('noise')
  return { ...dossier, proof: dossier.proof.map((p) => ({ ...p, actions: Array.from({ length: actions }, (_, i) => [i, rng.int(0, 99_999_999)]) })) }
}

/** Whether these bytes are anywhere in the files of a mailbox, also in the parts it no longer uses. The third file, -shm, only holds page numbers. */
function holds(file: string, what: string | Uint8Array): boolean {
  return [file, `${file}-wal`].some((name) => existsSync(join(folder, name)) && readFileSync(join(folder, name)).includes(what))
}

function rows(file: string, sql: string): unknown[] {
  const db = new DatabaseSync(join(folder, file), { readOnly: true })
  try {
    return db.prepare(sql).all().map((row) => ({ ...row }))
  } finally {
    db.close()
  }
}
