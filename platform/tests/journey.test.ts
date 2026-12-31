import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import register from '@/data/evidence.json'
import wardrobe from '@/data/wardrobe.json'
import type { StationRecord } from '@/game/StageRunner'
import { composeDossier } from '@/hiring/dossier'
import { Dossier, type House, type Job, type Reply } from '@/hiring/model'
import { trBoth, type Text } from '@/i18n/text'
import { addCandidacy, beginCandidacy, choose, keepKeys, markSent, missing, nextStop, ready, reusable, reuse, ROOM, settleStop, takeReply, takeUp, withdraw, write } from '@/journey/candidacy'
import { newJourney } from '@/journey/journey'
import { keepsakeOf, NIGHTS } from '@/journey/keepsakes'
import { closed, dealtAs, keepVisit, mayApply, playsOf, termsFor } from '@/journey/ledger'
import { drawLetter } from '@/journey/letter'
import { Candidacy, Journey, type VisitRecord } from '@/journey/model'
import { NOTICE_EDITION, noticeFor, type Notice } from '@/journey/notice'
import { Refusal } from '@/journey/refusal'
import { catalogue } from '@/quests/catalogue'
import { STORY_IDS, type Leg, type Stop } from '@/quests/model'
import { dealRoad, sealHolds } from '@/quests/road'
import type { Reading, StationId } from '@/science/evidence'
import { facet } from '@/science/taxonomy'
import { station, STATIONS } from '@/stations'
import { exampleOffers } from '@/store/examples'
import { applying, cisternVisit, dairy, milkRound, pumpRoom } from './fixtures/dairy'
import { PLACES } from './fixtures/places'

/** The one finished place as it is, and the others as planned. */
const LAND = [...catalogue(), ...PLACES.filter((p) => !catalogue().some((c) => c.station === p.station))]
const BORN = '2026-06-01T08:00:00.000Z'
const NOW = '2027-01-20T10:00:00.000Z'
const ENTROPY = Uint8Array.from({ length: 32 }, (_, i) => (i * 37 + 11) % 256)
const read = (on = NOW): Candidacy['notice'] => ({ edition: NOTICE_EDITION, on, lang: 'fr' })
const later = (days: number, from = NOW): string => new Date(Date.parse(from) + days * 86_400_000).toISOString()

/** The sentence with which something was refused. Every one of them is finished in both languages. */
async function refusal(step: () => unknown): Promise<Text> {
  try {
    await step()
  } catch (reason) {
    if (!(reason instanceof Refusal)) throw reason
    for (const words of [reason.text.en, reason.text.fr]) {
      expect(words).toMatch(/[.”»]$/)
      expect(words).not.toMatch(/[{}]|undefined/)
    }
    return reason.text
  }
  throw new Error('nothing was refused')
}

function reading(hits: number, of = 10, id = 'planned.caravan.0'): Reading {
  return { evidence: of > 0 ? [{ observable: id, episode: 0, level: 2, hits, of }] : [], facts: [], flags: [], commitments: [], measures: {} }
}

/** What the world hands over after a visit. The cistern is really played, by its own rules. */
function visitTo(leg: Leg, at: string, more: Partial<StationRecord> = {}): { record: StationRecord; reading: Reading } {
  const place = LAND.find((p) => p.station === leg.station)
  const whole: StationRecord = { station: leg.station, edition: place?.edition ?? 1, deal: leg.deal, familiar: 0, counts: !leg.deal.free, way: 'world', at, seconds: 540, finished: true, dose: 1, actions: [], conditions: { frameTime: 0.016, device: 'keyboard', lang: 'fr', away: 0 }, ...more }
  if (leg.station !== 'cistern') return { record: whole, reading: reading(7) }
  const { actions, reading: said } = cisternVisit('v-000000000000', leg.deal)
  return { record: { ...whole, actions: actions.map(([t, a]) => ({ t, a })) }, reading: said }
}

/** Plays the next stop of an application and lets the visit answer for it. */
function playOn(journey: Journey, application: string, at: string, more: Partial<StationRecord> = {}): Journey {
  const candidacy = journey.candidacies.find((c) => c.id === application)
  const next = candidacy && nextStop(candidacy)
  if (!next) throw new Error('there is nothing left to play')
  const { record, reading: said } = visitTo(next.leg, at, more)
  const kept = keepVisit(journey, record, said, 'apply', application, LAND)
  return settleStop(kept, application, kept.visits.at(-1)?.id ?? '')
}

const mine = (journey: Journey, application: string): Candidacy => {
  const found = journey.candidacies.find((c) => c.id === application)
  if (!found) throw new Error('this application is lost')
  return found
}
const begin = (journey: Journey = newJourney(BORN), job: Job = milkRound, at = NOW, entropy = ENTROPY): Promise<{ journey: Journey; candidacy: Candidacy }> => beginCandidacy(journey, dairy, job, read(at), entropy, at, LAND)

/** Everything somebody has to write for the job at the dairy. */
const WORDS = {
  answers: { q1: 'J’appelle les deux fermes, puis le garage.', q2: 'J’ai dessiné la consigne au lieu de la répéter.' },
  dayOne: [{ answer: 'yes' as const, words: '' }, { answer: 'talk' as const, words: 'Dès le mois de mai.' }],
  person: { name: 'Awa Diallo', contact: 'awa.diallo@example.org' },
}

describe('the ledger', () => {
  it('keeps a visit so that it can be counted again from what was done', () => {
    const leg: Leg = { station: 'cistern', deal: { seed: 77, band: 2, family: 1, free: false } }
    const { record, reading: said } = visitTo(leg, NOW)
    const journey = keepVisit(newJourney(BORN), record, said, 'explore', null)
    expect(Journey.parse(JSON.parse(JSON.stringify(journey)))).toEqual(JSON.parse(JSON.stringify(journey)))
    const [kept] = journey.visits
    const { rules, edition } = station('cistern')
    expect(kept).toMatchObject({ station: 'cistern', edition, deal: leg.deal, startedOn: NOW, purpose: 'explore', application: null, route: 'world', dose: 1, counted: true, familiar: 0 })
    expect(rules.read(rules.deal(leg.deal), (kept?.actions ?? []).map(([t, a]) => ({ t, a })))).toEqual(kept?.reading)
  })

  it('lets a place speak once in four weeks and four times a year, and lets everybody play', () => {
    let journey = newJourney(BORN)
    const days = [0, 10, 28, 56, 84, 112, 364, 365]
    for (const [i, day] of days.entries()) {
      const { record } = visitTo({ station: 'caravan', deal: { seed: i, band: 2, family: i % 3, free: false } }, later(day))
      journey = keepVisit(journey, record, reading(5), 'explore', null, LAND)
    }
    expect(journey.visits).toHaveLength(days.length)
    // By hand: day 10 is too soon, by day 112 the place has spoken four times, and on day 365 the first time is a year ago.
    expect(journey.visits.map((v) => v.counted)).toEqual([true, false, true, true, true, false, false, true])
  })

  it('knows how well a place was known before', () => {
    const deal = (family: number): Leg => ({ station: 'aqueduct', deal: { seed: 1, band: 2, family, free: false } })
    const { record } = visitTo(deal(0), NOW)
    const journey = keepVisit(newJourney(BORN), record, reading(5), 'explore', null, LAND)
    const known = (station: StationId, family: number): number => termsFor(journey, station, deal(family).deal, later(1), LAND).familiar
    // From the research on practice: one visit leaves 1 - exp(-0.8) = 0.55, and half of that for other tasks at the same place.
    expect(known('aqueduct', 0)).toBeCloseTo(0.55, 2)
    // What the page of a place believes about that is not taken over: the ledger works it out from the visits.
    expect(keepVisit(journey, { ...record, at: later(1), familiar: 0.9 }, reading(5), 'explore', null, LAND).visits[1]?.familiar).toBe(known('aqueduct', 0))
    expect(known('aqueduct', 1)).toBeCloseTo(0.275, 2)
    expect(known('mast', 0)).toBe(0)
    // Another place helps with 0.15 of it, if it shows what this one is built for: the pass asks for precision too, the aqueduct never for watching.
    const pass = keepVisit(newJourney(BORN), visitTo({ ...deal(0), station: 'watch' }, NOW).record, reading(5), 'explore', null, LAND)
    expect(termsFor(pass, 'aqueduct', deal(0).deal, later(1), LAND).familiar).toBeCloseTo(0.0826, 3)
    expect(known('watch', 0)).toBe(0)
    // Whether it counted makes no difference to what somebody knows.
    const uncounted = keepVisit(newJourney(BORN), { ...record, counts: false }, reading(5), 'explore', null, LAND)
    expect(uncounted.visits[0]?.counted).toBe(false)
    expect(termsFor(uncounted, 'aqueduct', deal(0).deal, later(1), LAND).familiar).toBe(known('aqueduct', 0))
  })

  it('counts what was played, also when somebody leaves before the end', () => {
    const { record } = visitTo({ station: 'caravan', deal: { seed: 1, band: 2, family: 0, free: false } }, NOW)
    const journey = newJourney(BORN)
    const kept = (more: Partial<StationRecord>, said = reading(1)): VisitRecord | undefined => keepVisit(journey, { ...record, ...more }, said, 'explore', null, LAND).visits[0]
    expect(kept({ dose: 0.3, finished: false })).toMatchObject({ counted: true, dose: 0.3 })
    // Nothing to count, nothing counted: that is not a visit that went badly.
    expect(kept({ dose: 0.05, finished: false }, reading(0, 0))?.counted).toBe(false)
    expect(kept({ deal: { ...record.deal, free: true } })?.counted).toBe(false)
    expect(kept({ counts: false })?.counted).toBe(false)
    const slow = kept({ conditions: { ...record.conditions, frameTime: 0.08 } })
    expect(slow?.counted).toBe(false)
    expect(slow?.reading.flags.map((f) => f.id)).toEqual(['slow-machine'])
    // The plain page needs no fast machine.
    expect(kept({ way: 'plain', conditions: { ...record.conditions, frameTime: 0.08 } })?.counted).toBe(true)
  })

  it('counts nothing for an application that was dealt otherwise', async () => {
    const { journey, candidacy } = await begin()
    const [leg] = candidacy.road.legs
    if (!leg) throw new Error('a road has a first stop')
    const { record, reading: said } = visitTo(leg, NOW)
    expect(keepVisit(journey, record, said, 'apply', candidacy.id, LAND).visits[0]?.counted).toBe(true)
    for (const deal of [{ ...leg.deal, seed: leg.deal.seed + 1 }, { ...leg.deal, band: 1 as const }, { ...leg.deal, family: leg.deal.family + 1 }]) expect(keepVisit(journey, { ...record, deal }, said, 'apply', candidacy.id, LAND).visits[0]?.counted).toBe(false)
    expect((await refusal(() => keepVisit(journey, record, said, 'apply', null, LAND))).en).toBe('A visit for an application has to say which one it is for.')
    await refusal(() => keepVisit(journey, record, said, 'explore', candidacy.id, LAND))
    await refusal(() => keepVisit(journey, record, said, 'apply', 'a-nobodyknows1', LAND))
  })

  it('keeps nothing twice', () => {
    const { record } = visitTo({ station: 'caravan', deal: { seed: 1, band: 2, family: 0, free: false } }, NOW)
    const once = keepVisit(newJourney(BORN), record, reading(5), 'explore', null, LAND)
    expect(keepVisit(once, record, reading(5), 'explore', null, LAND)).toBe(once)
    expect(keepVisit(once, { ...record, at: later(0.1) }, reading(5), 'explore', null, LAND).visits).toHaveLength(2)
  })

  it('asks nobody to practise what they have shown already', () => {
    const { record } = visitTo({ station: 'caravan', deal: { seed: 1, band: 2, family: 1, free: false } }, NOW)
    const known = (grasp: 'known' | 'shown' | 'missed' | undefined, family = 1): boolean => termsFor(keepVisit(newJourney(BORN), { ...record, conditions: { ...record.conditions, grasp } }, reading(5), 'explore', null, LAND), 'caravan', { ...record.deal, family }, later(40), LAND).known
    expect([known('shown'), known('known'), known('missed'), known(undefined), known('shown', 2)]).toEqual([true, true, false, false, false])
    // New rules have to be tried out like any others.
    const before = keepVisit(newJourney(BORN), { ...record, edition: record.edition + 1, conditions: { ...record.conditions, grasp: 'shown' } }, reading(5), 'explore', null, LAND)
    expect(termsFor(before, 'caravan', record.deal, later(40), LAND).known).toBe(false)
  })
})

describe('before somebody applies', () => {
  const been = (days: number, more: Partial<VisitRecord> = {}, band: 1 | 2 | 3 = 2): Journey => ({ ...newJourney(BORN), visits: [cisternVisit('v-earlier00001', { band }, { startedOn: later(-days), dose: 1, application: 'a-otherhouse01', ...more })] })

  it('tells what they will find on the road, in plain sentences', () => {
    const fresh = mayApply(newJourney(BORN), milkRound, NOW, LAND)
    expect(fresh).toMatchObject({ open: true, says: { en: 'Everything on this road is new to you.', fr: 'Tout est nouveau pour vous sur cette route.' } })
    expect(fresh.stops.map((s) => [s.station, s.state, s.from, s.answer, s.says.en])).toEqual([['cistern', 'new', null, null, 'The Cistern: new to you.'], ['caravan', 'new', null, null, 'One Day of Water: new to you.'], ['herald', 'new', null, null, 'The Three Ledges: new to you.']])

    const waiting = mayApply(been(10), milkRound, NOW, LAND)
    expect(waiting.says.en).toBe('You know 1 of the 3 places on this road.')
    expect(waiting.stops[0]).toMatchObject({ state: 'resting', from: '2027-02-07', answer: 'v-earlier00001' })
    expect(waiting.stops[0]?.says.en).toBe('The Cistern: you were there on 10 January. That visit can answer here, if you want it to. A new visit counts from 7 February. You can apply until 14 February, so there is time to wait.')

    const late = mayApply(been(1, {}, 1), milkRound, NOW, LAND)
    expect(late).toMatchObject({ open: true })
    expect(late.stops[0]).toMatchObject({ state: 'resting', from: '2027-02-16', answer: null })
    expect(late.stops[0]?.says.en).toMatch(/A new visit counts from 16 February\. Applications close before that\. The House will then read that nothing was measured here, and that this says nothing about you\.$/)

    // Whoever has an earlier visit that can answer hears of the short time too, but not that nothing would be told.
    const either = mayApply(been(1), milkRound, NOW, LAND)
    expect(either.stops[0]).toMatchObject({ state: 'resting', from: '2027-02-16', answer: 'v-earlier00001' })
    expect(either.stops[0]?.says.en).toBe('The Cistern: you were there on 19 January. That visit can answer here, if you want it to. A new visit counts from 16 February. Applications close before that.')

    // On the very last day a visit still counts, because the job is open until that day is over.
    const lastDay = mayApply(been(3), milkRound, NOW, LAND)
    expect(lastDay.stops[0]?.from).toBe(milkRound.pledge.closesOn)
    expect(lastDay.stops[0]?.says.en).toMatch(/A new visit counts from 14 February\. You can apply until 14 February, so there is time to wait\.$/)

    // The day that is named is that of the visit that can answer, not of a later one that cannot.
    const looked = been(2, { id: 'v-earlier00002', counted: false, purpose: 'explore', application: null, deal: { seed: 1, band: 2, family: 0, free: true } })
    const both = mayApply({ ...looked, visits: [...been(80).visits, ...looked.visits] }, milkRound, NOW, LAND)
    expect(both.stops[0]).toMatchObject({ state: 'known', answer: 'v-earlier00001' })
    expect(both.stops[0]?.says.en).toMatch(/^The Cistern: you were there on 1 November 2026\. That visit can answer here/)

    const known = mayApply(been(80), pumpRoom, NOW, LAND)
    expect(known.says.fr).toBe('Cette route mène à un seul lieu, et vous le connaissez.')
    expect(known.stops[0]).toMatchObject({ state: 'known', from: null, answer: 'v-earlier00001' })
    expect(known.stops[0]?.says.en).toBe('The Cistern: you were there on 1 November 2026. That visit can answer here, if you want it to. A new visit counts, and we take into account that you know the place.')
  })

  it('says why an application cannot be started, if it cannot', async () => {
    const why = (journey: Journey, job: Job, now = NOW, places = LAND): string | null => {
      const { open, says } = mayApply(journey, job, now, places)
      return open ? null : says.en
    }
    const { journey, candidacy } = await begin()
    expect(why(newJourney(BORN), milkRound)).toBeNull()
    expect(why(newJourney(BORN), milkRound, NOW, catalogue())).toMatch(/^One of the places of this quest is not open here\./)
    expect(why(journey, milkRound)).toBe('You have already started an application for this job. It waits where you left it.')
    expect(why(journey, pumpRoom)).toBeNull()
    expect(why({ ...journey, candidacies: [{ ...candidacy, state: 'sent', sentOn: later(3) }] }, milkRound, later(4))).toBe('You applied for this job on 23 January.')
    expect(why({ ...journey, candidacies: [{ ...candidacy, state: 'withdrawn' }] }, milkRound)).toBeNull()
    expect(why(newJourney(BORN), { ...milkRound, closedOn: '2027-01-19T12:00:00.000Z' })).toBe('Applications for this job closed on 19 January.')
  })

  it('keeps a job open until its last day is over everywhere on earth', () => {
    // On Baker Island, twelve hours behind Greenwich, the 14th of February ends at noon of the 15th.
    expect(closed(milkRound, '2027-02-15T11:59:59.000Z')).toBeNull()
    expect(closed(milkRound, '2027-02-15T12:00:00.000Z')?.en).toBe('Applications for this job closed on 14 February.')
  })
})

describe('an application', () => {
  it('goes from the notice to the answer', async () => {
    const started = await beginCandidacy(newJourney(BORN), dairy, pumpRoom, read(), ENTROPY, NOW)
    const { id } = started.candidacy
    expect(started.candidacy).toMatchObject({ state: 'playing', visits: [null], reused: [], sentOn: null, replies: [], person: { name: '', contact: '' } })
    let journey = keepKeys(started.journey, id, { publicKey: 'public', privateKey: { kty: 'EC' } })
    journey = playOn(journey, id, later(0.01))
    expect(nextStop(mine(journey, id))).toBeNull()
    expect(mine(journey, id).state).toBe('playing')
    journey = write(journey, id, { ...WORDS, why: 'J’ai grandi dans une ferme.', remarks: { cause: 'Mon écran s’est éteint une fois.' } })
    expect(mine(journey, id).state).toBe('ready')
    const dossier = composeDossier(mine(journey, id), journey.visits, later(1))
    expect(Dossier.parse(dossier)).toMatchObject({ application: id, replyKey: 'public', lang: 'fr', cards: [{ status: 'measured', remark: 'Mon écran s’est éteint une fois.' }, { status: 'measured' }] })
    journey = markSent(journey, id, later(1))
    expect(mine(journey, id)).toMatchObject({ state: 'sent', sentOn: later(1) })
    const reply = (kind: Reply['kind'], days: number): Reply => ({ application: id, house: dairy.id, job: pumpRoom.id, kind, on: later(days), words: 'Bonjour.', meeting: null, quest: null, reviewUntil: null })
    const states = (['received', 'invited', 'hired'] as const).map((kind, i) => {
      journey = takeReply(journey, reply(kind, 2 + i))
      expect(() => Journey.parse(JSON.parse(JSON.stringify(journey)))).not.toThrow()
      return mine(journey, id).state
    })
    expect(states).toEqual(['sent', 'invited', 'hired'])
  })

  it('begins with the notice of today, for an open job, with numbers that nobody could know', async () => {
    const journey = newJourney(BORN)
    const go = (more: { house?: House; job?: Job; notice?: Candidacy['notice']; at?: string }): Promise<unknown> => beginCandidacy(journey, more.house ?? dairy, more.job ?? milkRound, more.notice ?? read(), ENTROPY, more.at ?? NOW, LAND)
    expect((await refusal(() => go({ notice: { ...read(), edition: NOTICE_EDITION + 1 } }))).en).toBe('The text about this quest has changed since you read it. Please read it again before you start.')
    await refusal(() => go({ notice: read(later(1)) }))
    await refusal(() => go({ house: { ...dairy, id: 'h-anotherhouse' } }))
    await refusal(() => go({ at: '2027-02-16T00:00:00.000Z', notice: read() }))
    expect((await refusal(() => beginCandidacy(journey, dairy, milkRound, read(), ENTROPY, NOW, catalogue()))).en).toMatch(/^One of the places of this quest is not open here\./)
    // Not something a person could do wrong, so it is no sentence for them.
    await expect(beginCandidacy(journey, dairy, milkRound, read(), new Uint8Array(8), NOW, LAND)).rejects.toThrow(/16 fresh bytes/)
    expect(journey.candidacies).toEqual([])
  })

  it('deals everybody the same places at the same level, and other tasks', async () => {
    const roads = await Promise.all(Array.from({ length: 30 }, (_, i) => begin(newJourney(BORN), milkRound, NOW, Uint8Array.from({ length: 32 }, (_, k) => (i * 7 + k * k) % 256)).then((b) => b.candidacy.road)))
    for (const road of roads) {
      expect(road.legs.map((l) => [l.station, l.deal.band, l.deal.free])).toEqual(milkRound.quest.stops.map((s) => [s.station, s.band, false]))
      expect(await sealHolds(road)).toBe(true)
    }
    expect(new Set(roads.map((r) => r.legs[0]?.deal.seed)).size).toBe(30)
  })

  it('deals tasks that somebody has not met yet', async () => {
    const families = LAND.find((p) => p.station === 'cistern')?.families.map((_, i) => i) ?? []
    expect(families.length).toBeGreaterThan(1)
    for (const left of families) for (let i = 0; i < 6; i++) {
      const visits = families.filter((f) => f !== left).map((family) => cisternVisit(`v-00000000000${family}`, { family }, { startedOn: later(-100 - family), purpose: 'explore', application: null }))
      const { candidacy } = await begin({ ...newJourney(BORN), visits }, pumpRoom)
      expect(candidacy.road.legs[0]?.deal.family).toBe(left)
    }
  })

  it('can be left at any point and taken up on another day, on any page that kept it', async () => {
    const started = await begin()
    const { id } = started.candidacy
    let journey = playOn(started.journey, id, later(0.01))
    for (const [index, day] of [[1, 3], [2, 9]] as const) {
      // The device is switched off, and everything comes back from what was written down.
      journey = Journey.parse(JSON.parse(JSON.stringify(journey)))
      const next = await takeUp(mine(journey, id))
      expect(next).toMatchObject({ index, stop: milkRound.quest.stops[index], leg: started.candidacy.road.legs[index], night: index === milkRound.quest.nightAfter })
      journey = playOn(journey, id, later(day))
    }
    expect(await takeUp(mine(journey, id))).toBeNull()
    expect(mine(journey, id).visits).toEqual(journey.visits.map((v) => v.id))
    expect(journey.visits.every((v) => v.counted)).toBe(true)
    expect((await refusal(() => settleStop(journey, id, journey.visits[0]?.id ?? ''))).en).toBe('All the places of this road are behind you.')
  })

  it('notices a road that is not the one that was dealt', async () => {
    const { candidacy } = await begin()
    const { road } = candidacy
    for (const other of [{ ...road, legs: road.legs.map((l) => ({ ...l, deal: { ...l.deal, band: 1 as const } })) }, { ...road, legs: road.legs.toReversed() }, { ...road, application: 'a-somebodyelse' }, { ...road, job: pumpRoom.id }]) {
      expect((await refusal(() => takeUp({ ...candidacy, road: other }))).en).toMatch(/^This road is no longer the one that was dealt to you/)
    }
    // A road can be whole and still not be the one of this application, or not the one of this job.
    const another = (await begin()).candidacy.road
    const elsewhere = await dealRoad(pumpRoom, candidacy.id, ENTROPY, [], LAND)
    for (const whole of [another, elsewhere]) {
      expect(await sealHolds(whole)).toBe(true)
      await refusal(() => takeUp({ ...candidacy, road: whole }))
    }
  })

  it('goes from place to place, and a visit answers only for its own stop', async () => {
    const { journey, candidacy } = await begin()
    const second = candidacy.road.legs[1]
    if (!second) throw new Error('this road has three stops')
    const { record, reading: said } = visitTo(second, NOW)
    const ahead = keepVisit(journey, record, said, 'apply', candidacy.id, LAND)
    const visit = ahead.visits[0]?.id ?? ''
    expect((await refusal(() => settleStop(ahead, candidacy.id, visit))).en).toBe('This visit does not belong to the next stop of this road.')
    await refusal(() => settleStop(ahead, candidacy.id, 'v-neverhappened'))
    await refusal(() => settleStop(ahead, 'a-nobodyknows1', visit))
    // Somebody else's application, played the same way.
    const free = keepVisit(journey, visitTo(candidacy.road.legs[0] ?? second, NOW).record, said, 'explore', null, LAND)
    await refusal(() => settleStop(free, candidacy.id, free.visits[0]?.id ?? ''))
    // Once the first place is behind, the visit to the second fits.
    const both = settleStop(playOn(ahead, candidacy.id, later(1)), candidacy.id, visit)
    expect(nextStop(mine(both, candidacy.id))?.index).toBe(2)
  })

  it('lets nobody be stuck with a slow machine, and nobody pass over a visit that counts', async () => {
    const { journey, candidacy } = await begin()
    const { id, road } = candidacy
    const [leg] = road.legs
    if (!leg) throw new Error('a road has a first stop')
    const slow = visitTo(leg, NOW, { conditions: { frameTime: 0.1, device: 'keyboard', lang: 'fr', away: 0 } })
    const once = keepVisit(journey, slow.record, slow.reading, 'apply', id, LAND)
    const spoiled = once.visits[0]?.id ?? ''
    expect(once.visits[0]?.counted).toBe(false)
    expect(mine(settleStop(once, id, spoiled), id).visits[0]).toBe(spoiled)
    // Played again on a page that needs no fast machine: now that one answers.
    const plain = visitTo(leg, later(0.1), { way: 'plain' })
    const twice = keepVisit(once, plain.record, plain.reading, 'apply', id, LAND)
    expect(twice.visits[1]?.counted).toBe(true)
    expect((await refusal(() => settleStop(twice, id, spoiled))).en).toBe('You have a visit here that counts, so that one answers.')
    expect(mine(settleStop(twice, id, twice.visits[1]?.id ?? ''), id).visits[0]).toBe(twice.visits[1]?.id)
  })

  it('is added to the newest journey, and only once', async () => {
    const { candidacy } = await begin()
    const { record } = visitTo({ station: 'mast', deal: { seed: 1, band: 2, family: 0, free: false } }, NOW)
    const grown = keepVisit(newJourney(BORN), record, reading(3), 'explore', null, LAND)
    const added = addCandidacy(grown, candidacy, LAND)
    expect(added.visits).toHaveLength(1)
    expect(addCandidacy(added, candidacy, LAND)).toBe(added)
    expect((await refusal(() => addCandidacy(added, { ...candidacy, id: 'a-secondtry001' }, LAND))).en).toMatch(/^You have already started/)
  })

  it('keeps its first pair of keys', async () => {
    const { journey, candidacy } = await begin()
    const keyed = keepKeys(journey, candidacy.id, { publicKey: 'one', privateKey: {} })
    await refusal(() => keepKeys(keyed, candidacy.id, { publicKey: 'two', privateKey: {} }))
    expect(mine(keyed, candidacy.id).keys?.publicKey).toBe('one')
  })
})

describe('the second gate', () => {
  const HOURS = '2027-01-20T10:00:00.000Z'
  const base = cisternVisit('v-earlier00001', { band: 2 }, { application: 'a-otherhouse01', dose: 1, startedOn: HOURS })
  const now = later(400, HOURS)
  const job: Job = { ...pumpRoom, publishedOn: later(390, HOURS), pledge: { ...pumpRoom.pledge, closesOn: '2028-04-01', readingOn: '2028-04-02', answersBy: '2028-05-01' } }
  const open = async (visits: VisitRecord[]): Promise<{ journey: Journey; id: string }> => {
    const { journey, candidacy } = await beginCandidacy({ ...newJourney(BORN), visits }, dairy, job, read(now), ENTROPY, now, LAND)
    return { journey, id: candidacy.id }
  }

  it('opens for the same place, edition and level, played to its end, not freely, within twelve months, and for nothing else', async () => {
    const { journey, id } = await open([])
    let fits = 0
    for (const station of ['cistern', 'oasis'] as const) for (const edition of [base.edition, base.edition - 1]) for (const band of [2, 3] as const) for (const free of [false, true]) for (const counted of [true, false]) for (const dose of [1, 0.6]) for (const age of [-1, 0, 28, 365, 366]) {
      const visit: VisitRecord = { ...base, station, edition, deal: { ...base.deal, band, free }, counted, dose, startedOn: later(-age, now) }
      const earlier = { ...journey, visits: [visit] }
      const should = station === 'cistern' && edition === base.edition && band === 2 && !free && counted && dose === 1 && age >= 0 && age <= 365
      expect(reusable(earlier, id, now, LAND)?.visit.id ?? null, JSON.stringify({ station, edition, band, free, counted, dose, age })).toBe(should ? visit.id : null)
      if (should) fits++
      else await refusal(() => reuse(earlier, id, visit.id, now, LAND))
    }
    expect(fits).toBe(3)
  })

  it('never opens by itself', async () => {
    const visit = { ...base, startedOn: later(-60, now) }
    const { journey, id } = await open([visit])
    expect(mine(journey, id)).toMatchObject({ visits: [null], reused: [] })
    expect(nextStop(mine(journey, id))?.index).toBe(0)
    const offer = reusable(journey, id, now, LAND)
    // The day of the visit, who will read what, and what happens if the gate stays closed.
    expect(offer?.says.en).toBe('The Cistern: you were there on 26 December 2027. If you open this gate, that visit answers here too. Laiterie du Vallon will then read the notes from it, with your application for this job: Responsable de la tournée du lait. If you leave the gate closed, nothing about that visit is sent. You can also play the place again, with other tasks.')
    expect(composeDossier({ ...mine(journey, id), ...WORDS, answers: [], person: WORDS.person }, journey.visits, now).proof).toEqual([])
    const opened = reuse(journey, id, visit.id, now, LAND)
    expect(mine(opened, id)).toMatchObject({ visits: [visit.id], reused: [0] })
    expect(opened.visits).toEqual(journey.visits)
    await refusal(() => reuse(opened, id, visit.id, now, LAND))
  })

  it('offers the latest visit, never the best one', async () => {
    const best = { ...base, startedOn: later(-90, now), reading: { ...base.reading, evidence: base.reading.evidence.map((e) => ({ ...e, hits: e.of })) } }
    const latest = { ...base, id: 'v-earlier00002', startedOn: later(-40, now), reading: { ...base.reading, evidence: base.reading.evidence.map((e) => ({ ...e, hits: 0 })) } }
    for (const visits of [[best, latest], [latest, best]]) {
      const { journey, id } = await open(visits)
      expect(reusable(journey, id, now, LAND)?.visit.id).toBe(latest.id)
      expect((await refusal(() => reuse(journey, id, best.id, now, LAND))).en).toMatch(/It has to be your latest one in this place/)
    }
    // While a new visit cannot count yet, the gate says from which day one can.
    const { journey, id } = await open([{ ...base, startedOn: later(-10, now) }])
    expect(reusable(journey, id, now, LAND)?.says.en).toMatch(/A new visit there counts from 13 March\.$/)
  })

  it('stays closed once somebody has played the stop for this application', async () => {
    const { journey, id } = await open([{ ...base, startedOn: later(-60, now) }])
    const [leg] = mine(journey, id).road.legs
    if (!leg) throw new Error('a road has a first stop')
    const { record, reading: said } = visitTo(leg, now)
    const kept = keepVisit(journey, record, said, 'apply', id, LAND)
    expect(kept.visits.at(-1)?.counted).toBe(true)
    expect(reusable(kept, id, now, LAND)).toBeNull()
    await refusal(() => reuse(kept, id, base.id, now, LAND))
  })

  it('is not there any more once an application was taken back or has arrived', async () => {
    const { journey, id } = await open([{ ...base, startedOn: later(-60, now) }])
    expect(reusable(journey, id, now, LAND)).not.toBeNull()
    expect(reusable(withdraw(journey, id), id, now, LAND)).toBeNull()
    // A device can come back from an older copy and not know that the application was finished and sent.
    const arrived = takeReply(journey, { application: id, house: dairy.id, job: job.id, kind: 'received', on: now, words: 'Bonjour.', meeting: null, quest: null, reviewUntil: null })
    expect(nextStop(mine(arrived, id))?.index).toBe(0)
    expect(reusable(arrived, id, now, LAND)).toBeNull()
  })

  it('lets a visit answer for one stop only, should a job ever lead to the same place twice', async () => {
    const twice: Job = { ...job, quest: { ...job.quest, stops: [...job.quest.stops, ...job.quest.stops] } }
    const earlier = { ...base, startedOn: later(-60, now) }
    const { journey, candidacy: { id } } = await beginCandidacy({ ...newJourney(BORN), visits: [earlier] }, dairy, twice, read(now), ENTROPY, now, LAND)
    const opened = reuse(journey, id, earlier.id, now, LAND)
    const played = playOn({ ...journey, visits: [] }, id, now)
    for (const after of [opened, played]) {
      expect(nextStop(mine(after, id))?.index).toBe(1)
      expect(reusable(after, id, now, LAND)).toBeNull()
    }
    // With another visit of their own the gate is there again.
    const other = { ...earlier, id: 'v-earlier00002', startedOn: later(-100, now) }
    expect(reusable({ ...opened, visits: [...opened.visits, other] }, id, now, LAND)?.visit.id).toBe(other.id)
  })
})

describe('what somebody writes', () => {
  it('is kept as it was typed, and can be changed until it is sent', async () => {
    const { journey, candidacy } = await begin()
    const { id } = candidacy
    const once = write(journey, id, { why: '  Parce que.  ', answers: { q2: 'Oui' }, remarks: { cause: 'Un bruit.', briefing: 'Rien.' } })
    expect(mine(once, id)).toMatchObject({ why: '  Parce que.  ', answers: [{ question: 'q1', text: '' }, { question: 'q2', text: 'Oui' }], remarks: { cause: 'Un bruit.', briefing: 'Rien.' }, state: 'playing' })
    const again = write(once, id, { answers: { q1: 'Non' }, person: { name: 'Awa Diallo' }, remarks: { cause: '' } })
    expect(mine(again, id)).toMatchObject({ why: '  Parce que.  ', answers: [{ question: 'q1', text: 'Non' }, { question: 'q2', text: 'Oui' }], person: { name: 'Awa Diallo', contact: '' } })
    expect(mine(again, id).remarks).toEqual({ briefing: 'Rien.' })
    expect(write(again, id, {})).toEqual(again)
    await refusal(() => write(journey, id, { answers: { q9: 'Quoi' } }))
    await refusal(() => write(journey, id, { remarks: { ideas: 'Rien' } }))
    await refusal(() => write(journey, id, { dayOne: [...WORDS.dayOne, { answer: 'yes', words: '' }] }))
    // Nobody types their name twice, and nobody's old application changes with it.
    const next = await begin(again, pumpRoom)
    expect(next.candidacy.person).toEqual({ name: 'Awa Diallo', contact: '' })
    // It is the latest one that is taken over, should somebody have moved in the meantime.
    const moved = write(next.journey, next.candidacy.id, { person: { contact: 'awa@example.org' } })
    expect(mine(moved, id).person.contact).toBe('')
    const third = await begin(moved, { ...milkRound, id: 'j-anotherjob01' })
    expect(third.candidacy.person).toEqual({ name: 'Awa Diallo', contact: 'awa@example.org' })
  })

  it('has as much room as the models give, and says so', async () => {
    const { journey, candidacy } = await begin()
    const { id } = candidacy
    const text = (n: number): string => 'x'.repeat(n)
    const steps: Array<[number, (t: string) => Journey]> = [
      [ROOM.why, (t) => write(journey, id, { why: t })],
      [ROOM.answer, (t) => write(journey, id, { answers: { q1: t } })],
      [ROOM.dayOne, (t) => write(journey, id, { dayOne: [{ answer: 'talk', words: t }] })],
      [ROOM.remark, (t) => write(journey, id, { remarks: { cause: t } })],
      [ROOM.name, (t) => write(journey, id, { person: { name: t } })],
      [ROOM.contact, (t) => write(journey, id, { person: { contact: t } })],
    ]
    expect(ROOM).toEqual({ why: 1200, answer: 3000, dayOne: 400, remark: 600, name: 80, contact: 200 })
    for (const [room, step] of steps) {
      expect(() => Candidacy.parse(mine(step(text(room)), id))).not.toThrow()
      expect((await refusal(() => step(text(room + 1)))).en).toContain(`${(room + 1).toLocaleString('en-GB')}.`)
    }
    const { name, contact } = Dossier.shape.person.shape
    expect([name.safeParse(text(ROOM.name)).success, name.safeParse(text(ROOM.name + 1)).success, contact.safeParse(text(ROOM.contact)).success, contact.safeParse(text(ROOM.contact + 1)).success]).toEqual([true, false, true, false])
  })

  it('is asked for thing by thing, and why the work draws somebody never is', async () => {
    const { journey, candidacy } = await begin(newJourney(BORN), pumpRoom)
    const { id } = candidacy
    expect(missing(candidacy).map((t) => t.en)).toEqual([
      'One place of this road is still ahead.',
      `This question has no answer yet: “${milkRound.questions[0]?.ask}”`,
      `This question has no answer yet: “${milkRound.questions[1]?.ask}”`,
      'Say of everything that must be true on the first day whether it is, or whether you want to talk about it.',
      'Your name is missing.',
      'The House needs an address or a telephone number to answer you.',
    ])
    expect((await refusal(() => markSent(journey, id, NOW))).en).toMatch(/^Something is still missing\. One place/)
    let whole = playOn(journey, id, later(0.01))
    // Blanks are no answer, and one more thing each time is one sentence fewer.
    whole = write(whole, id, { ...WORDS, answers: { q1: '   ', q2: 'Oui' }, person: { name: ' A ', contact: '' } })
    expect(missing(mine(whole, id))).toHaveLength(3)
    whole = write(whole, id, WORDS)
    expect(missing(mine(whole, id))).toEqual([])
    expect(ready(mine(whole, id))).toBe(true)
    expect(mine(whole, id)).toMatchObject({ why: '', state: 'ready' })
    // What is taken out again is missing again.
    expect(mine(write(whole, id, { answers: { q1: '' } }), id).state).toBe('playing')
    expect(missing(mine(write(whole, id, { dayOne: WORDS.dayOne.slice(0, 1) }), id)).map((t) => t.en)).toEqual(['Say of everything that must be true on the first day whether it is, or whether you want to talk about it.'])
    expect(missing(mine(write(whole, id, { person: { contact: ' a ' } }), id)).map((t) => t.en)).toEqual(['The House needs an address or a telephone number to answer you.'])
    expect((await refusal(() => markSent(whole, id, '2027-03-01T00:00:00.000Z'))).en).toBe('Applications for this job closed on 14 February.')
  })

  it('stays as it is once it was sent, and the House can still be reached', async () => {
    const { journey, candidacy } = await begin(newJourney(BORN), pumpRoom)
    const { id } = candidacy
    const sent = markSent(write(playOn(journey, id, later(0.01)), id, WORDS), id, later(1))
    for (const step of [() => write(sent, id, { why: 'Encore' }), () => markSent(sent, id, later(2)), () => settleStop(sent, id, sent.visits[0]?.id ?? ''), () => reuse(sent, id, 'v-earlier00001', later(2), LAND), () => choose(sent, id, 'round'), () => keepKeys(sent, id, { publicKey: 'x', privateKey: {} })]) {
      expect((await refusal(step)).en).toBe(`You sent this application on 21 January 2027, so it can no longer be changed. For anything else, write to ${dairy.contact.email}.`)
    }
    expect(reusable(sent, id, later(2), LAND)).toBeNull()
  })
})

describe('the answer of a House', () => {
  const at = (kind: Reply['kind'], day: number): Reply => ({ application: 'a-milkround001', house: dairy.id, job: milkRound.id, kind, on: later(day), words: 'Bonjour.', meeting: null, quest: null, reviewUntil: null })
  const journey: Journey = { ...newJourney(BORN), candidacies: [applying(milkRound, [null, null, null], { state: 'sent', sentOn: NOW })] }
  const after = (replies: Reply[], from = journey): Candidacy => mine(replies.reduce(takeReply, from), 'a-milkround001')

  it('counts once, in whatever order the answers arrive', () => {
    const rng = createRng('post')
    // Which state each story ends in, by hand.
    const stories: Array<[Reply[], Candidacy['state']]> = [
      [[at('received', 1)], 'sent'],
      [[at('received', 1), at('invited', 5)], 'invited'],
      [[at('received', 1), at('invited', 5), at('hired', 9)], 'hired'],
      [[at('received', 1), at('declined', 5)], 'declined'],
      // Somebody else looked again: they kept the decision, or took it back and everything is open until the next one.
      [[at('received', 1), at('declined', 5), at('declined', 20)], 'declined'],
      [[at('received', 1), at('declined', 5), at('received', 20)], 'sent'],
      [[at('received', 1), at('declined', 5), at('received', 20), at('invited', 24)], 'invited'],
      [[at('received', 1), at('invited', 3), at('declined', 5), at('received', 20), at('hired', 24)], 'hired'],
      [[at('invited', 5), at('closed', 9)], 'declined'],
      [[at('hired', 5), at('closed', 9)], 'hired'],
    ]
    for (const [replies, state] of stories) for (let i = 0; i < 20; i++) {
      const arrived = after(rng.shuffle([...replies, ...replies, rng.pick(replies)]))
      expect(arrived.state).toBe(state)
      expect(arrived.replies).toEqual(replies)
    }
    expect(takeReply(takeReply(journey, at('invited', 5)), at('invited', 5)).candidacies).toEqual(takeReply(journey, at('invited', 5)).candidacies)
  })

  it('is kept next to another one of the same moment', () => {
    const both = after([at('received', 3), at('invited', 3)])
    expect(both.replies.map((r) => r.kind)).toEqual(['received', 'invited'])
    expect(both.state).toBe('invited')
  })

  it('proves that an application arrived, even if this device had not noted it', () => {
    const { sentOn, state } = after([at('received', 2)], { ...journey, candidacies: [applying(milkRound, [null, null, null], { state: 'ready' })] })
    expect({ sentOn, state }).toEqual({ sentOn: later(2), state: 'sent' })
  })

  it('is refused when it belongs to another application', async () => {
    await refusal(() => takeReply(journey, { ...at('hired', 3), house: 'h-anotherhouse' }))
    await refusal(() => takeReply(journey, { ...at('hired', 3), job: pumpRoom.id }))
    expect((await refusal(() => takeReply(journey, { ...at('hired', 3), application: 'a-nobodyknows1' }))).en).toBe('This application is not on this device.')
  })

  it('can be forestalled: an application can be taken back until the House has decided, and what was done stays', async () => {
    const started = await begin()
    const played = playOn(started.journey, started.candidacy.id, later(0.01))
    const back = withdraw(played, started.candidacy.id)
    expect(mine(back, started.candidacy.id).state).toBe('withdrawn')
    expect(back.visits).toEqual(played.visits)
    for (const step of [() => withdraw(back, started.candidacy.id), () => write(back, started.candidacy.id, {}), () => markSent(back, started.candidacy.id, NOW)]) expect((await refusal(step)).en).toBe('You have taken this application back.')
    expect(reusable(back, started.candidacy.id, NOW, LAND)).toBeNull()
    // They may start again, and the place already played can answer there.
    const second = await begin(back, milkRound, later(1))
    expect(second.journey.candidacies).toHaveLength(2)
    expect(reusable(second.journey, second.candidacy.id, later(1), LAND)?.visit.id).toBe(played.visits[0]?.id)
    // A late answer does not bring it back to life.
    expect(after([at('invited', 5)], withdraw(journey, 'a-milkround001')).state).toBe('withdrawn')
    for (const kind of ['hired', 'declined'] as const) expect((await refusal(() => withdraw(takeReply(journey, at(kind, 5)), 'a-milkround001'))).en).toContain(dairy.contact.email)
    const open = [[at('invited', 5)], [at('declined', 5), at('received', 20)]].map((replies) => replies.reduce(takeReply, journey))
    for (const j of open) expect(mine(withdraw(j, 'a-milkround001'), 'a-milkround001').state).toBe('withdrawn')
  })
})

describe('the small question of the night', () => {
  const night: Job = { ...milkRound, id: 'j-withanight01', quest: { ...milkRound.quest, story: 'handover', nightAfter: 2 } }

  it('is asked when night falls, and has no consequence but a line in the letter', async () => {
    const started = await begin(newJourney(BORN), night)
    const { id } = started.candidacy
    let journey = started.journey
    const [way] = NIGHTS.handover.ways
    if (!way) throw new Error('a night has two ways')
    for (const day of [0, 1]) {
      expect((await refusal(() => choose(journey, id, way.id))).en).toBe('Night has not fallen on this road.')
      expect(nextStop(mine(journey, id))?.night).toBe(false)
      journey = playOn(journey, id, later(day))
    }
    expect(nextStop(mine(journey, id))).toMatchObject({ index: 2, night: true })
    await refusal(() => choose(journey, id, 'a third way'))
    const chosen = choose(journey, id, way.id)
    expect(nextStop(mine(chosen, id))).toEqual(nextStop(mine(journey, id)))
    const [told, silent] = [chosen, journey].map((j) => drawLetter(mine(playOn(j, id, later(2)), id), LAND))
    const differs = told?.panels.flatMap((p, i) => (JSON.stringify(p) === JSON.stringify(silent?.panels[i]) ? [] : [p.scene]))
    expect(differs).toEqual(['night'])
    // A road without a night has no such question, and does not begin with one either.
    const short = await begin(newJourney(BORN), pumpRoom)
    expect(pumpRoom.quest.nightAfter).toBe(0)
    expect(nextStop(short.candidacy)).toMatchObject({ index: 0, night: false })
    await refusal(() => choose(short.journey, short.candidacy.id, 'through'))
  })
})

/* ───────── the notice ───────── */

describe('the notice', () => {
  const wordsOf = (notice: Notice, language: 'en' | 'fr'): string => [notice.title, notice.more, notice.read, notice.start, notice.plain, notice.later, ...[...notice.short, ...notice.full].flatMap((p) => [p.name, ...p.says])].map((t) => t[language]).join('\n')
  const real = noticeFor(dairy, milkRound, LAND)

  /** What the law and our own promises ask to be said before the first step that counts, and how it is said. */
  const ASKED: Array<[string, RegExp, RegExp]> = [
    ['who hires, where, and since when', /Responsable de la tournée du lait, Laiterie du Vallon, Bulle et les fermes autour\. Published on 18 January 2027/, /Publié le 18 janvier 2027/],
    ['who made the quest', /The quest is made by WorkHub/, /La quête est faite par WorkHub/],
    ['what is recorded', /Your choices and what came of them, in these places: The Cistern, One Day of Water, The Three Ledges/, /Vos choix et ce qu’ils ont donné, dans ces lieux/],
    ['what is never recorded', /your voice, your face, where you are/, /votre voix, votre visage, l’endroit où vous êtes/],
    ['who reads what, and when', /The people who hire at Laiterie du Vallon\. While you play they see your name, your progress, when you were last there, and short notes on these skills\. The notes have no total[^]*They first read your written answers without your name/, /Pendant que vous jouez, elles voient votre nom, les lieux que vous avez terminés[^]*Vos réponses écrites n’arrivent que lorsque vous les envoyez, et sont d’abord lues sans votre nom/],
    ['who decides, and that the quest does not', /Maude Corminboeuf, Cheffe d’exploitation\. An invitation depends on your written answers, never on the quest\.[^]*The quest alone never decides/, /Une invitation dépend de vos réponses écrites, jamais de la quête\.[^]*La quête seule ne décide jamais/],
    ['by when there is an answer, and what is in it', /You have an answer by 5 March 2027, with the reason/, /au plus tard le 5 mars 2027, avec la raison/],
    ['every method by which people are chosen', /Interviews promised: 6, if that many people are suitable\. If more are, Laiterie du Vallon may make a short call first, or draw lots/, /Entretiens promis : 6, si autant de personnes conviennent\. S’il y en a davantage, Laiterie du Vallon peut d’abord passer un court appel, ou tirer au sort/],
    ['when all of this happens', /From 15 February 2027, Laiterie du Vallon reads all written answers together, one question after the other, without names/, /À partir du 15 février 2027, Laiterie du Vallon lit toutes les réponses écrites ensemble/],
    ['what part the quest plays in the end', /says what part the quest played/, /dit quel rôle la quête a joué/],
    ['how strong the evidence is', /Exploratory\. Nobody has shown yet what these places say about doing this job/, /Exploratoire\. Personne n’a encore montré/],
    ['how long it takes', /about 45.minutes/, /environ 45.minutes/],
    ['whether time counts', /The clock counts only in places that say so/, /Le temps ne compte que dans les lieux qui l’annoncent/],
    ['that it can be interrupted', /go on another day, until 14 February 2027/, /reprendre un autre jour, jusqu’au 14 février 2027/],
    ['the other way in, and that it counts the same', /plain pages, without the game\. They count the same\. You can change over at every place and need no reason/, /pages simples, sans le jeu\. Elles comptent autant/],
    ['help for hands, eyes and camera', /press a key once instead of holding it/, /appuyer une fois au lieu de garder une touche enfoncée/],
    ['how long it is kept', /until three months after its answer, at the latest until 5 June 2027/, /jusqu’à trois mois après sa réponse, au plus tard jusqu’au 5 juin 2027/],
    ['what is deleted after that, and what may stay', /Your name, your address and what you wrote are deleted then\. The notes, the ratings, the decision and this text may stay in a closed archive for up to five years/, /Votre nom, votre adresse et ce que vous avez écrit sont alors supprimés\. Les notes, les évaluations, la décision et ce texte peuvent rester/],
    ['access, copy, correction, deletion, objection', /To see your data, to have a copy, to have it corrected or deleted, and that it is no longer used/, /Voir vos données, en avoir une copie, les faire corriger ou supprimer/],
    ['another look by a person', /ask for more about the reasons\. You can also ask, once, for somebody else to look at your application again/, /demander, une seule fois, qu’une autre personne relise votre candidature/],
    ['where to complain', /the CNIL in France, the Federal Data Protection and Information Commissioner in Switzerland, the ICO in Britain/, /la CNIL en France, le Préposé fédéral/],
    ['how to reach the House', /You reach Maude Corminboeuf at maude\.corminboeuf@laiterie-du-vallon\.example/, /Pour joindre Maude Corminboeuf/],
    ['how to reach whoever looks after the data', /Yvan Pasquier, donnees@laiterie-du-vallon\.example, Route de la Gruyère 14, 1630 Bulle/, /Yvan Pasquier, donnees@/],
    ['how to reach us', /Its front page says who is behind it and how to write to them/, /Sa page d’accueil dit qui est derrière/],
    ['who answers for what', /WorkHub built the places, counts what is done there and answers for the rules/, /WorkHub a construit les lieux, compte ce qui s’y fait et répond des règles/],
    ['on what ground', /GDPR, article 6\.1 b[^]*it has an interest in choosing with care[^]*GDPR, article 6\.1 f\)\. You can object/, /RGPD, article 6\.1 b[^]*RGPD, article 6\.1 f/],
    ['that nobody is asked to consent', /You are not asked to consent/, /On ne vous demande pas votre consentement/],
    ['what is optional, and that leaving it out costs nothing', /Nobody will hold it against you/, /Personne ne vous en tiendra rigueur/],
    ['what is needed, and what happens without it', /Without them the application cannot be sent/, /Sans cela, la candidature ne peut pas partir/],
    ['where it goes', /Laiterie du Vallon is in Bulle, Suisse\. Your application goes there and nowhere else/, /se trouve ici : Bulle, Suisse/],
    ['whether a machine judges', /No AI watches you, judges you or talks with you/, /Aucune IA ne vous observe, ne vous juge ni ne vous parle/],
    ['that empty is not low', /told as not measured\. That says nothing about you/, /signalé comme non mesuré\. Cela ne dit rien de vous/],
    ['that research is a separate question', /Taking part in research is a separate question\. It is off until you switch it on/, /Participer à la recherche est une autre question\. C’est désactivé tant que vous ne l’activez pas/],
    ['whom to write to when neither way works', /If neither the game nor the plain pages work for you, write to maude\.corminboeuf@laiterie-du-vallon\.example\. You do not have to say why/, /Si ni le jeu ni les pages simples ne vous conviennent, écrivez à maude\.corminboeuf@/],
    ['what a mailbox learns while somebody plays', /the mailbox gets a fingerprint of your record from time to time while you play\. Nothing can be read from it/, /celle-ci reçoit de temps en temps une empreinte de votre enregistrement pendant que vous jouez\. On ne peut rien y lire/],
    ['what an earlier visit may do', /You decide that yourself, at the place\. Until then nothing about it is sent/, /C’est vous qui le décidez/],
    ['that practice is taken into account', /Two visits that count lie at least 28 days apart/, /séparées d’au moins 28 jours/],
  ]

  it('says everything that has to be said before the first step that counts, in both languages', () => {
    const [en, fr] = [wordsOf(real, 'en'), wordsOf(real, 'fr')]
    for (const [what, english, french] of ASKED) {
      expect(en, what).toMatch(english)
      expect(fr, what).toMatch(french)
    }
    for (const { facet: id, task } of milkRound.needs) for (const [language, words] of [['en', en], ['fr', fr]] as const) {
      expect(words).toContain(facet(id).name[language])
      expect(words).toContain(String(task))
    }
    for (const { station: s } of milkRound.quest.stops) expect(en).toContain(LAND.find((p) => p.station === s)?.notice.en)
    expect(real.edition).toBe(NOTICE_EDITION)
  })

  it('has a short part that says the main things, and a full one behind a door', () => {
    expect(real.short.map((p) => p.id)).toEqual(['job', 'skills', 'record', 'never', 'who', 'decides', 'known', 'time', 'other', 'data'])
    const words = (parts: Notice['short']): number => parts.flatMap((p) => p.says).map((t) => t.en.split(/\s+/).length).reduce((a, b) => a + b, 0)
    // Two to three minutes for somebody who reads slowly.
    expect(words(real.short)).toBeLessThan(420)
    expect(new Set([...real.short, ...real.full].map((p) => p.id)).size).toBe(real.short.length + real.full.length)
    // It is read, never agreed to.
    expect(real.read).toEqual({ en: 'I have read this', fr: 'J’ai lu ce texte' })
    expect(wordsOf(real, 'en')).not.toMatch(/I agree|accept/i)
  })

  it('leaves no gap, for no House and in no language', () => {
    const offers = [...exampleOffers(LAND, NOW), { house: dairy, job: milkRound }, { house: { ...dairy, privacy: null }, job: pumpRoom }]
    expect(offers.length).toBeGreaterThan(10)
    for (const { house, job } of offers) {
      const notice = noticeFor(house, job, LAND)
      for (const language of ['en', 'fr'] as const) {
        const words = wordsOf(notice, language)
        expect(words, `${house.name}, ${language}`).not.toMatch(/[{}]|undefined|\bnull\b|NaN|Invalid|, ,|\. \./)
        expect(words).toContain(house.name)
        expect(words).toContain('WorkHub')
      }
      for (const part of [...notice.short, ...notice.full]) expect(part.says.length, part.id).toBeGreaterThan(0)
    }
  })

  it('tells the truth about an example: nobody receives anything', () => {
    const [offer] = exampleOffers(LAND, NOW)
    if (!offer) throw new Error('there are examples')
    const notice = noticeFor(offer.house, offer.job, LAND)
    const en = wordsOf(notice, 'en')
    expect(en).toContain(`Nobody. ${offer.house.name} is an example, and your application does not leave this device.`)
    expect(en).toContain('Nowhere. Nobody receives anything.')
    // Nothing that a real House would do is claimed of it.
    expect(notice.full.map((p) => p.id)).not.toEqual(expect.arrayContaining(['basis']))
    expect(en).not.toMatch(/answers within a month|GDPR|three months after its answer/)
  })

  it('says so when no place of the quest looks at a skill', () => {
    const { quest } = milkRound
    const notice = noticeFor(dairy, { ...milkRound, quest: { ...quest, stops: quest.stops.slice(0, 2) } }, LAND)
    const skills = notice.short.find((p) => p.id === 'skills')?.says.map((t) => t.en) ?? []
    expect(skills).toHaveLength(3)
    expect(skills[2]).toBe(`${facet('briefing').name.en}: no place of this quest looks at it. That is a question for the interview.`)
  })

  it('claims no more than the least known place of a quest allows', () => {
    const before = [...register.places]
    const known = (...rungs: string[]): string | undefined => {
      const places = milkRound.quest.stops.flatMap(({ station: id }, i) => LAND.filter((p) => p.station === id && rungs[i]).map((p) => ({ station: id, edition: p.edition, rung: rungs[i] ?? '', on: '2027-01-01', by: 'nobody', study: 'Made up for this test.' })))
      register.places.splice(0, Infinity, ...places)
      return noticeFor(dairy, milkRound, LAND).short.find((p) => p.id === 'known')?.says[0]?.en
    }
    try {
      expect(known('E4', 'E4', 'E5')).toMatch(/^The results go together with an established measure of the same skill\./)
      for (const rungs of [['E4', 'E3', 'E6'], ['E3', 'E6', 'E4'], ['E6', 'E4', 'E3']]) expect(known(...rungs)).toMatch(/^People who come back to another task of the same kind get similar results\./)
      expect(known('E6', 'E6', 'E6')).toMatch(/^In one line of work, the results went together with what supervisors said/)
      // A place that is not on record is a drawing-board idea, whatever is known about the others.
      expect(known('E6', 'E6')).toMatch(/^Exploratory\..*So nothing may be decided on the notes alone\.$/)
    } finally {
      register.places.splice(0, Infinity, ...before)
    }
  })

  it('never takes the words of a House for a gap of its own', () => {
    const odd = '{house} notiert {time} und {until}'
    const notice = noticeFor(dairy, { ...milkRound, needs: [{ facet: 'cause', task: odd, main: true, reason: null }] }, LAND)
    expect(notice.short.find((p) => p.id === 'skills')?.says).toEqual([{ en: `${facet('cause').name.en}, for this task: “${odd}”`, fr: `${facet('cause').name.fr}, pour cette tâche : « ${odd} »` }])
  })

  it('counts three months the way people do', () => {
    const until = (answersBy: string): string | undefined => noticeFor(dairy, { ...milkRound, pledge: { ...milkRound.pledge, answersBy } }, LAND).short.find((p) => p.id === 'data')?.says[0]?.en.match(/at the latest until ([^.]+)\./)?.[1]
    expect(until('2027-03-05')).toBe('5 June 2027')
    expect(until('2027-10-31')).toBe('31 January 2028')
    // Shorter months end earlier, also in a leap year and over the turn of the year.
    expect(until('2027-11-30')).toBe('29 February 2028')
    expect(until('2028-11-30')).toBe('28 February 2029')
    expect(until('2027-08-31')).toBe('30 November 2027')
  })
})

/* ───────── the drawn letter ───────── */

describe('the drawn letter', () => {
  const stations = PLACES.map((p) => p.station)
  const travelled = (n: number, nightAfter: number, story: (typeof STORY_IDS)[number], more: Partial<Candidacy> = {}): Candidacy => {
    const stops: Stop[] = stations.slice(0, n).map((s) => ({ station: s, band: 2, about: ['cause'] }))
    const candidacy = applying({ ...milkRound, quest: { story, stops, nightAfter, minutes: 30 } }, [], { visits: stops.map((_, i) => `v-letter00000${i}`), keepsakes: [], choice: null, ...more })
    return { ...candidacy, road: { ...candidacy.road, story, nightAfter } }
  }

  it('has five or six panels, as many for everybody on the same road, with every place in its order', () => {
    for (const story of STORY_IDS) for (let n = 1; n <= 6; n++) for (let night = 0; night < n; night++) {
      const { panels } = drawLetter(travelled(n, night, story), LAND)
      expect([5, 6], `${n} places, night after ${night}`).toContain(panels.length)
      expect(panels.flatMap((p) => p.station ?? [])).toEqual(stations.slice(0, n))
      const [way] = NIGHTS[story].ways
      const other = drawLetter(travelled(n, night, story, { choice: way?.id ?? null, keepsakes: stations.slice(0, n).map((s) => ({ station: s, value: 1 })) }), LAND)
      expect(other.panels.map((p) => [p.scene, p.where, p.seen])).toEqual(panels.map((p) => [p.scene, p.where, p.seen]))
      for (const p of [...panels, ...other.panels]) for (const text of [p.where, p.seen, p.caption]) expect(`${text.en}${text.fr}`).not.toMatch(/[{}]|undefined/)
    }
  })

  it('is as long for whoever left something behind as for whoever did not', () => {
    const pairs = [...Object.values(STATIONS).map((x) => x.echo).flatMap((e) => e.values.map((x) => [trBoth(e.line, { x }), e.plain] as const)), ...Object.values(NIGHTS).flatMap((n) => n.ways.map((w) => [trBoth(n.line, { x: w.told }), n.plain] as const))]
    expect(pairs.length).toBeGreaterThan(18)
    for (const [line, plain] of pairs) for (const language of ['en', 'fr'] as const) expect(Math.abs(line[language].length / plain[language].length - 1), line[language]).toBeLessThan(0.15)
  })

  it('cannot know how anything went', async () => {
    const { journey, candidacy } = await begin(newJourney(BORN), pumpRoom)
    const { id } = candidacy
    const done = playOn(journey, id, later(0.01))
    const letters = [(of: number) => of, () => 0].map((hits) => {
      const visits = done.visits.map((v) => ({ ...v, reading: { ...v.reading, facts: [], evidence: v.reading.evidence.map((e) => ({ ...e, hits: hits(e.of) })) } }))
      expect(visits.map((v) => keepsakeOf(v))).toEqual(done.visits.map((v) => keepsakeOf(v)))
      return drawLetter(mine({ ...done, visits }, id))
    })
    expect(letters[0]).toEqual(letters[1])
    // Nothing in it praises or blames, in no panel of any road.
    const said = [...Object.values(STATIONS).map((x) => x.echo).flatMap((e) => [e.line, e.plain, e.seen, ...e.values]), ...Object.values(NIGHTS).flatMap((n) => [n.line, n.plain, ...n.ways.flatMap((w) => [w.say, w.told])]), ...STORY_IDS.flatMap((s) => drawLetter(travelled(1, 0, s), LAND).panels.flatMap((p) => [p.seen, p.caption]))]
    for (const { en, fr } of said) {
      expect(en).not.toMatch(/\b(well done|good|better|best|perfect|correct|wrong|mistakes?|errors?|missed|succeed\w*|points?|win|won|lost|slow|fast|quick\w*|clever)\b/i)
      expect(fr).not.toMatch(/(?<!\p{L})(bravo|parfait\w*|mieux|meilleure?s?|erreurs?|fautes?|raté\w*|réussi\w*|manqué\w*|gagné\w*|perdu\w*|lent\w*|vite|rapide\w*|malin)(?!\p{L})/iu)
    }
  })

  it('remembers the first gate that was opened in the cistern, when it can be told', () => {
    const visit = (...gates: number[][]): Pick<VisitRecord, 'station' | 'actions'> => ({ station: 'cistern', actions: [[1, { do: 'dig' }], ...gates.map((g, i): [number, unknown] => [i + 2, { do: 'stroke', gates: g }])] })
    expect([[3, 0, 0], [0, 1, 0], [0, 0, 2]].map((g) => keepsakeOf(visit(g))?.value)).toEqual([0, 1, 2])
    expect(keepsakeOf(visit([0, 0, 1], [1, 0, 0]))?.value).toBe(2)
    // Letting the water rest first opens nothing, and with two gates at once nobody knows which was first.
    expect(keepsakeOf(visit([0, 0, 0], [0, 1, 0]))?.value).toBe(1)
    expect([visit([1, 1, 0], [1, 0, 0]), visit(), visit([0, 0, 0])].map((v) => keepsakeOf(v))).toEqual([null, null, null])
    expect(keepsakeOf({ station: 'mast', actions: [[1, { do: 'stroke', gates: [1, 0, 0] }]] })).toBeNull()
  })

  it('tells what Plume has kept of a visit, or the line that everybody else gets', async () => {
    const { journey, candidacy: { id, road } } = await begin(newJourney(BORN), pumpRoom)
    const [leg] = road.legs
    if (!leg) throw new Error('a road has a first stop')
    const { record, reading: said } = visitTo(leg, later(0.01))
    const opened = (gates: number[]): { kept: Candidacy['keepsakes']; caption: string | undefined } => {
      const kept = keepVisit(journey, { ...record, actions: [{ t: 3, a: { do: 'stroke', gates } }] }, said, 'apply', id, LAND)
      const behind = mine(settleStop(kept, id, kept.visits[0]?.id ?? ''), id)
      return { kept: behind.keepsakes, caption: drawLetter(behind, LAND).panels.find((p) => p.scene === 'place')?.caption.en }
    }
    expect(opened([0, 0, 2])).toEqual({ kept: [{ station: 'cistern', value: 2 }], caption: 'In the cistern the first gate you opened was the right one. I drew that one first, so the order is right.' })
    expect(opened([1, 0, 2])).toEqual({ kept: [], caption: 'In the cistern you stood between three gates for a while. I drew all three of them, so that none is missing.' })
  })

  it('waits until the road is behind somebody, and works when a place has gone', async () => {
    expect((await refusal(() => drawLetter({ ...travelled(3, 0, 'bell'), visits: ['v-letter000000', null, 'v-letter000002'] }, LAND))).en).toMatch(/^Plume draws this page at the end of the road/)
    const { panels } = drawLetter(travelled(3, 0, 'bell'), [])
    expect(panels.filter((p) => p.scene === 'place').map((p) => p.where.en)).toEqual(['A place that has moved on', 'A place that has moved on', 'A place that has moved on'])
    // Of a place that Plume has no line for, not even the picture is left.
    const unknown = drawLetter(applying({ ...milkRound, quest: { story: 'bell', stops: [{ station: 'crossing', band: 2, about: ['cause'] }], nightAfter: 0, minutes: 30 } }, [], { visits: ['v-letter000000'], keepsakes: [], choice: null }), [])
    expect(unknown.panels.find((p) => p.scene === 'place')).toMatchObject({ seen: { en: 'Sand, a few stones in a row, and a gate that stands open.' }, caption: { en: 'You were here. The place has moved on since then, as places do. The gate is still open.' } })
  })
})

/* ───────── the words ───────── */

describe('the words of the journey', () => {
  const FOLDER = resolve(__dirname, '../src/journey')

  /** Every sentence that is written down in a file, both languages side by side. */
  function written(code: string): Array<{ language: string; words: string }> {
    return [...code.matchAll(/\b(en|fr): (?:'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`)/g)].map(([, language = '', plain, filled]) => ({ language, words: plain ?? filled ?? '' }))
  }
  function inside(value: unknown): Array<{ language: string; words: string }> {
    if (typeof value !== 'object' || value === null) return []
    return Object.entries(value).flatMap(([key, v]) => (typeof v === 'string' && (key === 'en' || key === 'fr') ? [{ language: key, words: v }] : inside(v)))
  }
  const all = [...readdirSync(FOLDER).flatMap((f) => written(readFileSync(join(FOLDER, f), 'utf8'))), ...inside(wardrobe)]
  const [english, french] = ['en', 'fr'].map((l) => all.filter((t) => t.language === l && t.words !== '').map((t) => t.words))

  it('exist in both languages', () => {
    expect(english?.length).toBeGreaterThan(350)
    expect(french?.length).toBe(english?.length)
  })

  it('are typeset the way each language wants it', () => {
    for (const words of [...(english ?? []), ...(french ?? [])]) {
      expect(words, words).not.toMatch(/[!—–]|\.\.\.| {2}|^ | $/)
      // Straight quotes only ever belong to code between braces.
      expect(words.replace(/\$\{[^}]*\}/g, ''), words).not.toMatch(/['"]/)
    }
    for (const words of french ?? []) {
      const bare = words.replace(/\$\{[^}]*\}/g, 'x')
      expect(bare, bare).not.toMatch(/[^ ][:;?»%]|«[^ ]|[“”]/)
    }
    for (const words of english ?? []) expect(words.replace(/\$\{[^}]*\}/g, 'x'), words).not.toMatch(/ [:;?%]|[«»]/)
  })

  it('never use a word that judges a person or promises what nobody has shown', () => {
    const en = /\b(emotion\w*|stress\w*|anxi\w+|frustrat\w+|moods?|calm\w*|composure|honest\w*|integrity|personalit\w+|potentials?|talent\w*|culture fit|fit scores?|match\w*|rank\w*|top candidates?|intelligen\w+|IQ|resilien\w+|agil\w+|weak\w*|poor\w*|fail\w*|cheat\w*|suspicious\w*|scientifically validated|unbiased|predict\w*|scor\w+)\b/i
    const fr = /(?<!\p{L})(émotion\w*|stress\w*|anxi\w+|frustr\w+|humeurs?|calmes?|sang-froid|honnête\w*|intégrité|personnalités?|potentiels?|talent\w*|adéquation|classement|rangs?|meilleurs? candidats?|intelligen\w+|QI|résilien\w+|agil\w+|faibles?|échec\w*|échou\w+|trich\w+|suspect\w*|scientifiquement|sans biais|prédi\w+|scores?)(?!\p{L})/iu
    for (const words of english ?? []) expect(words, words).not.toMatch(en)
    for (const words of french ?? []) expect(words, words).not.toMatch(fr)
  })
})

describe('somebody who has just arrived', () => {
  it('has agreed to nothing and carries nothing', () => {
    const { person, outfit, ...rest } = newJourney(BORN)
    expect(rest).toEqual({ madeOn: BORN, belongings: { purse: {}, shapes: [], dyes: [], things: [], finds: [] }, visits: [], candidacies: [], research: { agreed: false, on: null, background: {} }, notes: [] })
    expect(Journey.parse({ person, outfit, ...rest })).toEqual({ person, outfit, ...rest })
    expect(newJourney(BORN).person).not.toBe(person)
  })
})

describe('what the ledger tells the rest', () => {
  it('knows every play of every place, whoever asked for it', () => {
    const journey: Journey = { ...newJourney(BORN), visits: [cisternVisit('v-000000000001', { family: 1 }, { dose: 0.4, counted: false, purpose: 'explore', application: null })] }
    expect(playsOf(journey)).toEqual([{ station: 'cistern', family: 1, day: 2585, dose: 0.4, counted: false }])
  })

  it('tells whether a visit was played as it was dealt', () => {
    const leg: Leg = { station: 'oasis', deal: { seed: 5, band: 2, family: 1, free: false } }
    expect(dealtAs(leg, { ...leg })).toBe(true)
    for (const other of [{ ...leg, station: 'mast' as const }, { ...leg, deal: { ...leg.deal, seed: 6 } }, { ...leg, deal: { ...leg.deal, free: true } }]) expect(dealtAs(leg, other)).toBe(false)
  })
})
