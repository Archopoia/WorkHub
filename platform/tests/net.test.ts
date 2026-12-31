import { createDecipheriv, createHash, createHmac, createPrivateKey, createPublicKey, diffieHellman, hkdfSync, verify } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRng, hashString } from '@/core/rng'
import { composeDossier } from '@/hiring/dossier'
import { House, Job, type Reply } from '@/hiring/model'
import type { Lang, Text } from '@/i18n/text'
import { Refusal } from '@/journey/refusal'
import { fromBase64, toBase64 } from '@/net/base64'
import { Chain } from '@/net/chain'
import { KNOWN } from '@/net/known'
import { jobCode, jobLink, readJobCode, SAFE_LINK } from '@/net/links'
import { Mailbox } from '@/net/mailbox'
import { jobFile, openDossier, openReply, readFile, sealDossier, sealedFile, sealReply } from '@/net/parcels'
import { makeKeys, seal, sign, unseal } from '@/net/seal'
import { squeeze, unsqueeze } from '@/net/squeeze'
import { exampleOffers } from '@/store/examples'
import { applying, cisternVisit, dairy, milkRound, pumpRoom } from './fixtures/dairy'
import { PLACES } from './fixtures/places'

const bytes = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text)
const NOW = '2027-02-10T16:20:00.000Z'

/** What a person reads when something is refused. Anything else that is thrown is a mistake of ours. */
async function refusal(work: () => unknown): Promise<Text> {
  try {
    await work()
  } catch (error) {
    if (error instanceof Refusal) return error.text
    throw error
  }
  throw new Error('nothing was refused')
}

describe('bytes as letters', () => {
  it('come back the same, and look the way Node writes them', () => {
    const rng = createRng('letters')
    for (let n = 0; n < 70; n++) {
      const some = Uint8Array.from({ length: n }, () => rng.int(0, 255))
      expect(toBase64(some)).toBe(Buffer.from(some).toString('base64url'))
      expect(fromBase64(toBase64(some))).toEqual(some)
    }
    const many = Uint8Array.from({ length: 100_000 }, () => rng.int(0, 255))
    expect(fromBase64(toBase64(many))).toEqual(many)
    for (const wrong of ['a', 'abc=', 'ab+d', 'ab c', 'é123']) expect(fromBase64(wrong)).toBeNull()
  })
})

describe('sealing', () => {
  it('opens with the key it was made for, and looks different every time', async () => {
    const { publicKey, privateKey } = await makeKeys()
    expect(publicKey).toMatch(/^B[\w-]{86}$/)
    for (const text of ['', 'x', 'Awa Diallo '.repeat(5000)]) {
      const [one, two] = [await seal(bytes(text), publicKey), await seal(bytes(text), publicKey)]
      expect(new TextDecoder().decode(await unseal(one, privateKey))).toBe(text)
      expect(one.length).toBe(bytes(text).length + 65 + 16)
      expect(Buffer.compare(one.subarray(0, 65), two.subarray(0, 65))).not.toBe(0)
      expect(Buffer.from(one).includes('Awa Diallo')).toBe(false)
    }
  })

  it('is what its description says, as another program finds when it follows it step by step', async () => {
    const { publicKey, privateKey } = await makeKeys()
    const closed = await seal(bytes('The pump leaks.'), publicKey)
    const own = createPrivateKey({ key: { ...privateKey }, format: 'jwk' })
    const [x, y] = [closed.subarray(1, 33), closed.subarray(33, 65)].map((half) => Buffer.from(half).toString('base64url'))
    const shared = diffieHellman({ privateKey: own, publicKey: createPublicKey({ key: { kty: 'EC', crv: 'P-256', x, y }, format: 'jwk' }) })
    const context = Buffer.concat([Buffer.from('workhub envelope'), closed.subarray(0, 65), Buffer.from(publicKey, 'base64url')])
    const secret = Buffer.from(hkdfSync('sha256', shared, new Uint8Array(0), context, 44))
    const open = createDecipheriv('aes-256-gcm', secret.subarray(0, 32), secret.subarray(32))
    open.setAuthTag(closed.subarray(-16))
    expect(Buffer.concat([open.update(closed.subarray(65, -16)), open.final()]).toString()).toBe('The pump leaks.')
  })

  it('refuses whatever was touched, cut or meant for somebody else, with one clear sentence', async () => {
    const { publicKey, privateKey } = await makeKeys()
    const closed = await seal(bytes('Tuesday, at nine.'), publicKey)
    const said = await refusal(async () => unseal(closed, (await makeKeys()).privateKey))
    expect(said.en).toContain('cannot be opened')
    expect(said.fr).toContain('Impossible d’ouvrir')
    for (let i = 0; i < closed.length; i++) {
      const touched = closed.slice()
      touched[i] = (touched[i] ?? 0) ^ (1 << i % 8)
      expect(await refusal(() => unseal(touched, privateKey)), `byte ${i}`).toEqual(said)
      expect(await refusal(() => unseal(closed.slice(0, i), privateKey)), `cut at ${i}`).toEqual(said)
    }
    expect(await refusal(() => seal(bytes('x'), 'not-a-key'))).toMatchObject({ en: expect.stringContaining('key of the receiver') })
    expect(await refusal(() => seal(bytes('x'), dairy.key ?? ''))).toMatchObject({ en: expect.stringContaining('key of the receiver') })
  })

  it('says what to do on a page without https', async () => {
    vi.stubGlobal('crypto', {})
    try {
      expect((await refusal(() => makeKeys())).en).toContain('https')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('signs with the same key, in a way others can check', async () => {
    const { publicKey, privateKey } = await makeKeys()
    const signature = Buffer.from(await sign('jobs/j-1', privateKey), 'base64url')
    const point = Buffer.from(publicKey, 'base64url')
    const key = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') }, format: 'jwk' })
    expect(verify('sha256', Buffer.from('jobs/j-1'), { key, dsaEncoding: 'ieee-p1363' }, signature)).toBe(true)
    expect(verify('sha256', Buffer.from('jobs/j-2'), { key, dsaEncoding: 'ieee-p1363' }, signature)).toBe(false)
  })
})

const orchard = `UZmzw43bSY7CMBQE0Ku0eh9kZ6AJm-5Vs2IQcAFAIBACxMyGu1PlITbEIewCQRDknyfnu1zGNT3lt3W8-dlPkqmDtsdeDEJWyN30IaTB09BrZbUyGgVtnY_UPF
Q_KDmkvhFqRQL9yvnfChoeG8aCZ6aQSPsa7nh7WYeA6x9WkOYRQ07HhnXH50vf68omfVjgxMIv2ZTPkuU1u7S2cs0LDDk1YMqWNVChlf9fX815MiZrCowenWkm
PCpZ45sS8KNr9iV4v9nXmXzHCWK2vAhHCtK4Kinu09JDm9rnRb0uE_PPxC2WhVBrHKARmhEMkrIviGHkW0O2teoMcsVc2IKRVXG58_bA7s2Ci012FwKmBXN-d6
VWvj0-O2_lEHEk0xAfPJGFDBFJJHiiFhJXpsaTDkobnwiqMkXhVnDCRxyusBc8oAYLHj4UQcpKEWRrLPK2jNtpGhahDmzEyLiaoJKsejeFSqshQfkLtu_3Bw`

/** The same as somebody writes it who only speaks one of the two languages. */
function spokenIn(lang: Lang, value: unknown): unknown {
  if (Array.isArray(value)) return value.map((v) => spokenIn(lang, v))
  if (typeof value !== 'object' || value === null) return value
  return 'en' in value && 'fr' in value ? value[lang] : Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, spokenIn(lang, inner)]))
}

/** A link whose signs are all in order, whatever is inside. */
function forged(value: unknown): string {
  const content = squeeze(value, KNOWN)
  const n = hashString(String.fromCharCode(...content))
  return toBase64(Uint8Array.of(n >>> 24, n >>> 16, n >>> 8, n, ...content))
}

describe('a job in a link', () => {
  const base = 'https://workhub.example/play/'
  const code = jobCode(dairy, milkRound)

  it('arrives whole, except for how the written answers are rated', () => {
    const { house, job } = readJobCode(code)
    expect(house).toEqual(dairy)
    const { questions, ...rest } = job
    const { questions: written, ...original } = milkRound
    expect(rest).toEqual(original)
    expect(questions.map(({ id, ask }) => ({ id, ask }))).toEqual(written.map(({ id, ask }) => ({ id, ask })))
    // Whoever takes the link apart by hand does not find it either.
    const inside = inflateRawSync(Buffer.from(code, 'base64url').subarray(4), { dictionary: Buffer.from(KNOWN) }).toString()
    expect(inside).toContain('Maude Corminboeuf')
    for (const { anchors } of written) for (const wished of Object.values(anchors)) expect(inside).not.toContain(wished)
    expect(new Set(questions.flatMap((q) => Object.values(q.anchors)))).toEqual(new Set([{ en: 'Kept by the House.', fr: 'Gardé par la Maison.' }]))
  })

  it('stands behind the # of any address, whatever stood there before', () => {
    expect(jobLink(dairy, milkRound, base)).toBe(`${base}#/q/${code}`)
    expect(jobLink(dairy, milkRound, `${base}index.html?lang=fr#/house/job/x`)).toBe(`${base}index.html?lang=fr#/q/${code}`)
    expect(code).toMatch(/^[\w-]+$/)
  })

  it('is short enough for any mail program when a job is written in one language, and fits into a file when it is written in two', () => {
    expect(jobLink(dairy, milkRound, base).length).toBe(1343)
    // Complete jobs of many trades, by somebody who did not have links in mind.
    const offers = exampleOffers(PLACES, NOW).map(({ house, job }) => ({ house: { ...house, key: dairy.key }, job }))
    const lengths = (['en', 'fr'] as const).flatMap((lang) => offers.map(({ house, job }) => jobLink(House.parse(spokenIn(lang, house)), Job.parse(spokenIn(lang, job)), base).length))
    expect(lengths.filter((n) => n > SAFE_LINK).length / lengths.length).toBeLessThan(0.1)
    for (const { house, job } of offers) {
      expect(jobLink(house, job, base).length).toBeGreaterThan(SAFE_LINK)
      expect(readJobCode(jobCode(house, job)).job.needs).toEqual(job.needs)
      expect(readFile(jobFile(house, job).text)).toMatchObject({ kind: 'job', house, job: { title: job.title, needs: job.needs } })
    }
  })

  it('survives what mail programs do to it', () => {
    const wrapped = code.replace(/(.{76})/g, '$1=\r\n')
    for (const sent of [wrapped, code.replace(/(.{60})/g, '$1\n> '), ` ${code}.`, `<${code}>`, `${code}?utm_source=mail&fbclid=abc`, `${code}#top`, `${code}&x=1`]) expect(readJobCode(sent).job.id).toBe(milkRound.id)
  })

  it('never gives a wrong job when a part is missing or changed, and says which of the two it is', async () => {
    const cut = await refusal(() => readJobCode(code.slice(0, 500)))
    const changed = await refusal(() => readJobCode(`${code.slice(0, 500)}${code[500] === 'A' ? 'B' : 'A'}${code.slice(501)}`))
    expect(cut.en).toContain('not complete')
    expect(cut.fr).toContain('n’est pas complet')
    expect(changed.en).toContain('changed on the way')
    expect(changed.fr).toContain('illisible')
    for (let i = 0; i < code.length; i++) expect(await refusal(() => readJobCode(code.slice(0, i))), `cut at ${i}`).toEqual(cut)
    const rng = createRng('signs')
    for (let i = 0; i < code.length; i += rng.int(1, 5)) {
      const other = rng.pick([...'ABCDwxyz0189-_'].filter((c) => c !== code[i]))
      const said = await refusal(() => readJobCode(code.slice(0, i) + other + code.slice(i + 1))).catch(() => null)
      // The very last sign holds a few bits nobody reads; everywhere else a change is noticed.
      if (i < code.length - 1) expect([cut, changed], `sign ${i}`).toContainEqual(said)
    }
    for (const nonsense of ['', 'hello', 'j-9c3hw5v8n1ke', '%%%', 'x'.repeat(20_000)]) expect([cut, changed]).toContainEqual(await refusal(() => readJobCode(nonsense)))
  })

  it('refuses a job that does not fit, instead of showing half of it', async () => {
    for (const value of [null, 7, {}, { house: dairy }, { house: dairy, job: { ...milkRound, level: 9 } }, { house: { ...dairy, contact: { name: 'A B', email: 'nobody' } }, job: milkRound }]) expect((await refusal(() => readJobCode(forged(value)))).en).toContain('cannot show')
    expect(readJobCode(forged({ house: dairy, job: milkRound })).job.id).toBe(milkRound.id)
  })

  it('still reads a link that was sent long ago', () => {
    // If this ever breaks, links in people’s mail have stopped working. Change the format back, not this test.
    // One link only touches a few of the sentences that need not travel, so all of them are held to the last sign.
    expect(createHash('sha256').update(KNOWN).digest('hex')).toBe('501d996d9a828611bc8dc6228ea98bd8e591da4f49ceeb92a3f21b918be0f449')
    const { house, job } = readJobCode(orchard)
    expect(house).toMatchObject({ name: 'Nine Wells Orchard', privacy: null, key: null, example: true })
    expect(job).toMatchObject({ title: 'Picker', start: null, needs: [{ facet: 'precision', task: 'Leaving unripe fruit on the tree.' }], quest: { story: 'bell', stops: [{ station: 'aqueduct', band: 1 }] } })
  })

  it('stops early when a stranger’s link unfolds into far too much', async () => {
    const bomb = deflateRawSync(Buffer.alloc(100_000_000))
    expect(bomb.length).toBeLessThan(100_000)
    const before = performance.now()
    expect(unsqueeze(bomb, 200_000)).toBe('changed')
    expect(performance.now() - before).toBeLessThan(1000)
    // The same behind a link: it is given up, not unfolded and then found to be no job.
    const blank = forged(' '.repeat(5_000_000))
    expect(blank.length).toBeLessThan(16_000)
    expect((await refusal(() => readJobCode(blank))).en).toContain('changed on the way')
    const endless = { ...milkRound, unseen: Array.from({ length: 8 }, (_, i) => Array.from({ length: 700 }, (_, n) => createRng(`${i}/${n}`).int(0, 999_999)).join(' ').slice(0, 3999)) }
    expect((await refusal(() => jobCode(dairy, endless))).en).toContain('too long')
  })
})

describe('files people send each other', () => {
  const cistern = cisternVisit('v-cistern00001')

  it('carries an application to its House and an answer back, readable for nobody in between', async () => {
    const [house, person] = [await makeKeys(), await makeKeys()]
    const candidacy = applying(pumpRoom, [cistern], { house: { ...dairy, key: house.publicKey }, keys: { publicKey: person.publicKey, privateKey: { ...person.privateKey } } })
    const dossier = composeDossier(candidacy, [cistern], NOW)

    const file = sealedFile('dossier', dossier, await sealDossier(dossier, candidacy.house))
    expect(file.name).toBe('workhub-dossier-a-milkround001.json')
    for (const secret of ['Awa', 'example.org', 'pump', 'cistern', person.publicKey]) expect(file.text).not.toContain(secret)
    // Whoever opens it in a text editor learns what it is, in both languages.
    expect(JSON.parse(file.text)).toMatchObject({ workhub: 'dossier', note: { en: expect.stringContaining('Only the House'), fr: expect.stringContaining('Seule la Maison') }, job: pumpRoom.id })
    const there = readFile(file.text)
    if (there.kind !== 'dossier') throw new Error(there.kind)
    expect(await openDossier(there.sealed, pumpRoom, house.privateKey)).toEqual(dossier)

    const reply: Reply = { application: dossier.application, house: dairy.id, job: pumpRoom.id, kind: 'invited', on: NOW, words: 'Venez voir la salle des pompes.', meeting: null, quest: null, reviewUntil: null }
    const back = readFile(sealedFile('reply', reply, await sealReply(reply, person.publicKey)).text)
    if (back.kind !== 'reply') throw new Error(back.kind)
    expect(await openReply(back.sealed, candidacy)).toEqual(reply)

    // Each of them says it when it lands in the wrong place.
    expect((await refusal(() => openDossier(there.sealed, milkRound, house.privateKey))).en).toBe('This application is for another job.')
    expect((await refusal(() => openReply(back.sealed, { ...candidacy, id: 'a-another00001' }))).en).toBe('This answer belongs to another application.')
    expect((await refusal(() => openReply(back.sealed, { ...candidacy, keys: null }))).en).toBe('This answer belongs to another application.')
    expect((await refusal(() => openDossier(there.sealed, pumpRoom, person.privateKey))).en).toContain('cannot be opened')
    expect((await refusal(() => openDossier(back.sealed, pumpRoom, person.privateKey))).en).toContain('cannot be read')
  })

  it('says so when a House has no key yet', async () => {
    const dossier = composeDossier(applying(pumpRoom, [cistern]), [cistern], NOW)
    expect((await refusal(() => sealDossier(dossier, { ...dairy, key: null }))).fr).toContain('pas de clé')
  })

  it('recognises what is not one of our files, or only a part of one', async () => {
    const { text } = jobFile(dairy, milkRound)
    expect(readFile(text)).toMatchObject({ kind: 'job', house: dairy })
    const other = await refusal(() => readFile('hello'))
    expect(other.en).toContain('not a file from WorkHub')
    for (const wrong of ['', '{}', '[]', 'null', text.slice(0, -20), '{"workhub":"dossier"}', JSON.stringify({ ...JSON.parse(text), workhub: 'dossier', application: 'a-milkround001', content: 'not base64!' })]) expect(await refusal(() => readFile(wrong))).toEqual(other)
  })
})

describe('the fingerprints of a record that grows', () => {
  const visit = cisternVisit('v-cistern00001')
  const leg = { station: visit.station, deal: visit.deal }
  const actions = visit.actions.map(([, a]) => a)

  it('are the same whether a record is followed step by step or all at once, before or after it has travelled', async () => {
    const live = await Chain.start('the-reply-key', 'a-milkround001', leg)
    expect(live.links).toHaveLength(1)
    for (const n of [0, 1, 1, 5, 17, actions.length]) expect(await live.follow(actions.slice(0, n))).toBe(live.links[n])
    const later = await Chain.start('the-reply-key', 'a-milkround001', JSON.parse(JSON.stringify(leg)))
    await later.follow(JSON.parse(JSON.stringify(actions)))
    expect(later.links).toEqual(live.links)
    expect(new Set(live.links).size).toBe(actions.length + 1)
  })

  it('can be worked out by anybody who has the key, from the description alone', async () => {
    const chain = await Chain.start('the-reply-key', 'a-milkround001', leg)
    await chain.follow(actions)
    let last = ''
    for (const [i, what] of [['a-milkround001', 'cistern', leg.deal.seed, leg.deal.band, leg.deal.family], ...actions].entries()) {
      last = createHmac('sha256', 'the-reply-key').update(last + JSON.stringify(what)).digest('base64url')
      expect(chain.links[i]).toBe(last)
    }
  })

  it('part ways at the first thing that differs and never meet again', async () => {
    const links = async (key: string, application: string, change: (all: unknown[]) => unknown[], seed = leg.deal.seed): Promise<string[]> => {
      const chain = await Chain.start(key, application, { ...leg, deal: { ...leg.deal, seed } })
      await chain.follow(change([...actions]))
      return chain.links
    }
    const honest = await links('k', 'a-1', (all) => all)
    const shared = (other: readonly string[]): number => other.filter((l) => honest.includes(l)).length
    expect(shared(await links('k', 'a-1', (all) => all.with(9, { forged: true })))).toBe(10)
    expect(shared(await links('k', 'a-1', (all) => all.toSpliced(9, 1)))).toBe(10)
    expect(shared(await links('other', 'a-1', (all) => all))).toBe(0)
    expect(shared(await links('k', 'a-2', (all) => all))).toBe(0)
    expect(shared(await links('k', 'a-1', (all) => all, 1))).toBe(0)
  })
})

describe('without a mailbox', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('everything keeps still and nothing is asked for', async () => {
    const asked = vi.fn()
    vi.stubGlobal('fetch', asked)
    const { privateKey, publicKey } = await makeKeys()
    const box = new Mailbox()
    const visit = cisternVisit('v-cistern00001')
    const candidacy = applying(pumpRoom, [visit], { keys: { publicKey, privateKey: { ...privateKey } } })
    const dossier = composeDossier(candidacy, [visit], NOW)
    expect(box.here).toBe(false)
    expect(await box.jobs()).toEqual([])
    expect(await box.job(pumpRoom.id)).toBeNull()
    expect(await box.publish(dairy, pumpRoom, privateKey)).toBe(false)
    expect(await box.close(pumpRoom, privateKey)).toBe(false)
    expect(await box.collect(pumpRoom, privateKey, new Set())).toEqual({ arrived: [], withdrawn: [], unreadable: [], more: false })
    expect(await box.watched(dossier, pumpRoom, privateKey)).toEqual([{ station: 'cistern', watched: false }])
    expect(await box.entropy()).toBeNull()
    expect(await box.begin(candidacy, new Uint8Array(32))).toBe(false)
    await box.watch(candidacy, { station: visit.station, deal: visit.deal }, () => [])()
    expect(await box.send(dossier, candidacy)).toBe(false)
    expect(await box.replies(candidacy)).toEqual({ arrived: [], unreadable: 0 })
    expect(await box.withdraw(candidacy)).toBe(false)
    expect(asked).not.toHaveBeenCalled()
  })

  it('is found by the line that only the server writes into the page', () => {
    const page = (content: string | null): unknown => ({ baseURI: 'https://example.org/work/', querySelector: (what: string) => (what === 'meta[name="workhub-mailbox"]' && content ? { getAttribute: () => content } : null) })
    vi.stubGlobal('document', page(null))
    expect(new Mailbox().here).toBe(false)
    vi.stubGlobal('document', page('api/'))
    expect(new Mailbox().here).toBe(true)
  })

  it('says in a sentence when a mailbox is there and does not answer', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('no network')))
    const box = new Mailbox('https://example.org/api/')
    expect((await refusal(() => box.jobs())).en).toBe('The mailbox does not answer. Nothing is lost. Try again in a while.')
    // Beats stay silent even then: whoever plays is never disturbed by them.
    const { privateKey, publicKey } = await makeKeys()
    const candidacy = applying(pumpRoom, [], { keys: { publicKey, privateKey: { ...privateKey } } })
    await box.watch(candidacy, { station: 'cistern', deal: { seed: 1, band: 2, family: 0, free: false } }, () => [])()
  })
})
