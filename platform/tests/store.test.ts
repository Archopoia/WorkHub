import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { strFromU8, unzipSync, zipSync } from 'fflate'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { letterTo, withdraw } from '@/hiring/desk'
import { composeDossier } from '@/hiring/dossier'
import type { Application, Decision, Desk, DeskEntry, House, Job, Reply } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import { settleStop, write } from '@/journey/candidacy'
import { newJourney } from '@/journey/journey'
import { candidacyOf } from '@/journey/ledger'
import type { Candidacy, Journey } from '@/journey/model'
import { NOTICE_EDITION, noticeFor } from '@/journey/notice'
import { Refusal } from '@/journey/refusal'
import { readJobCode } from '@/net/links'
import { Mailbox } from '@/net/mailbox'
import { jobFile, openDossier, sealDossier } from '@/net/parcels'
import { makeKeys } from '@/net/seal'
import { catalogue } from '@/quests/catalogue'
import { collectApplications, fetchAnswers, openFile } from '@/store/arrivals'
import { asideFile, dropAside } from '@/store/aside'
import { houseFile, journeyFile, readBackup, restore } from '@/store/backup'
import { makeBoardStore } from '@/store/board'
import { SHELVES, WindowShelf, type ShelfName } from '@/store/db'
import type { Device } from '@/store/device'
import { exampleOffers, type Offer } from '@/store/examples'
import { beyondReach, forgetEverything } from '@/store/forget'
import { makeHouseStore } from '@/store/house'
import type { Household } from '@/store/houseShape'
import { makeJourneyStore } from '@/store/journey'
import { keep, nth, type Keeper, type Shape } from '@/store/keep'
import { keepingStore } from '@/store/keeping'
import { keyRing } from '@/store/keys'
import { letGo } from '@/store/letGo'
import { applicationFile, putOnline, sendAnswer, sendApplication, shareProgress, startApplication, takeBack, takeOffline, type Delivery } from '@/store/post'
import { applying, cisternVisit, dairy, pumpRoom } from './fixtures/dairy'

/* ─── the shelf and the keeper, with the smallest thing worth keeping ─── */

interface Notebook {
  title: string
  pages: ReadonlyArray<{ text: string }>
}

const Page = z.object({ text: z.string() })

const notebook: Shape<Notebook> = {
  nothing: { title: '', pages: [] },
  split: ({ title, pages }) => new Map<string, unknown>([...(title ? [['title', title] as const] : []), ...pages.map((p, i) => [nth('pages', i), p] as const)]),
  join: (read) => ({ title: read.one('title', z.string()) ?? '', pages: read.all('pages', Page) }),
  tell: (key) => ({ en: `Lost: ${key}`, fr: `Perdu : ${key}` }),
}

/** Remembers what is written, and can be told to be full or to refuse to be cleared. */
class WatchedShelf extends WindowShelf {
  written: Array<Map<string, unknown>> = []
  full = false
  stuck = false
  override async write(changes: ReadonlyMap<string, unknown>, turn: number): Promise<number | null> {
    if (this.full) throw new DOMException('no room', 'QuotaExceededError')
    const next = await super.write(changes, turn)
    if (next !== null) this.written.push(new Map(changes))
    return next
  }
  override async clear(): Promise<void> {
    if (this.stuck) throw new DOMException('not now', 'InvalidStateError')
    await super.clear()
  }
}

const addPage = (text: string) => (n: Notebook): Notebook => ({ ...n, pages: [...n.pages, { text }] })
const texts = (n: Notebook): string[] => n.pages.map((p) => p.text)

/** One open window with a notebook in it. */
function openAt<S extends WindowShelf>(shelf: S): { shelf: S; keeper: Keeper<Notebook>; now: () => Notebook } {
  let shown = notebook.nothing
  const keeper = keep('journey', shelf, notebook, (value) => {
    shown = value
  })
  return { shelf, keeper, now: () => shown }
}

const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 20))

beforeEach(() => keepingStore.setState({ kept: 'device', trouble: null, aside: [] }))
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('what is kept', () => {
  const start = () => openAt(new WatchedShelf())

  it('shows a change at once and has it on the shelf afterwards', async () => {
    const { shelf, keeper, now } = start()
    await keeper.load()
    const kept = keeper.change(addPage('one'))
    expect(texts(now())).toEqual(['one'])
    await kept
    expect((await shelf.read()).records.get('pages/000000')).toEqual({ text: 'one' })
    const again = openAt(shelf.beside())
    await again.keeper.load()
    expect(texts(again.now())).toEqual(['one'])
  })

  it('writes only what changed, and changes of one moment together', async () => {
    const { shelf, keeper } = start()
    await keeper.load()
    await Promise.all([keeper.change(addPage('one')), keeper.change(addPage('two')), keeper.change(addPage('three'))])
    expect(shelf.written).toHaveLength(1)
    await keeper.change((n) => ({ ...n, pages: n.pages.map((p, i) => (i === 1 ? { text: 'TWO' } : p)) }))
    expect([...(shelf.written.at(-1) ?? [])]).toEqual([['pages/000001', { text: 'TWO' }]])
    await keeper.change((n) => ({ ...n, pages: n.pages.slice(0, 2) }))
    expect([...(shelf.written.at(-1) ?? [])]).toEqual([['pages/000002', undefined]])
  })

  it('keeps the order of many changes, also those made before anything was read', async () => {
    const { shelf, keeper, now } = start()
    const wanted = Array.from({ length: 60 }, (_, i) => `page ${i}`)
    const all = wanted.map(async (text, i) => {
      if (i % 7 === 3) await new Promise((done) => setTimeout(done, 0))
      return i % 7 === 3 ? undefined : keeper.change(addPage(text))
    })
    await Promise.all(all)
    expect(texts(now())).toEqual(wanted.filter((_, i) => i % 7 !== 3))
    const again = openAt(shelf.beside())
    await again.keeper.load()
    expect(texts(again.now())).toEqual(texts(now()))
  })

  it('changes nothing when a step throws', async () => {
    const { shelf, keeper, now } = start()
    await keeper.change(addPage('one'))
    await expect(keeper.change(() => { throw new Error('no') })).rejects.toThrow('no')
    await keeper.change(addPage('two'))
    expect(texts(now())).toEqual(['one', 'two'])
    expect(shelf.written).toHaveLength(2)
  })
})

describe('two windows', () => {
  const windows = async () => {
    const shelf = new WatchedShelf()
    const [a, b] = [openAt(shelf), openAt(shelf.beside())]
    await Promise.all([a.keeper.load(), b.keeper.load()])
    return { a, b }
  }

  it('show the same after either has written', async () => {
    const { a, b } = await windows()
    await a.keeper.change(addPage('from a'))
    await settle()
    expect(b.now()).toEqual(a.now())
    await b.keeper.change(addPage('from b'))
    await settle()
    expect([a, b].map((w) => texts(w.now()))).toEqual([['from a', 'from b'], ['from a', 'from b']])
  })

  it('lose nothing when both write at the same moment', async () => {
    const { a, b } = await windows()
    const names = ['a', 'b'].flatMap((w) => Array.from({ length: 20 }, (_, i) => `${w}${i}`))
    await Promise.all(names.map((name) => (name.startsWith('a') ? a : b).keeper.change(addPage(name))))
    await settle()
    expect(a.now()).toEqual(b.now())
    expect(texts(a.now()).toSorted()).toEqual(names.toSorted())
    // Each window's own changes stay in the order in which they were made.
    for (const w of ['a', 'b']) expect(texts(a.now()).filter((t) => t.startsWith(w))).toEqual(names.filter((t) => t.startsWith(w)))
  })

  it('say so when a step no longer makes sense after what the other window did', async () => {
    const { a, b } = await windows()
    await a.keeper.change(addPage('only page'))
    await settle()
    const tearOut = (n: Notebook): Notebook => {
      if (n.pages.length === 0) throw new Error('nothing left to tear out')
      return { ...n, pages: n.pages.slice(1) }
    }
    await Promise.all([a.keeper.change(tearOut), b.keeper.change(tearOut)])
    await settle()
    expect([a, b].map((w) => w.now().pages.length)).toEqual([0, 0])
    expect(keepingStore.getState().trouble?.en).toContain('another window')
  })
})

describe('a damaged record', () => {
  it('is put aside with a sentence, and everything else opens', async () => {
    const shelf = new WatchedShelf()
    const pages = Array.from({ length: 5 }, (_, i) => [`pages/00000${i}`, i === 2 ? { txet: 'torn' } : { text: `page ${i}` }] as const)
    await shelf.write(new Map<string, unknown>([['title', 'mine'], ...pages]), 0)
    const { keeper, now } = openAt(shelf)
    await keeper.load()
    expect(now().title).toBe('mine')
    expect(texts(now())).toEqual(['page 0', 'page 1', 'page 3', 'page 4'])
    const { aside } = keepingStore.getState()
    expect(aside).toHaveLength(1)
    expect(aside[0]).toMatchObject({ says: { en: 'Lost: pages/000002' }, raw: { txet: 'torn' } })

    // It survives the next changes and the next visit, untouched and out of the way.
    await keeper.change(addPage('page 5'))
    keepingStore.setState({ aside: [] })
    const later = openAt(shelf.beside())
    await later.keeper.load()
    expect(texts(later.now())).toEqual(['page 0', 'page 1', 'page 3', 'page 4', 'page 5'])
    expect(keepingStore.getState().aside.map((a) => a.raw)).toEqual([{ txet: 'torn' }])

    // Once the person lets go of it, it is gone for good.
    await later.keeper.dropAside()
    expect(keepingStore.getState().aside).toEqual([])
    expect([...(await shelf.read()).records.keys()].filter((key) => !key.startsWith('pages/'))).toEqual(['title'])
  })
})

describe('a full device', () => {
  it('says so, keeps working, and catches up as soon as there is room', async () => {
    const { shelf, keeper, now } = openAt(new WatchedShelf())
    await keeper.load()
    shelf.full = true
    await keeper.change(addPage('one'))
    expect(keepingStore.getState().trouble?.en).toContain('could not be kept')
    expect(texts(now())).toEqual(['one'])
    shelf.full = false
    await keeper.change(addPage('two'))
    expect(keepingStore.getState().trouble).toBeNull()
    expect([...(await shelf.read()).records.values()]).toEqual(expect.arrayContaining([{ text: 'one' }, { text: 'two' }]))
  })
})

describe('deleting', () => {
  it('takes everything away in every window, also what was not written yet', async () => {
    const shelf = new WatchedShelf()
    const [a, b] = [openAt(shelf), openAt(shelf.beside())]
    await Promise.all([a.keeper.load(), b.keeper.load()])
    await a.keeper.change(addPage('written'))
    await settle()
    const late = a.keeper.change(addPage('on its way'))
    await Promise.all([a.keeper.forget(), late])
    await settle()
    expect([a, b].map((w) => w.now())).toEqual([notebook.nothing, notebook.nothing])
    expect((await shelf.read()).records.size).toBe(0)
    // Whatever is done afterwards begins anew, in either window.
    await b.keeper.change(addPage('afterwards'))
    await settle()
    expect(texts(a.now())).toEqual(['afterwards'])
  })

  it('says so when the browser does not allow it, and leaves everything as it was', async () => {
    const { shelf, keeper, now } = openAt(new WatchedShelf())
    await keeper.change(addPage('still here'))
    shelf.stuck = true
    await expect(keeper.forget()).rejects.toThrow('did not let us delete everything')
    expect(texts(now())).toEqual(['still here'])
    shelf.stuck = false
    await keeper.forget()
    expect(texts(now())).toEqual([])
  })
})

/* ─── a whole browser: journey, House, keys and board ─── */

/** What one browser keeps. Every window that is opened in it has stores of its own on the same shelves. */
class Browser {
  readonly shelves: Record<ShelfName, WatchedShelf> = { journey: new WatchedShelf(), house: new WatchedShelf(), board: new WatchedShelf(), keys: new WatchedShelf() }

  window(box: Mailbox = new Mailbox(null)): Device {
    const keys = keyRing(this.shelves.keys.beside())
    const houses = makeHouseStore(this.shelves.house.beside(), keys)
    return { journeys: makeJourneyStore(this.shelves.journey.beside()), houses, keys, board: makeBoardStore(this.shelves.board.beside(), houses, box), box }
  }

  /** Everything that lies in it, as one string to search in. */
  async everything(): Promise<string> {
    return JSON.stringify(await Promise.all(SHELVES.map(async (name) => [...(await this.shelves[name].read()).records])))
  }

  async records(name: ShelfName): Promise<Map<string, unknown>> {
    return (await this.shelves[name].read()).records
  }

  /** Spoils a record behind everybody's back. */
  async spoil(name: ShelfName, key: string, raw: unknown): Promise<void> {
    const { turn, records } = await this.shelves[name].read()
    expect([...records.keys()]).toContain(key)
    await this.shelves[name].write(new Map([[key, raw]]), turn)
  }
}

const without = (value: unknown, ...keys: string[]): unknown => Object.fromEntries(Object.entries(Object(value)).filter(([key]) => !keys.includes(key)))

const NOW = '2027-02-02T10:00:00.000Z'
const visits = [cisternVisit('v-first-visit', { seed: 1 }), cisternVisit('v-second-visit', { seed: 2 }), cisternVisit('v-third-visit', { seed: 3 }, { dose: 1 })]
const journey: Journey = {
  ...newJourney('2027-01-28T18:00:00.000Z'),
  visits,
  candidacies: [applying(pumpRoom, visits.slice(0, 1)), applying({ ...pumpRoom, id: 'j-another-job' }, visits.slice(1, 2), { id: 'a-another-one' })],
  notes: [{ on: NOW, text: { en: 'The turtles came first.', fr: 'Les tortues sont passées d’abord.' } }],
}

describe('a journey', () => {
  it('comes back from the shelf exactly as it was, and nothing is written before something was done', async () => {
    const browser = new Browser()
    const { journeys } = browser.window()
    await journeys.load()
    expect(journeys.getState()).toMatchObject({ journey: null, ready: true })
    expect((await browser.records('journey')).size).toBe(0)
    await journeys.change(() => journey)
    const later = browser.window()
    await later.journeys.load()
    expect(later.journeys.getState().journey).toEqual(journey)
  })

  it('begins by itself with the first thing that is done', async () => {
    const { journeys } = new Browser().window()
    await journeys.change((j) => ({ ...j, notes: journey.notes }))
    expect(journeys.getState().journey).toMatchObject({ visits: [], candidacies: [], notes: journey.notes, person: expect.stringMatching(/^p-/) })
  })

  it('loses nothing but the damaged part, and says what that was', async () => {
    const parts: Array<[key: string, spoil: (raw: unknown) => unknown, says: Text, keeps: (j: Journey) => unknown]> = [
      ['visits/000001', (raw) => without(raw, 'deal'), { en: 'The Cistern, 29 January 2027', fr: 'La Citerne, 29 janvier 2027' }, (j) => j.visits.map((v) => v.id)],
      ['candidacies/000000', (raw) => without(raw, 'road'), { en: 'to Laiterie du Vallon for “Responsable de la tournée du lait”', fr: 'chez Laiterie du Vallon pour « Responsable de la tournée du lait »' }, (j) => j.candidacies.map((c) => c.id)],
      ['about', () => 'torn', { en: 'first page of your journey', fr: 'première page de votre voyage' }, (j) => j.visits.length],
      ['belongings', () => ({ purse: 'empty' }), { en: 'Your pouch', fr: 'Votre bourse' }, (j) => j.belongings],
      ['research', () => ({ agreed: 'maybe' }), { en: 'counts as a no', fr: 'vaut un non' }, (j) => j.research.agreed],
    ]
    const kept: unknown[] = [['v-first-visit', 'v-third-visit'], ['a-another-one'], 3, newJourney(NOW).belongings, false]
    for (const [i, [key, spoil, says, keeps]] of parts.entries()) {
      keepingStore.setState({ aside: [] })
      const browser = new Browser()
      await browser.window().journeys.change(() => journey)
      await browser.spoil('journey', key, spoil((await browser.records('journey')).get(key)))
      const { journeys } = browser.window()
      await journeys.load()
      const found = journeys.getState().journey
      expect(found && keeps(found), key).toEqual(kept[i])
      const { aside } = keepingStore.getState()
      expect(aside.map((a) => a.says.en), key).toEqual([expect.stringContaining(says.en)])
      expect(aside[0]?.says.fr, key).toContain(says.fr)
    }
  })

  it('asks the browser once to keep it, after the first visit that was played to its end', async () => {
    const persist = vi.fn(async () => true)
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist } })
    const { journeys } = new Browser().window()
    await journeys.change((j) => ({ ...j, visits: visits.slice(0, 2) }))
    expect(persist).not.toHaveBeenCalled()
    await journeys.change((j) => ({ ...j, visits }))
    await journeys.change((j) => ({ ...j, visits: [...visits, cisternVisit('v-fourth-visit', {}, { dose: 1 })] }))
    expect(persist).toHaveBeenCalledTimes(1)
  })
})

/** Somebody who applied for the pump room, as they lie on the desk. */
function onDesk(id: string, name: string, more: Partial<Application> = {}): Application {
  const candidacy = applying(pumpRoom, visits.slice(0, 1), { id, person: { name, contact: `${id}@mail.example` } })
  return { dossier: composeDossier(candidacy, visits, NOW), receivedOn: NOW, step: 'received', answerRatings: [], interviewRatings: [], invitation: null, decision: null, review: null, ...more }
}

const anchors = { low: 'Weiss es nicht.', middle: 'Nennt eine Ursache.', high: 'Schliesst eine Ursache nach der anderen aus.' }
const desk: Desk = {
  job: pumpRoom,
  guide: { lockedOn: null, minutes: 45, questions: [{ id: 'cause-past', about: 'cause', kind: 'past', ask: 'Racontez une panne.', probe: null, anchors, weight: 1 }] },
  seed: 7,
  playing: [],
  applications: [onDesk('a-awa', 'Awa Diallo'), onDesk('a-bruno', 'Bruno Kessler'), onDesk('a-chloe', 'Chloé Amann')],
  stopped: [],
  log: [
    { on: NOW, by: 'Maude Corminboeuf', what: 'published', application: null, words: '' },
    { on: NOW, by: 'Maude Corminboeuf', what: 'received', application: 'a-awa', words: '' },
  ],
}
const ours: House = { ...dairy, key: null }
const household = { house: ours, members: [{ name: 'Maude Corminboeuf', role: 'Cheffe d’exploitation', trainedOn: NOW }], desks: [desk] }

describe('a House', () => {
  it('comes back with its desks exactly as it was, and has a key of its own', async () => {
    const browser = new Browser()
    const { houses, keys } = browser.window()
    await houses.change(() => household)
    const key = houses.getState().house?.key
    const later = browser.window()
    await later.houses.load()
    expect(later.houses.getState()).toEqual({ ...household, house: { ...ours, key }, ready: true })
    // The private half lies apart: no page that shows a House ever holds it.
    expect(await keys.get(key ?? '')).toMatchObject({ kty: 'EC', d: expect.any(String) })
    expect(JSON.stringify(houses.getState())).not.toContain('"d":')
    expect(JSON.stringify([...(await browser.records('house'))])).not.toContain('"d":')
  })

  it('has one key, also when two windows make it at the same moment, and holds its other half', async () => {
    const browser = new Browser()
    const [a, b] = [browser.window(), browser.window()]
    await Promise.all([a.houses.load(), b.houses.load()])
    await Promise.all([a, b].map(({ houses }) => houses.change((h) => ({ ...h, house: h.house ?? ours }))))
    await settle()
    const key = a.houses.getState().house?.key ?? ''
    expect(b.houses.getState().house?.key).toBe(key)
    const sealed = await sealDossier(onDesk('a-awa', 'Awa Diallo').dossier, { ...ours, key })
    const own = await b.keys.get(key)
    expect(own && (await openDossier(sealed, pumpRoom, own)).person.name).toBe('Awa Diallo')
  })

  it('writes one application and one line, and never the whole desk, when somebody rates an answer', async () => {
    const browser = new Browser()
    const { houses } = browser.window()
    await houses.change(() => household)
    const before = await browser.records('house')
    const result = await houses.step(pumpRoom.id, (d) => ({
      ok: true,
      value: {
        ...d,
        applications: d.applications.map((a, i) => (i === 1 ? { ...a, step: 'read' as const, answerRatings: [{ by: 'Maude Corminboeuf', question: 'q1', value: 4 as const, note: '', on: NOW }] } : a)),
        log: [...d.log, { on: NOW, by: 'Maude Corminboeuf', what: 'answer-rated' as const, application: 'a-bruno', words: '' }],
      },
    }))
    expect(result.ok).toBe(true)
    const after = await browser.records('house')
    expect([...after].filter(([key, raw]) => JSON.stringify(before.get(key)) !== JSON.stringify(raw)).map(([key]) => key).toSorted()).toEqual(['desks/000000/applications/000001', 'desks/000000/log/000002'])
  })

  it('changes nothing when a step is refused, and hands the reason on', async () => {
    const { houses } = new Browser().window()
    await houses.change(() => household)
    const before = houses.getState().desks
    const why = { en: 'Everybody gets an answer first.', fr: 'Tout le monde reçoit d’abord une réponse.' }
    expect(await houses.step(pumpRoom.id, () => ({ ok: false, why }))).toEqual({ ok: false, why })
    expect(houses.getState().desks).toEqual(before)
    const gone = await houses.step('j-somewhere-else', (d) => ({ ok: true, value: d }))
    expect(gone.ok ? '' : gone.why.en).toContain('not on this device')
  })

  it('tells who is still waiting for an answer when an application or a whole job is damaged', async () => {
    const browser = new Browser()
    await browser.window().houses.change(() => household)
    const records = await browser.records('house')
    await browser.spoil('house', 'desks/000000/applications/000001', without(records.get('desks/000000/applications/000001'), 'receivedOn'))
    const { houses } = browser.window()
    await houses.load()
    expect(houses.getState().desks[0]?.applications.map((a) => a.dossier.person.name)).toEqual(['Awa Diallo', 'Chloé Amann'])
    expect(keepingStore.getState().aside.map((a) => a.says.fr)).toEqual(['La candidature de Bruno Kessler est illisible. Cette personne attend toujours votre réponse : a-bruno@mail.example.'])

    // Without its job a desk cannot be shown. Every single application on it is still told, with its contact.
    const other = new Browser()
    await other.window().houses.change(() => household)
    await other.spoil('house', 'desks/000000/desk', { job: { title: 'Pumpenraum' } })
    keepingStore.setState({ aside: [] })
    const later = other.window()
    await later.houses.load()
    expect(later.houses.getState()).toMatchObject({ house: { name: ours.name }, members: household.members, desks: [] })
    const says = keepingStore.getState().aside.map((a) => a.says.en).join(' ')
    for (const words of ['“Pumpenraum”', 'a-awa@mail.example', 'a-bruno@mail.example', 'a-chloe@mail.example']) expect(says).toContain(words)
    // The file holds what the desk held, word for word.
    expect(String(asideFile(NOW).content)).toContain('J’appelle les deux fermes')
    await dropAside(later)
    expect(await other.everything()).not.toContain('a-bruno')
  })
})

/** A real job with days that lie around today, so that the board shows it. */
function openJob(id: string, daysAgo: number, more: Partial<Job> = {}): Job {
  const day = (n: number): string => new Date(Date.now() + n * 86_400_000).toISOString()
  return { ...pumpRoom, id, publishedOn: day(-daysAgo), pledge: { ...pumpRoom.pledge, closesOn: day(20).slice(0, 10), readingOn: day(22).slice(0, 10), answersBy: day(40).slice(0, 10) }, ...more }
}

describe('what a House has promised to delete', () => {
  const by = 'Maude Corminboeuf'
  const line = (what: DeskEntry['what'], application: string, on: string, words = ''): DeskEntry => ({ on: `${on}T09:00:00.000Z`, by, what, application, words })
  const decision: Decision = { outcome: 'declined', reason: 'Il nous faut quelqu’un qui commence à 5 h, et le premier train arrive à 6 h.', quest: 'none', by: { name: by, role: 'Cheffe d’exploitation' }, on: NOW, reviewUntil: '2027-03-20' }
  const heard = (note: string) => [{ by, question: 'q1', value: 4 as const, note, on: NOW }]
  const asked = 'Le premier train de Fribourg arrive à 4 h 50.'
  /** Awa had her answer before the promised day, Bruno after it, Chloé waits for another look, and Dana for any answer at all. */
  const full = {
    ...household,
    desks: [
      {
        ...desk,
        applications: [
          onDesk('a-awa', 'Awa Diallo', { step: 'answered', decision, answerRatings: heard('Appelle d’abord les fermes.'), interviewRatings: heard('Parle de son père.'), review: { askedOn: NOW, words: asked, by: 'Yvan Pasquier', outcome: 'kept', reason: 'Le train du dimanche arrive à 6 h.' } }),
          onDesk('a-bruno', 'Bruno Kessler', { step: 'answered', decision }),
          onDesk('a-chloe', 'Chloé Amann', { step: 'answered', decision, review: { askedOn: NOW, words: asked, by: null, outcome: null, reason: null } }),
          onDesk('a-dana', 'Dana Roth'),
        ],
        log: [...desk.log, line('answered', 'a-awa', '2027-02-10'), line('review-asked', 'a-awa', '2027-02-12', asked), line('answered', 'a-awa', '2027-02-20'), line('answered', 'a-bruno', '2027-03-20'), line('answered', 'a-chloe', '2027-02-20')],
      },
    ],
  } satisfies Household
  const named = (kept: Household): string[] => kept.desks.flatMap((d) => d.applications.map((a) => a.dossier.person.name))
  const on = (day: string): Household => letGo(full, `${day}T12:00:00.000Z`)

  it('goes three months after the answer, and no later than the day in the notice', () => {
    // Nothing is touched before that, not even wrapped anew.
    expect(on('2027-05-20')).toBe(full)
    expect(named(on('2027-05-21'))).toEqual(['a-awa', 'Bruno Kessler', 'Chloé Amann', 'Dana Roth'])
    expect(JSON.stringify(noticeFor(dairy, pumpRoom))).toContain('at the latest until 5 June 2027')
    expect(named(on('2027-06-05'))).toContain('Bruno Kessler')
    expect(named(on('2027-06-06'))).toEqual(['a-awa', 'a-bruno', 'Chloé Amann', 'Dana Roth'])
    // Whoever still waits is kept, because without a contact nobody could answer them.
    expect(named(on('2029-01-01'))).toEqual(['a-awa', 'a-bruno', 'Chloé Amann', 'Dana Roth'])
    // Three months after the last day of November is the last day of February.
    const early = { ...full, desks: full.desks.map((d) => ({ ...d, log: [line('answered', 'a-awa', '2026-11-30')] })) }
    expect(named(letGo(early, '2027-02-28T12:00:00.000Z'))).toContain('Awa Diallo')
    expect(named(letGo(early, '2027-03-01T12:00:00.000Z'))).not.toContain('Awa Diallo')
  })

  it('takes everything the person wrote and everything noted about it, and leaves the notes, the decision and the notice', () => {
    const [after] = on('2027-06-06').desks
    const [awa] = after?.applications ?? []
    const before = full.desks[0]?.applications[0]
    const left = JSON.stringify([awa, after?.log])
    for (const words of ['Awa', 'mail.example', 'd’abord les fermes', 'son père', asked]) expect(left).not.toContain(words)
    expect(awa?.dossier).toMatchObject({ why: '', answers: [], dayOne: [], moments: [], replyKey: null, cards: before?.dossier.cards, notice: before?.dossier.notice })
    expect(awa).toMatchObject({ step: 'answered', decision, answerRatings: [{ value: 4, note: '' }], review: { outcome: 'kept', reason: 'Le train du dimanche arrive à 6 h.' } })
    expect(after?.log).toHaveLength(full.desks[0]?.log.length ?? 0)
    // Doing it again finds nothing more to do.
    const once = on('2027-06-06')
    expect(letGo(once, '2027-06-07T12:00:00.000Z')).toBe(once)
  })

  it('leaves nothing at all after five years', () => {
    expect(named(on('2032-02-20'))).toContain('a-awa')
    const [after] = on('2032-03-06').desks
    expect(after?.applications.map((a) => a.dossier.application)).toEqual(['a-chloe', 'a-dana'])
    expect(JSON.stringify(after?.log)).not.toMatch(/a-awa|a-bruno/)
  })

  it('goes by itself, in every window and also when an old file is opened', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2027-04-01T08:00:00.000Z') })
    try {
      const browser = new Browser()
      const office = browser.window()
      await office.houses.change(() => full)
      const file = await houseFile(office, NOW)
      expect(named(office.houses.getState())).toContain('Awa Diallo')

      vi.setSystemTime('2027-06-07T08:00:00.000Z')
      const later = browser.window()
      await later.houses.load()
      await settle()
      for (const { houses } of [office, later]) expect(named(houses.getState())).toEqual(['a-awa', 'a-bruno', 'Chloé Amann', 'Dana Roth'])
      expect(JSON.stringify([...(await browser.records('house'))])).not.toContain('Awa Diallo')

      await restore(await readBackup(file.content, later), later)
      expect(JSON.stringify([...(await browser.records('house'))])).not.toContain('Awa Diallo')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('the board', () => {
  const box = (posted: Array<{ house: House; job: Job; applications: number }>) => ({ here: true, jobs: vi.fn(async () => posted) })
  const ids = (board: Device['board']): string[] => board.getState().open.map((o) => o.job.id).filter((id) => !id.startsWith('j-example-'))
  const examples = (board: Device['board']): number => board.getState().open.filter((o) => o.house.example).length

  it('shows the examples while there is nothing else, and says that they are', async () => {
    const { board } = new Browser().window()
    expect(board.getState()).toMatchObject({ open: [], ready: false })
    await board.load()
    expect(examples(board)).toBeGreaterThan(0)
    expect(board.getState()).toMatchObject({ source: 'examples', ready: true, trouble: null })
    expect(board.getState().open.every((o) => o.applications === null)).toBe(true)
  })

  it('keeps a job that came by link until it closes, behind the examples and by its day of publication', async () => {
    const browser = new Browser()
    const { board } = browser.window()
    await board.load()
    await board.add({ house: dairy, job: openJob('j-younger-one', 2) })
    await board.add({ house: dairy, job: openJob('j-older-one', 9) })
    // Closed on the day it was made for; an example never needs keeping.
    await board.add({ house: dairy, job: openJob('j-closed-one', 4, { closedOn: new Date().toISOString() }) })
    const [first] = board.getState().open
    if (first) await board.add(first)
    const later = browser.window()
    await later.board.load()
    expect(ids(later.board)).toEqual(['j-older-one', 'j-younger-one'])
    expect(later.board.getState().source).toBe('links')
    expect(examples(later.board)).toBeGreaterThan(0)
    expect([...(await browser.records('board')).keys()].toSorted()).toEqual(['jobs/j-older-one', 'jobs/j-younger-one'])
  })

  it('believes the House about its own jobs, then the mailbox, then an old link', async () => {
    const { houses } = new Browser().window()
    await houses.change(() => ({ ...household, desks: [{ ...desk, job: openJob('j-mine', 5, { edition: 3 }) }] }))
    const board = makeBoardStore(new WindowShelf(), houses, box([
      { house: dairy, job: openJob('j-mine', 5, { edition: 2 }), applications: 12 },
      { house: dairy, job: openJob('j-posted', 3, { edition: 2 }), applications: 4 },
    ]))
    await board.add({ house: dairy, job: openJob('j-posted', 3) })
    await board.load()
    expect(board.getState().open.map((o) => [o.job.id, o.job.edition, o.applications])).toEqual([['j-mine', 3, 12], ['j-posted', 2, 4]])
    // Where real jobs are, nobody is led to an invented one.
    expect(board.getState().source).toBe('mailbox')
    // What the House changes at its desk shows at once.
    await houses.change((h) => ({ ...h, desks: h.desks.map((d) => ({ ...d, job: { ...d.job, closedOn: new Date().toISOString() } })) }))
    expect(ids(board)).toEqual(['j-posted'])
  })

  it('says why the jobs of the mailbox are missing, and shows everything else', async () => {
    const { houses } = new Browser().window()
    const away = { en: 'The mailbox does not answer.', fr: 'La boîte aux lettres ne répond pas.' }
    const board = makeBoardStore(new WindowShelf(), houses, { here: true, jobs: () => Promise.reject(new Refusal(away)) })
    await board.add({ house: dairy, job: openJob('j-by-link', 1) })
    await board.load()
    expect(board.getState().trouble).toEqual(away)
    expect(ids(board)).toEqual(['j-by-link'])
  })

  it('names the House whose damaged link has to be opened again', async () => {
    const browser = new Browser()
    await browser.window().board.add({ house: dairy, job: openJob('j-by-link', 1) })
    await browser.spoil('board', 'jobs/j-by-link', { house: dairy, job: { title: pumpRoom.title } })
    const { board } = browser.window()
    await board.load()
    expect(ids(board)).toEqual([])
    expect(keepingStore.getState().aside.map((a) => a.says.en)).toEqual([expect.stringContaining('ask Laiterie du Vallon for a new one')])
  })
})

/* ─── files to take away ─── */

describe('a file with a journey or a House', () => {
  it('holds the whole journey, a page in both languages, and can be read with bare eyes', async () => {
    const file = journeyFile(journey, NOW)
    expect(file.name).toBe('workhub-journey-2027-02-02.zip')
    const inside = unzipSync(file.content)
    expect(Object.keys(inside).toSorted()).toEqual(['README.txt', 'journey/about.json', 'journey/belongings.json', 'journey/candidacies/000000.json', 'journey/candidacies/000001.json', 'journey/notes.json', 'journey/outfit.json', 'journey/research.json', ...visits.map((_, i) => `journey/visits/00000${i}.json`)])
    const page = strFromU8(inside['README.txt'] ?? new Uint8Array())
    expect(page).toContain('Saved on 2 February 2027: a journey begun on 28 January 2027, with 3 visits and 2 applications.')
    expect(page).toContain('Enregistré le 2 février 2027 : un voyage commencé le 28 janvier 2027, avec 3 visites et 2 candidatures.')
    expect(JSON.parse(strFromU8(inside['journey/visits/000001.json'] ?? new Uint8Array()))).toEqual(visits[1])
    const back = await readBackup(file.content, new Browser().window())
    expect(back).toMatchObject({ holds: 'journey', journey, damaged: [] })
  })

  it('says what is in it and what it would replace, and replaces nothing before it is told to', async () => {
    const device = new Browser().window()
    await device.journeys.change((j) => ({ ...j, madeOn: '2027-01-03T08:00:00.000Z', visits: visits.slice(0, 1) }))
    const backup = await readBackup(journeyFile(journey, NOW).content, device)
    expect(backup.says.en).toBe('This file holds a journey begun on 28 January 2027, with 3 visits and 2 applications. If you open it, it takes the place of what is on this device: a journey begun on 3 January 2027, with 1 visit.')
    expect(backup.says.fr).toBe('Ce fichier contient un voyage commencé le 28 janvier 2027, avec 3 visites et 2 candidatures. Si vous l’ouvrez, il prend la place de ce qui est sur cet appareil : un voyage commencé le 3 janvier 2027, avec 1 visite.')
    expect(device.journeys.getState().journey?.visits).toHaveLength(1)
    await restore(backup, device)
    expect(device.journeys.getState().journey).toEqual(journey)
    // On an empty device there is nothing to replace, so nothing is said about it.
    expect((await readBackup(journeyFile(journey, NOW).content, new Browser().window())).says.en).not.toContain('takes the place')
  })

  it('brings a House to another device with everything that is needed to go on', async () => {
    const [office, home] = [new Browser().window(), new Browser().window()]
    await office.houses.change(() => household)
    const { house, desks } = office.houses.getState()
    const onItsWay = await sealDossier(onDesk('a-late', 'Dario Late').dossier, { ...ours, key: house?.key ?? null })
    const file = await houseFile(office, NOW)
    const backup = await readBackup(file.content, home)
    expect(backup.says.en).toBe('This file holds the House Laiterie du Vallon, with 1 job and 3 applications.')
    await restore(backup, home)
    expect(home.houses.getState()).toMatchObject({ house, desks, members: household.members })
    const key = await home.keys.get(house?.key ?? '')
    expect(key && (await openDossier(onItsWay, pumpRoom, key)).person.name).toBe('Dario Late')
  })

  it('still brings back the rest when a part is damaged, and says which', async () => {
    const inside = unzipSync(journeyFile(journey, NOW).content)
    const torn = zipSync({ ...inside, 'journey/visits/000001.json': new TextEncoder().encode('{"station": "cist') })
    const backup = await readBackup(torn, new Browser().window())
    expect(backup.holds === 'journey' && backup.journey.visits.map((v) => v.id)).toEqual(['v-first-visit', 'v-third-visit'])
    expect(backup.damaged.map((d) => d.en)).toEqual([expect.stringContaining('A visit could not be read')])
  })

  it('is refused with a sentence when it is something else', async () => {
    const device = new Browser().window()
    for (const bytes of [new Uint8Array(), new TextEncoder().encode('hello'), zipSync({ 'holiday.txt': new Uint8Array(20) }), zipSync({ 'house/desks/broken.json': new TextEncoder().encode('{}') })]) {
      await expect(readBackup(bytes, device)).rejects.toThrow('not a saved journey or a saved House')
    }
  })
})

/* ─── deleting everything ─── */

describe('deleting everything', () => {
  it('first says what cannot be called back', async () => {
    const device = new Browser().window()
    const [first, second] = journey.candidacies
    if (!first || !second) throw new Error('the journey of this test has two applications')
    const sent = { state: 'sent' as const, sentOn: '2027-01-30T09:00:00.000Z' }
    await device.journeys.change(() => ({ ...journey, candidacies: [{ ...first, ...sent }, second, { ...second, ...sent, id: 'a-to-an-example', house: { ...dairy, example: true } }] }))
    await device.houses.change(() => ({ ...household, desks: [{ ...desk, job: openJob('j-still-open', 3), applications: desk.applications.map((a, i) => ({ ...a, step: i === 0 ? ('answered' as const) : a.step })) }] }))
    expect(beyondReach(device).map((t) => t.en)).toEqual([
      'Laiterie du Vallon has your application for “Responsable de la tournée du lait”, sent on 30 January 2027. If you want it deleted there too, write to maude.corminboeuf@laiterie-du-vallon.example.',
      '“Responsable de la tournée du lait”: 2 people are still waiting for your answer. Their names and contacts will be gone.',
      '“Responsable de la tournée du lait” is still open. Whoever has its link can still apply, and nobody will be able to open what arrives. Close the job first.',
    ])
    expect(beyondReach(new Browser().window())).toEqual([])
  })

  it('leaves nothing on any shelf, in any window, nor among the settings', async () => {
    const kept = new Map([['workhub.lang', 'fr'], ['workhub.settings', '{}'], ['somebody.else', 'stays']])
    const storage = Object.assign(Object.create({ removeItem: (key: string) => (kept.delete(key), Reflect.deleteProperty(storage, key)) }) as Storage, Object.fromEntries(kept))
    vi.stubGlobal('localStorage', storage)
    const browser = new Browser()
    const [here, beside] = [browser.window(), browser.window()]
    await Promise.all([here.journeys.change(() => journey), here.houses.change(() => household), here.board.add({ house: dairy, job: openJob('j-by-link', 1) }), beside.journeys.load(), beside.houses.load(), beside.board.load()])
    await settle()
    expect(beside.journeys.getState().journey?.visits).toHaveLength(3)
    const late = here.journeys.change((j) => ({ ...j, notes: [] }))
    await Promise.all([forgetEverything(here), late])
    await settle()
    expect(await browser.everything()).toBe('[[],[],[],[]]')
    expect([...kept.keys()]).toEqual(['somebody.else'])
    for (const { journeys, houses, board } of [here, beside]) {
      expect(journeys.getState().journey).toBeNull()
      expect(houses.getState()).toMatchObject({ house: null, members: [], desks: [] })
      expect(board.getState().open.every((o) => o.house.example)).toBe(true)
    }
  })
})

/* ─── between a person and a House ─── */

/** A House with one open job on its desk, in this browser. */
async function houseWith(id: string, { houses }: Device, more: Partial<Job> = {}): Promise<Offer> {
  // A mailbox knows a House by the first key it shows, so every House needs a name of its own.
  await houses.change((h) => {
    const house = h.house ?? { ...ours, id: `h-of-${id}` }
    return { house, members: household.members, desks: [...h.desks, { ...desk, job: openJob(id, 3, { house: house.id, ...more }), applications: [], log: [] }] }
  })
  const { house, desks } = houses.getState()
  const job = desks.find((d) => d.job.id === id)?.job
  if (!house || !job) throw new Error('the House of this test was not kept')
  return { house, job }
}

/** An application as it lies in the journey of whoever made it. */
function mine(id: string, { journeys }: Device): Candidacy {
  return candidacyOf({ candidacies: [], ...journeys.getState().journey }, id)
}

/** Everything on the desk of a job in this browser. */
const arrivedAt = ({ job }: Offer, { houses }: Device): Application[] => houses.getState().desks.find((d) => d.job.id === job.id)?.applications ?? []

/** Somebody begins, plays the road by the rules of its places, and writes what the House asks for. */
async function apply(offer: Offer, device: Device, person: Candidacy['person'] = { name: 'Awa Diallo', contact: 'awa.diallo@mail.example' }): Promise<string> {
  const { journeys } = device
  const id = await startApplication(offer, { edition: NOTICE_EDITION, on: new Date().toISOString(), lang: 'fr' }, person.name, device)
  for (const [i, { deal }] of mine(id, device).road.legs.entries()) {
    const visit = cisternVisit(`v-${i}-${id}`, deal, { application: id, startedOn: new Date().toISOString() })
    await journeys.change((j) => settleStop({ ...j, visits: [...j.visits, visit] }, id, visit.id))
  }
  const { questions, dayOne } = offer.job
  await journeys.change((j) => write(j, id, { person, answers: Object.fromEntries(questions.map((q) => [q.id, 'J’appelle les deux fermes, puis le garage.'])), dayOne: dayOne.map(() => ({ answer: 'yes', words: '' })) }))
  return id
}

/** The sentence with which something was refused. */
async function refusal(work: Promise<unknown>): Promise<string> {
  return work.then(
    () => 'nothing was refused',
    (error: unknown) => {
      if (error instanceof Refusal) return error.text.en
      throw error
    },
  )
}

const bytesOf = ({ file }: Pick<Delivery, 'file'>): Uint8Array => {
  if (!file) throw new Error('there is no file')
  return typeof file.content === 'string' ? new TextEncoder().encode(file.content) : file.content
}

const declined = (application: string, { house, job }: Offer): Reply => ({ application, house: house.id, job: job.id, kind: 'declined', on: new Date().toISOString(), words: 'Il nous faut quelqu’un qui commence à 5 h, et vous nous avez dit que ce n’est pas possible.', meeting: null, quest: 'none', reviewUntil: '2027-04-01' })

/** What the House writes back first, made by its own desk. */
function receipt(id: string, { job }: Offer, { houses }: Device): Reply {
  const at = houses.getState().desks.find((d) => d.job.id === job.id)
  const letter = at && letterTo(at, id)
  if (!letter?.ok) throw new Error('this desk has no letter')
  return letter.value
}

/** Somebody else at the House has looked at an answer again and offered a second visit. */
async function offerAgain(id: string, { job }: Offer, { houses }: Device): Promise<void> {
  const [on, by, reason] = [new Date().toISOString(), 'Noé Barbotin', 'La pompe s’est arrêtée pendant que vous travailliez.']
  const looked = (a: Application): Application => (a.dossier.application === id ? { ...a, step: 'read', review: { askedOn: on, words: '', by, outcome: 'retake', reason } } : a)
  await houses.change((h) => ({ ...h, desks: h.desks.map((d) => (d.job.id === job.id ? { ...d, applications: d.applications.map(looked), log: [...d.log, { on, by, what: 'reviewed', application: id, words: `retake: ${reason}` }] } : d)) }))
}

/** The journey opens an application once more, so that it can be sent again. */
const reopen = ({ journeys }: Device): Promise<void> => journeys.change((j) => ({ ...j, candidacies: j.candidacies.map((c) => ({ ...c, state: 'ready', sentOn: null })) }))

/** How often an application has come in, as the record of the desk tells it. */
const arrivals = (id: string, { houses }: Device): number => houses.getState().desks.flatMap((d) => d.log).filter((e) => e.what === 'received' && e.application === id).length

describe('an application and its answer', () => {
  it('reach each other at once when both live in the same browser', async () => {
    const device = new Browser().window()
    const offer = await houseWith('j-same-browser', device)
    const id = await apply(offer, device)
    const composed = composeDossier(mine(id, device), device.journeys.getState().journey?.visits ?? [], NOW)
    expect(await sendApplication(id, device)).toMatchObject({ way: 'here', file: null, to: null, say: { en: expect.stringContaining('on the desk of Laiterie du Vallon now') } })
    // The House has counted again, everything agreed, and what it counted from is gone.
    const [arrived] = arrivedAt(offer, device)
    expect(composed.proof).not.toEqual([])
    expect(arrived).toMatchObject({ step: 'received', dossier: { application: id, person: composed.person, answers: composed.answers, cards: composed.cards, moments: composed.moments, proof: [] } })
    expect(mine(id, device).state).toBe('sent')

    // Sent twice, it is there once.
    expect((await sendApplication(id, device)).way).toBe('here')
    expect(arrivedAt(offer, device)).toHaveLength(1)

    if (!arrived) throw new Error('nothing arrived')
    expect(await sendAnswer(receipt(id, offer, device), arrived.dossier, device)).toMatchObject({ way: 'here', say: { en: expect.stringContaining('Awa Diallo applied from this same browser') } })
    expect(mine(id, device)).toMatchObject({ state: 'sent', replies: [{ kind: 'received' }] })
    await sendAnswer(declined(id, offer), arrived.dossier, device)
    expect(mine(id, device).state).toBe('declined')
  })

  it('are followed by the House while they are played, when both live in the same browser', async () => {
    const device = new Browser().window()
    const offer = await houseWith('j-followed-here', device)
    const followed = (): Desk['playing'] => device.houses.getState().desks.find((d) => d.job.id === offer.job.id)?.playing ?? []
    const id = await startApplication(offer, { edition: NOTICE_EDITION, on: new Date().toISOString(), lang: 'fr' }, 'Nora Zahnd', device)
    await shareProgress(id, device)
    expect(followed()).toMatchObject([{ application: id, name: 'Nora Zahnd', done: offer.job.quest.stops.map(() => false), cards: [] }])
    expect((await takeBack(id, device)).en).toContain('has nothing of it')
    expect(followed()).toEqual([])
  })

  it('go through the seal even there: without its key the House gets nothing, and the application can be sent again', async () => {
    const device = new Browser().window()
    const offer = await houseWith('j-lost-key', device)
    const id = await apply(offer, device)
    await device.keys.forget()
    expect(await refusal(sendApplication(id, device))).toContain('The key of your House is not on this device')
    expect(mine(id, device)).toMatchObject({ state: 'ready', sentOn: null })
    expect(arrivedAt(offer, device)).toEqual([])
  })

  it('leave nothing behind on the desk when the person takes the application back', async () => {
    const browser = new Browser()
    const device = browser.window()
    const offer = await houseWith('j-taken-back', device)
    const id = await apply(offer, device)
    await sendApplication(id, device)
    expect(JSON.stringify([...(await browser.records('house'))])).toContain('Awa Diallo')
    expect((await takeBack(id, device)).en).toBe('You have taken this application back. Laiterie du Vallon has nothing of it.')
    expect(arrivedAt(offer, device)).toMatchObject([{ step: 'withdrawn' }])
    const left = JSON.stringify([...(await browser.records('house'))])
    for (const words of ['Awa Diallo', 'awa.diallo', 'J’appelle les deux fermes']) expect(left).not.toContain(words)
    expect(mine(id, device).state).toBe('withdrawn')
    expect(await refusal(sendApplication(id, device))).toContain('You have taken this application back')
  })

  it('come to the same end when the window was closed halfway', async () => {
    const device = new Browser().window()
    const offer = await houseWith('j-halfway', device)
    const id = await apply(offer, device)
    await sendApplication(id, device)
    // It lies on the desk, and the journey never heard that it was sent.
    await reopen(device)
    expect((await sendApplication(id, device)).way).toBe('here')
    expect(mine(id, device).state).toBe('sent')
    expect(arrivedAt(offer, device)).toHaveLength(1)
    // It has left the desk, and the journey never heard that it was taken back.
    expect((await device.houses.step(offer.job.id, (desk) => withdraw(desk, id, new Date().toISOString()))).ok).toBe(true)
    expect((await takeBack(id, device)).en).toContain('has nothing of it')
    expect(mine(id, device).state).toBe('withdrawn')
  })

  it('travel once more when the House has offered a second visit, and only then', async () => {
    const device = new Browser().window()
    const offer = await houseWith('j-second-visit', device)
    const id = await apply(offer, device)
    await sendApplication(id, device)
    const [first] = arrivedAt(offer, device)
    await offerAgain(id, offer, device)
    // What was sent before is not what the House waits for.
    expect((await sendApplication(id, device)).way).toBe('here')
    expect(arrivals(id, device)).toBe(1)
    await reopen(device)
    expect((await sendApplication(id, device)).way).toBe('here')
    expect(arrivals(id, device)).toBe(2)
    const [second, ...more] = arrivedAt(offer, device)
    expect(more).toEqual([])
    expect(second?.dossier.sentOn).toBe(mine(id, device).sentOn)
    expect(second?.dossier.sentOn).not.toBe(first?.dossier.sentOn)
    // A third visit was never offered.
    await reopen(device)
    await sendApplication(id, device)
    expect(arrivals(id, device)).toBe(2)
  })

  it('stay in the browser when the House is an example, and say that nobody receives them', async () => {
    const asked = vi.fn(() => Promise.reject(new Error('an example asks nobody')))
    vi.stubGlobal('fetch', asked)
    const device = new Browser().window(new Mailbox('http://mailbox.example/api/'))
    const [offer] = exampleOffers(catalogue().filter((p) => p.station === 'cistern'), new Date().toISOString())
    if (!offer) throw new Error('there is no example')
    const id = await apply(offer, device)
    const { way, say, file } = await sendApplication(id, device)
    expect({ way, file }).toEqual({ way: 'nobody', file: null })
    expect(say).toEqual({ en: `You have sent it, and nobody has received it: ${offer.house.name} is an example. What you did in the places stays yours.`, fr: `Vous l’avez envoyée, et personne ne l’a reçue : ${offer.house.name} est un exemple. Ce que vous avez fait dans les lieux reste à vous.` })
    expect(mine(id, device).state).toBe('sent')
    expect(device.houses.getState().desks).toEqual([])
    expect(await fetchAnswers(device)).toEqual({ applications: [], troubles: [] })
    expect((await takeBack(id, device)).en).toContain('has nothing of it')
    expect(asked).not.toHaveBeenCalled()
  })

  it('travel as files where there is no mailbox, and each says where it has to go', async () => {
    const [office, home, elsewhere] = [new Browser().window(), new Browser().window(), new Browser().window()]
    const offer = await houseWith('j-by-file', office)
    const online = await putOnline(offer.job.id, 'https://workhub.example/play/', office)
    expect(online.say.en).toContain('This job travels in its link.')
    expect(online.say.en).toContain('reach maude.corminboeuf@laiterie-du-vallon.example as files')
    expect(readJobCode(online.link.split('/').at(-1) ?? '')).toMatchObject({ house: offer.house, job: { id: 'j-by-file', pledge: offer.job.pledge } })

    expect(await openFile(new TextEncoder().encode(jobFile(offer.house, offer.job).text), home)).toMatchObject({ kind: 'job', job: 'j-by-file', say: { en: 'The job “Responsable de la tournée du lait” of Laiterie du Vallon is in the desert now.' } })
    expect(home.board.getState().open.some((o) => o.job.id === 'j-by-file')).toBe(true)

    const id = await apply(offer, home)
    const sent = await sendApplication(id, home)
    expect(sent).toMatchObject({ way: 'file', to: 'maude.corminboeuf@laiterie-du-vallon.example', file: { name: `workhub-dossier-${id}.json` } })
    expect(sent.say.en).toContain('Save the file and send it to maude.corminboeuf@laiterie-du-vallon.example by ')
    // Whoever looks into it on the way finds what it is, and nothing about the person.
    expect(sent.file?.content).toContain('Only the House it is for can open it')
    expect(sent.file?.content).not.toContain('Awa')

    expect(await refusal(openFile(bytesOf(sent), elsewhere))).toContain('for a job that is not on this device')
    expect(await openFile(bytesOf(sent), office)).toMatchObject({ kind: 'application', application: id, say: { fr: 'La candidature est maintenant sur le bureau du poste « Responsable de la tournée du lait ».' } })
    expect(await refusal(openFile(bytesOf(sent), office))).toBe('This application is on your desk already.')

    const [arrived] = arrivedAt(offer, office)
    if (!arrived) throw new Error('nothing arrived')
    const answer = await sendAnswer(receipt(id, offer, office), arrived.dossier, office)
    expect(answer).toMatchObject({ way: 'file', to: 'awa.diallo@mail.example', file: { name: `workhub-reply-${id}.json` } })
    expect(await refusal(openFile(bytesOf(answer), elsewhere))).toBe('This application is not on this device.')
    expect(await openFile(bytesOf(answer), home)).toMatchObject({ kind: 'answer', application: id, say: { en: 'Laiterie du Vallon has answered your application for “Responsable de la tournée du lait”.' } })
    expect(mine(id, home).replies).toHaveLength(1)
    expect((await takeBack(id, home)).en).toContain('If you have sent the file already, write to maude.corminboeuf@laiterie-du-vallon.example')

    // To a telephone no file can be sent. The words have to be told.
    const byPhone = await sendAnswer(receipt(id, offer, office), { ...arrived.dossier, person: { name: 'Awa Diallo', contact: '+41 79 000 00 00' } }, office)
    expect(byPhone).toMatchObject({ way: 'words', file: null, to: '+41 79 000 00 00', say: { en: expect.stringContaining('Give them there what you have written.') } })
  })

  it('are told apart from saved journeys and from files that are none of ours', async () => {
    const device = new Browser().window()
    expect(await openFile(journeyFile(journey, NOW).content, device)).toMatchObject({ kind: 'backup', backup: { holds: 'journey', says: { en: expect.stringContaining('3 visits') } } })
    expect(device.journeys.getState().journey).toBeNull()
    for (const words of ['', 'hello', '{"workhub":"dossier"}']) expect(await refusal(openFile(new TextEncoder().encode(words), device))).toContain('This is not a file from WorkHub')
    const over = { ...pumpRoom, closedOn: NOW }
    expect(await refusal(openFile(new TextEncoder().encode(jobFile(dairy, over).text), device))).toContain('Applications for this job closed on')
  })
})

describe('with a mailbox in between', () => {
  const folder = mkdtempSync(join(tmpdir(), 'workhub-store-'))
  let server: ChildProcess | null = null
  let url = ''

  beforeAll(async () => {
    writeFileSync(join(folder, 'index.html'), '<!doctype html><title>WorkHub</title>')
    const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', fileURLToPath(new URL('../server/main.ts', import.meta.url))], { env: { ...process.env, PORT: '0', SITE: folder, MAILBOX: join(folder, 'mailbox.db') } })
    server = child
    url = await new Promise((found, lost) => {
      let said = ''
      const listen = (part: Buffer): void => {
        said += part.toString()
        const [address] = /http:\/\/\S+/.exec(said) ?? []
        if (address) found(address)
      }
      child.stdout.on('data', listen)
      child.stderr.on('data', listen)
      child.once('exit', () => lost(new Error(`the mailbox did not start: ${said}`)))
    })
  })
  afterAll(async () => {
    await new Promise((done) => {
      server?.once('exit', done)
      server?.kill('SIGTERM')
    })
    rmSync(folder, { recursive: true })
  })

  /** A browser that has the page of this mailbox open. */
  const visitor = (): Device => new Browser().window(new Mailbox(`${url}api/`))

  it('each side finds what is new once, and the House never has to be there at the same time', async () => {
    const [office, home] = [visitor(), visitor()]
    const { job } = await houseWith('j-by-mailbox', office)
    expect((await putOnline(job.id, 'https://workhub.example/play/', office)).say.en).toContain('Everybody who opens the desert finds this job now.')
    await home.board.load()
    const offer = home.board.getState().open.find((o) => o.job.id === job.id)
    if (!offer) throw new Error('the job is not on the board')
    expect(offer.applications).toBe(0)

    const id = await apply(offer, home)
    expect(await sendApplication(id, home)).toMatchObject({ way: 'mailbox', file: null, say: { en: expect.stringContaining('in the mailbox, sealed for Laiterie du Vallon. You have an answer by ') } })
    expect(await fetchAnswers(home)).toEqual({ applications: [], troubles: [] })
    expect(await collectApplications(office)).toEqual({ applications: [id], troubles: [] })
    expect(await collectApplications(office)).toEqual({ applications: [], troubles: [] })
    const [arrived] = arrivedAt(offer, office)
    expect(arrived?.dossier).toMatchObject({ application: id, person: { name: 'Awa Diallo' }, proof: [] })

    if (!arrived) throw new Error('nothing arrived')
    expect(await sendAnswer(receipt(id, offer, office), arrived.dossier, office)).toMatchObject({ way: 'mailbox', file: null })
    expect(await fetchAnswers(home)).toEqual({ applications: [id], troubles: [] })
    expect(await fetchAnswers(home)).toEqual({ applications: [], troubles: [] })
    expect(mine(id, home).replies.map((r) => r.kind)).toEqual(['received'])

    // Closed, it is gone from the board of whoever comes next.
    await takeOffline(job.id, office)
    const later = visitor()
    await later.board.load()
    expect(later.board.getState().open.map((o) => o.job.id)).not.toContain(job.id)
  })

  it('the House sees who is playing, where they are and what was counted so far, until the application is sent or taken back', async () => {
    const [office, home, other] = [visitor(), visitor(), visitor()]
    const offer = await houseWith('j-live', office)
    await putOnline(offer.job.id, 'https://workhub.example/play/', office)
    const followed = (): Desk['playing'] => office.houses.getState().desks.find((d) => d.job.id === offer.job.id)?.playing ?? []

    // Somebody begins, on another device. Nothing of theirs lies on the desk yet but where they are.
    const begun = await startApplication(offer, { edition: NOTICE_EDITION, on: new Date().toISOString(), lang: 'fr' }, 'Nora Zahnd', other)
    await shareProgress(begun, other)
    const id = await apply(offer, home)
    await shareProgress(id, home)
    expect(await collectApplications(office)).toEqual({ applications: [], troubles: [] })
    expect(arrivedAt(offer, office)).toEqual([])
    const [nora, awa] = ['Nora Zahnd', 'Awa Diallo'].map((name) => followed().find((p) => p.name === name))
    expect(nora).toMatchObject({ application: begun, cards: [] })
    expect(nora?.done).not.toContain(true)
    expect(awa?.done).not.toContain(false)
    expect(Math.abs(Date.now() - Date.parse(awa?.seenOn ?? ''))).toBeLessThan(10_000)
    // The same notes as in the application itself, and nothing of the written answers.
    expect(awa?.cards).toEqual(composeDossier(mine(id, home), home.journeys.getState().journey?.visits ?? [], NOW).cards.filter((c) => c.status === 'measured'))
    expect(awa?.cards.length).toBeGreaterThan(0)
    expect(JSON.stringify(followed())).not.toContain('J’appelle les deux fermes')

    // Whoever has sent is on the desk and no longer on the road; whoever goes back leaves nothing.
    await sendApplication(id, home)
    await shareProgress(id, home)
    await takeBack(begun, other)
    expect(await collectApplications(office)).toEqual({ applications: [id], troubles: [] })
    expect(followed()).toEqual([])
  })

  it('what is taken back leaves the desk the next time the House looks, unless the answer was already on its way', async () => {
    const [office, home] = [visitor(), visitor()]
    const offer = await houseWith('j-second-thoughts', office)
    await putOnline(offer.job.id, 'https://workhub.example/play/', office)
    const first = await apply(offer, home)
    await sendApplication(first, home)
    await collectApplications(office)
    expect((await takeBack(first, home)).en).toBe('You have taken this application back. The mailbox has deleted it. Laiterie du Vallon deletes its copy the next time it looks.')
    expect(await collectApplications(office)).toEqual({ applications: [], troubles: [] })
    expect(arrivedAt(offer, office)).toMatchObject([{ step: 'withdrawn', dossier: { person: { name: first }, answers: [] } }])
    expect(await collectApplications(office)).toEqual({ applications: [], troubles: [] })

    const other = visitor()
    const second = await apply(offer, other)
    await sendApplication(second, other)
    await collectApplications(office)
    const arrived = arrivedAt(offer, office).find((a) => a.dossier.application === second)
    if (!arrived) throw new Error('nothing arrived')
    await sendAnswer(declined(second, offer), arrived.dossier, office)
    expect(await refusal(takeBack(second, other))).toContain('The House has decided already')
    expect(mine(second, other)).toMatchObject({ state: 'declined', replies: [{ kind: 'declined' }] })
  })

  it('a second visit is fetched like a first one, as soon as it is there', async () => {
    const [office, home] = [visitor(), visitor()]
    const offer = await houseWith('j-played-again', office)
    await putOnline(offer.job.id, 'https://workhub.example/play/', office)
    const id = await apply(offer, home)
    await sendApplication(id, home)
    await collectApplications(office)
    await offerAgain(id, offer, office)
    // The first one still lies in the mailbox. It is no news.
    expect(await collectApplications(office)).toEqual({ applications: [], troubles: [] })
    await reopen(home)
    expect((await sendApplication(id, home)).way).toBe('mailbox')
    expect(await collectApplications(office)).toEqual({ applications: [id], troubles: [] })
    expect(await collectApplications(office)).toEqual({ applications: [], troubles: [] })
    expect(arrivedAt(offer, office)).toHaveLength(1)
    expect(arrivals(id, office)).toBe(2)
  })

  it('an envelope that cannot be opened is told once and keeps nobody else waiting', async () => {
    const [office, home, stranger] = [visitor(), visitor(), visitor()]
    const offer = await houseWith('j-odd-envelope', office)
    await putOnline(offer.job.id, 'https://workhub.example/play/', office)
    // Sealed for a key that is not the one of this House.
    const odd = { ...offer, house: { ...offer.house, key: (await makeKeys()).publicKey } }
    expect((await sendApplication(await apply(odd, stranger), stranger)).way).toBe('mailbox')
    const id = await apply(offer, home)
    await sendApplication(id, home)
    const { applications, troubles } = await collectApplications(office)
    expect(applications).toEqual([id])
    expect(troubles.map((t) => t.fr)).toEqual(['Une candidature pour « Responsable de la tournée du lait » ne s’ouvre pas. Si quelqu’un vous demande des nouvelles de la sienne, faites-la envoyer sous forme de fichier.'])
  })

  it('when the mailbox is away nothing is lost, and a file can go instead', async () => {
    const away = 'The mailbox does not answer. Nothing is lost. Try again in a while.'
    const nowhere = (): Device => new Browser().window(new Mailbox('http://127.0.0.1:9/api/'))
    const [office, home] = [nowhere(), nowhere()]
    const offer = await houseWith('j-far-away', office)
    await houseWith('j-far-away-too', office)
    const id = await apply(offer, home)
    expect(await refusal(sendApplication(id, home))).toBe(away)
    expect(mine(id, home).state).toBe('ready')
    expect((await applicationFile(id, home)).way).toBe('file')
    expect(mine(id, home).state).toBe('sent')
    // One sentence, however many desks and applications there are.
    expect((await collectApplications(office)).troubles.map((t) => t.en)).toEqual([away])
    expect((await fetchAnswers(home)).troubles.map((t) => t.en)).toEqual([away])
    expect(await refusal(takeBack(id, home))).toBe(away)
    expect(mine(id, home).state).toBe('sent')
  })
})
