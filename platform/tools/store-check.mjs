/**
 * Proves in a real browser what the tests cannot: that journeys and Houses are written to the
 * device, are there again after a reload, stay the same in two windows, that an application and its
 * answer find each other in one browser, and that everything is gone after deleting.
 *
 *   node tools/store-check.mjs
 *
 * Prints one line for each thing that was checked and ends with an error if one of them did not hold.
 */
import { openPages } from './browser.mjs'

const site = await openPages()
let failed = 0
const check = (what, ok, seen = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'yes ' : 'NO  '} ${what}${seen === '' ? '' : `  (${seen})`}`)
}
const ready = (page) => page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 60_000 })
const settled = (page) => page.waitForTimeout(400)

/** Counts how often the browser is asked to keep the storage. */
const COUNT_ASKING = () => {
  window.asked = 0
  Object.defineProperty(navigator, 'storage', { value: { persisted: async () => false, persist: async () => (window.asked++, true) } })
}

const whole = (i, actions = 300, dose = 1) => ({
  id: `v-check-${String(i).padStart(4, '0')}`,
  station: 'cistern',
  edition: 1,
  deal: { seed: i, band: 2, family: 0, free: false },
  startedOn: '2026-12-30T10:00:00.000Z',
  seconds: 600,
  purpose: 'explore',
  application: null,
  route: 'world',
  actions: Array.from({ length: actions }, (_, t) => [t, { kind: 'open', gate: t % 7 }]),
  reading: { evidence: [], facts: [], flags: [], commitments: [], measures: {} },
  conditions: { frameTime: 0.016, device: 'keyboard', lang: 'en', away: 0, grasp: 'shown' },
  familiar: 0,
  dose,
  counted: true,
})

try {
  const { page: first, ctx, problems } = await site.open('store-check.html')
  const fetched = []
  first.on('request', (request) => fetched.push(request.url()))
  await first.addInitScript(COUNT_ASKING)
  await first.reload()
  await ready(first)

  const wrong = await first.evaluate(async (v) => (await import('/src/journey/model.ts')).VisitRecord.safeParse(v).error?.message ?? null, whole(0))
  if (wrong) throw new Error(`the visits of this check no longer fit the model: ${wrong}`)

  // ─── writing and reloading ───
  const note = (page, words) => page.evaluate((w) => stores.journeyStore.change((j) => ({ ...j, notes: [...j.notes, { on: '2026-12-30T10:00:00.000Z', text: { en: w, fr: w } }] })), words)
  const notes = (page) => page.evaluate(() => stores.journeyStore.getState().journey?.notes.map((n) => n.text.en) ?? null)
  await first.evaluate(() => stores.journeyStore.load())
  check('nothing is there at first, and opening a page writes nothing', (await notes(first)) === null)
  await note(first, 'one')
  const person = await first.evaluate(() => stores.journeyStore.getState().journey.person)
  await first.reload()
  await ready(first)
  await first.evaluate(() => stores.journeyStore.load())
  check('a journey is there again after a reload', JSON.stringify(await notes(first)) === '["one"]' && (await first.evaluate(() => stores.journeyStore.getState().journey.person)) === person)
  check('it is kept on the device', (await first.evaluate(() => stores.keepingStore.getState().kept)) === 'device')

  // ─── asking the browser to keep it ───
  await first.evaluate((v) => stores.journeyStore.change((j) => ({ ...j, visits: [...j.visits, v] })), whole(1, 300, 0.5))
  const early = await first.evaluate(() => window.asked)
  await first.evaluate((v) => stores.journeyStore.change((j) => ({ ...j, visits: [...j.visits, v] })), whole(2))
  await first.evaluate((v) => stores.journeyStore.change((j) => ({ ...j, visits: [...j.visits, v] })), whole(3))
  check('the browser is asked to keep it once, after the first finished visit', early === 0 && (await first.evaluate(() => window.asked)) === 1)

  // ─── two windows ───
  const second = await ctx.newPage()
  await second.goto(`${site.base}store-check.html`)
  await ready(second)
  await second.evaluate(() => stores.journeyStore.load())
  await note(first, 'two')
  await settled(second)
  check('a second window hears of a change in the first', (await notes(second)).at(-1) === 'two')
  const many = (page, name) => page.evaluate((n) => Promise.all(Array.from({ length: 25 }, (_, i) => new Promise((done) => setTimeout(() => done(stores.journeyStore.change((j) => ({ ...j, notes: [...j.notes, { on: '2026-12-30T10:00:00.000Z', text: { en: `${n}${i}`, fr: `${n}${i}` } }] }))), (i * 7) % 11)))), name)
  await Promise.all([many(first, 'a'), many(second, 'b')])
  await settled(second)
  const [here, there] = [await notes(first), await notes(second)]
  check('fifty changes at once from two windows are all kept, and both show the same', here.length === 52 && new Set(here).size === 52 && JSON.stringify(here) === JSON.stringify(there), `${here.length} and ${there.length}`)

  // ─── a damaged record ───
  await first.evaluate(
    () =>
      new Promise((done, refused) => {
        const asked = indexedDB.open('workhub')
        asked.onerror = refused
        asked.onsuccess = () => {
          const tx = asked.result.transaction('journey', 'readwrite')
          tx.objectStore('journey').put({ station: 'cistern', startedOn: '2026-12-30T10:00:00.000Z', broken: true }, 'visits/000001')
          tx.oncomplete = () => (asked.result.close(), done())
        }
      }),
  )
  await first.reload()
  await ready(first)
  await first.evaluate(() => stores.journeyStore.load())
  const after = await first.evaluate(() => ({ visits: stores.journeyStore.getState().journey.visits.map((v) => v.id), notes: stores.journeyStore.getState().journey.notes.length, aside: stores.keepingStore.getState().aside.map((a) => a.says.en) }))
  check('a damaged visit is put aside and everything else opens', after.visits.join() === 'v-check-0001,v-check-0003' && after.notes === 52 && after.aside.length === 1, after.aside.join())
  await first.evaluate(() => stores.journeyStore.dropAside())
  await first.reload()
  await ready(first)
  await first.evaluate(() => stores.journeyStore.load())
  check('once the person lets go of it, it is gone', (await first.evaluate(() => stores.keepingStore.getState().aside.length)) === 0)

  // ─── a long journey ───
  await first.evaluate((v) => stores.journeyStore.change((j) => ({ ...j, visits: Array.from({ length: 60 }, (_, i) => ({ ...v, id: `v-long-${String(i).padStart(4, '0')}` })) })), whole(9, 400))
  await first.reload()
  await ready(first)
  const took = await first.evaluate(async () => {
    const start = performance.now()
    await stores.journeyStore.load()
    const read = performance.now() - start
    const again = performance.now()
    await stores.journeyStore.change((j) => ({ ...j, notes: j.notes.slice(1) }))
    return { read: Math.round(read), write: Math.round(performance.now() - again), visits: stores.journeyStore.getState().journey.visits.length }
  })
  check('sixty visits of 400 actions open in under a second', took.visits === 60 && took.read < 1000, `read ${took.read} ms, one change ${took.write} ms`)

  // ─── a House and its key ───
  const house = { id: 'h-check', name: 'Check House', front: 'inn', color: 'gold', place: 'Bern (CH)', about: 'Checks.', contact: { name: 'Vera Check', email: 'vera@check.example' }, privacy: { name: 'Vera Check', email: 'vera@check.example', address: 'Prüfgasse 1, 3000 Bern' }, key: null, example: false }
  const key = await first.evaluate(async (h) => {
    await stores.houseStore.change((s) => ({ ...s, house: h }))
    return stores.houseStore.getState().house.key
  }, house)
  check('a House has a key as soon as it exists, and the private half is kept apart', typeof key === 'string' && key.length > 80 && (await first.evaluate(async (k) => !JSON.stringify(stores.houseStore.getState()).includes('"d":') && !!(await stores.houseKeys.get(k)), key)))

  // ─── from the person to the House and back, all in this browser ───
  const way = await first.evaluate(async () => {
    const { journeyStore, houseStore, startApplication, sendApplication } = stores
    const { openDesk, settleStop, write, cisternVisit, pumpRoom } = steps
    const now = new Date().toISOString()
    const day = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
    const { house } = houseStore.getState()
    const job = { ...pumpRoom, id: 'j-check', house: house.id, publishedOn: now, pledge: { ...pumpRoom.pledge, closesOn: day(20), readingOn: day(22), answersBy: day(40) } }
    const opened = openDesk(house, job, 7, 'Vera Check', now)
    if (!opened.ok) throw new Error(opened.why.en)
    await houseStore.change((h) => ({ ...h, desks: [opened.value] }))
    const id = await startApplication({ house, job }, { edition: 1, on: now, lang: 'en' })
    const [leg] = journeyStore.getState().journey.candidacies[0].road.legs
    const visit = cisternVisit('v-check-played', leg.deal, { application: id, startedOn: now })
    await journeyStore.change((j) => settleStop({ ...j, visits: [...j.visits, visit] }, id, visit.id))
    await journeyStore.change((j) => write(j, id, { person: { name: 'Nora Probe', contact: 'nora@probe.example' }, answers: Object.fromEntries(job.questions.map((q) => [q.id, 'First I ring both farms.'])), dayOne: job.dayOne.map(() => ({ answer: 'yes', words: '' })) }))
    return (await sendApplication(id)).way
  })
  await first.reload()
  await ready(first)
  const met = await first.evaluate(async () => {
    await Promise.all([stores.journeyStore.load(), stores.houseStore.load()])
    const [desk] = stores.houseStore.getState().desks
    const { dossier, step } = desk.applications[0]
    const letter = steps.letterTo(desk, dossier.application)
    const back = await stores.sendAnswer(letter.value, dossier)
    const [candidacy] = stores.journeyStore.getState().journey.candidacies
    return { step, name: dossier.person.name, proof: dossier.proof.length, back: back.way, state: candidacy.state, replies: candidacy.replies.length }
  })
  check('an application lands on the desk, is there after a reload, and its answer comes back', way === 'here' && JSON.stringify(met) === '{"step":"received","name":"Nora Probe","proof":0,"back":"here","state":"sent","replies":1}', `${way}, ${JSON.stringify(met)}`)

  // ─── the example desk ───
  const example = await first.evaluate(async () => {
    const start = performance.now()
    await stores.exampleStore.load()
    const took = Math.round(performance.now() - start)
    const { records } = await steps.deviceShelf('house').read()
    return { took, applications: stores.exampleStore.getState().desks[0]?.applications.length, written: JSON.stringify([...records]).includes('example-') }
  })
  check('the example desk is there in under two seconds, and nothing of it is written to the device', example.applications === 9 && example.took < 2000 && !example.written, `${example.took} ms`)
  await first.evaluate(() => stores.houseStore.change((h) => ({ ...h, desks: [] })))
  const heavy = fetched.filter((url) => /\/(?:three|src\/(?:engine|game))[./?]/.test(url))
  check('none of this brings three.js or the engine along', fetched.length > 50 && heavy.length === 0, heavy.join(', '))

  // ─── files ───
  const file = await first.evaluate(async () => {
    const { content } = await stores.houseFile({ houses: stores.houseStore, keys: stores.houseKeys }, new Date().toISOString())
    const journey = stores.journeyFile(stores.journeyStore.getState().journey, new Date().toISOString())
    const back = await stores.readBackup(journey.content)
    const same = JSON.stringify(back.journey) === JSON.stringify(stores.journeyStore.getState().journey)
    return { house: (await stores.readBackup(content)).says.en, journey: back.says.en, same, bytes: journey.content.length, size: JSON.stringify(back.journey).length }
  })
  check('a journey comes back from its file as it was', file.same, `${Math.round(file.size / 1024)} kB as ${Math.round(file.bytes / 1024)} kB`)
  console.log(`      ${file.journey}\n      ${file.house}`)

  // ─── deleting ───
  await second.evaluate(() => Promise.all([stores.journeyStore.load(), stores.houseStore.load()]))
  await first.evaluate(() => localStorage.setItem('workhub.lang', 'fr'))
  await Promise.all([first.evaluate(() => stores.forgetEverything()), note(second, 'at the same moment')])
  await settled(second)
  const left = await first.evaluate(async () => ({ journey: stores.journeyStore.getState().journey, house: stores.houseStore.getState().house, keys: (await stores.houseKeys.all()).size, settings: Object.keys(localStorage).length }))
  const beside = await second.evaluate(() => ({ notes: stores.journeyStore.getState().journey?.notes.map((n) => n.text.en) ?? [], visits: stores.journeyStore.getState().journey?.visits.length ?? 0, house: stores.houseStore.getState().house }))
  check('after deleting, nothing is left in this window', (left.journey?.visits.length ?? 0) === 0 && left.house === null && left.keys === 0 && left.settings === 0)
  check('nor in the other one, except what is done there afterwards', beside.visits === 0 && beside.house === null && beside.notes.every((n) => n === 'at the same moment'), JSON.stringify(beside.notes))
  await Promise.all([first.reload(), second.reload()])
  await Promise.all([ready(first), ready(second)])
  await first.evaluate(() => Promise.all([stores.journeyStore.load(), stores.houseStore.load()]))
  const later = await first.evaluate(() => ({ visits: stores.journeyStore.getState().journey?.visits.length ?? 0, person: stores.journeyStore.getState().journey?.person ?? null, house: stores.houseStore.getState().house }))
  check('nothing old comes back after a reload', later.visits === 0 && later.person !== person && later.house === null)
  const records = await first.evaluate(async () => (await Promise.all(['journey', 'house', 'board', 'keys'].map((name) => steps.deviceShelf(name).read()))).flatMap((s) => [...s.records.keys()]))
  check('and the database holds nothing but the new journey', records.every((key) => ['about', 'outfit', 'belongings', 'research', 'notes'].includes(key)), records.join(', '))
  for (const p of problems) check('no error in the console', false, p)
  await ctx.close()

  // ─── a browser that keeps nothing ───
  const { page: shy, ctx: shyCtx } = await site.open('plain.html')
  await shy.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('not here', 'SecurityError')
    }
  })
  await shy.goto(`${site.base}store-check.html`)
  await ready(shy)
  await note(shy, 'only in this window')
  check('where the browser keeps nothing, everything works until the window closes, and it is said', (await notes(shy)).length === 1 && (await shy.evaluate(() => stores.keepingStore.getState().kept)) === 'window')
  await shyCtx.close()
} finally {
  await site.close()
}
console.log(failed === 0 ? 'everything holds' : `${failed} did not hold`)
process.exitCode = failed === 0 ? 0 : 1
