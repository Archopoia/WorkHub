import { describe, expect, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import { cardsFor, momentsFor } from '@/hiring/cards'
import { composeDossier, playedAsAsked, recount } from '@/hiring/dossier'
import { Dossier, type Job } from '@/hiring/model'
import type { VisitRecord } from '@/journey/model'
import type { Fact, StationId } from '@/science/evidence'
import { drawPerson, present } from '@/science/people'
import { station } from '@/stations'
import type { Rules, Station } from '@/stations/contract'
import { applying, cisternVisit, dairy, PRIVATE, pumpRoom } from './fixtures/dairy'

const NOW = '2027-02-10T16:20:00.000Z'

/** A place that counts birds: all of them, and at the pass also how many were pointed at within ten seconds. */
function birdRules(withClock: boolean): Rules<null, null, unknown> {
  return {
    deal: () => null,
    begin: () => null,
    act: () => null,
    over: () => false,
    progress: () => 0,
    read(_, record) {
      const seen = record.filter((r) => r.a === 'bird')
      const quick = seen.filter((r) => r.t <= 10).length
      const facts: Fact[] = [
        // Written the other way round on purpose: the order of the parts means nothing.
        { facet: 'vigilance', id: 'birds', tone: 'strong', count: { of: 5, hits: Math.min(5, seen.length) }, text: { fr: `A montré ${seen.length} oiseaux sur 5.`, en: `Pointed at ${seen.length} of 5 birds.` }, moment: { en: 'A bird crossed the pass and you raised your arm.', fr: 'Un oiseau a traversé le défilé et vous avez levé le bras.' } },
      ]
      if (withClock) facts.push({ facet: 'vigilance', id: 'quick', tone: 'open', text: { en: `Pointed at ${quick} birds within ten seconds.`, fr: `A montré ${quick} oiseaux en moins de dix secondes.` } })
      return { evidence: [], facts, flags: [], commitments: [], measures: { seconds: record.at(-1)?.t ?? 0 } }
    },
  }
}

vi.mock(import('@/stations'), async (original) => {
  const real = await original()
  const place = (id: StationId, withClock: boolean): Station => ({ ...real.station('cistern'), id, edition: 4, name: { en: id, fr: id }, observables: [], rules: birdRules(withClock) })
  const STATIONS = { ...real.STATIONS, watch: place('watch', true), aqueduct: place('aqueduct', false) }
  return { ...real, STATIONS, station: (id: StationId) => STATIONS[id] }
})

function birdVisit(at: 'watch' | 'aqueduct', more: Partial<VisitRecord> = {}): VisitRecord {
  const actions: Array<[number, unknown]> = [[3.25, 'bird'], [8.5, 'cloud'], [9.75, 'bird'], [31.125, 'bird']]
  return { ...cisternVisit('v-any0001'), id: `v-${at}0001`, station: at, edition: 4, deal: { seed: 1, band: 2, family: 0, free: false }, actions, reading: station(at).rules.read(null, actions.map(([t, a]) => ({ t, a }))), ...more }
}

const passes: Job = {
  ...pumpRoom,
  needs: [{ facet: 'vigilance', task: 'Voir la pompe qui goutte.', main: true, reason: null }],
  quest: { ...pumpRoom.quest, stops: [{ station: 'watch', band: 2, about: ['vigilance'] }, { station: 'aqueduct', band: 2, about: ['vigilance'] }] },
}

const cistern = cisternVisit('v-cistern00001')
const sent = composeDossier(applying(pumpRoom, [cistern]), [cistern], NOW)

/** Every field and every value in a thing, however deep. */
function walk(value: unknown, seen: (key: string, value: unknown) => void): void {
  if (typeof value !== 'object' || value === null) return
  for (const [key, inner] of Object.entries(value)) {
    seen(key, inner)
    walk(inner, seen)
  }
}

describe('what travels to a House', () => {
  it('is everything the person wrote and everything the cards say, and it fits the model exactly', () => {
    expect(Dossier.strict().parse(sent)).toEqual(sent)
    expect(sent).toMatchObject({ application: 'a-milkround001', house: dairy.id, job: pumpRoom.id, edition: 1, lang: 'fr', person: { name: 'Awa Diallo', contact: 'awa.diallo@example.org' }, notice: { edition: 3, lang: 'fr' }, replyKey: null, sentOn: NOW })
    expect(sent.cards).toEqual(cardsFor(pumpRoom, [cistern], { cause: 'Mon écran s’est éteint une fois.' }))
    expect(sent.moments).toEqual(momentsFor(pumpRoom, [cistern]))
    // In the order the House asked, whatever the order of writing.
    expect(sent.answers).toEqual([{ question: 'q1', text: 'J’appelle les deux fermes, puis le garage.' }, { question: 'q2', text: 'J’ai dessiné la consigne au lieu de la répéter.' }])
  })

  it('turns whatever was left open into something to talk about, never into a yes or a silence', () => {
    expect(sent.dayOne).toEqual([{ fact: 'Permis C valable', answer: 'yes', words: '' }, { fact: 'Pouvoir commencer à 5 h', answer: 'talk', words: '' }])
    const bare = composeDossier(applying(pumpRoom, [cistern], { answers: [], dayOne: [] }), [cistern], NOW)
    expect(bare.answers).toEqual([{ question: 'q1', text: '' }, { question: 'q2', text: '' }])
    expect(bare.dayOne.map((d) => d.answer)).toEqual(['talk', 'talk'])
  })

  it('holds nothing that stays with the person who played, not even inside the proof', () => {
    // Another visit by the same person, for another House, lies right beside it.
    const elsewhere = cisternVisit('v-otherhouse01', { seed: 777 }, { application: 'a-otherhouse01', purpose: 'explore' })
    const unread = birdVisit('watch', { counted: false })
    const job = { ...pumpRoom, quest: { ...pumpRoom.quest, stops: [...pumpRoom.quest.stops, { station: 'watch' as const, band: 2 as const, about: ['cause' as const] }] } }
    const candidacy = applying(job, [cistern, unread], { keys: { publicKey: 'the-public-half', privateKey: { d: 'the-private-half' } } })
    const dossier = composeDossier(candidacy, [elsewhere, unread, cistern], NOW)

    /** Every field that may appear anywhere outside of an action. A new one has to be thought about, then added here. */
    const allowed = 'application house job edition person name contact lang why answers question text dayOne fact answer words cards facet task status because seen station lines count hits of low high en fr silent otherwise rung remark moments tone proof deal seed band family free about actions notice on replyKey sentOn'.split(' ')
    const keys = new Set<string>()
    walk({ ...dossier, proof: dossier.proof.map((p) => ({ ...p, actions: [] })) }, (key) => keys.add(key))
    expect([...keys].filter((k) => !/^\d+$/.test(k) && !allowed.includes(k))).toEqual([])

    const forbidden = /^(seconds|startedOn|route|conditions|frameTime|device|away|grasp|familiar|dose|counted|purpose|reused|reading|evidence|flags|measures|commitments|visits?|keepsakes?|choice|state|outfit|purse|total|rank|score|level|privateKey|keys|road|seal)$/i
    const values: unknown[] = []
    walk(dossier, (key, value) => {
      expect(key).not.toMatch(forbidden)
      // A scene may be told in a plain tone, which says nothing about a plain page.
      if (key !== 'tone') values.push(value)
    })
    const secrets = [PRIVATE.startedOn, PRIVATE.seconds, PRIVATE.route, PRIVATE.familiar, PRIVATE.dose, ...Object.values(PRIVATE.conditions).filter((v) => v !== 'fr'), cistern.id, unread.id, elsewhere.id, 'a-otherhouse01', 777, 'apply', 'explore', 'the-seal-of-the-road', 'lit-the-lantern', 'the-private-half', candidacy.startedOn]
    for (const secret of secrets) expect(values).not.toContain(secret)
    // Not as a part of a longer text either, where that can be told.
    const text = JSON.stringify(dossier)
    for (const secret of secrets) if (typeof secret === 'string' && secret.length > 5) expect(text).not.toContain(secret)

    // The visit that was not read is not there at all, and the card does not say that there was one.
    expect(dossier.proof.map((p) => p.station)).toEqual(['cistern'])
    expect(dossier.cards).toEqual(composeDossier({ ...candidacy, visits: [cistern.id, null] }, [cistern], NOW).cards)
  })

  it('tells no time in the record, unless a sentence was counted with a clock', () => {
    const [proof] = sent.proof
    expect(proof?.actions.map(([t]) => t)).toEqual(cistern.actions.map((_, i) => i))
    expect(proof?.actions.map(([, a]) => a)).toEqual(cistern.actions.map(([, a]) => a))
    const birds = [birdVisit('watch'), birdVisit('aqueduct')]
    const both = composeDossier(applying(passes, birds), birds, NOW)
    expect(both.proof.map((p) => p.actions.map(([t]) => t))).toEqual([[3.25, 8.5, 9.75, 31.125], [0, 1, 2, 3]])
  })

  it('leaves the record at home when nothing is told about it', () => {
    // Played and counted, but this place was asked about a skill of which it saw nothing this time.
    const birds = [birdVisit('watch')]
    const job = { ...passes, needs: [{ facet: 'precision' as const, task: 'Noter le niveau.', main: true, reason: null }], quest: { ...passes.quest, stops: [{ station: 'watch' as const, band: 2 as const, about: ['precision' as const] }] } }
    const dossier = composeDossier(applying(job, birds), birds, NOW)
    expect(dossier.cards[0]?.status).toBe('not-measured')
    expect(dossier.proof).toEqual([])
  })

  it('leaves the record at home when it no longer gives the same sentences', () => {
    const old = { ...cistern, edition: cistern.edition - 1 }
    const reworded = { ...cistern, reading: { ...cistern.reading, facts: cistern.reading.facts.map((f) => ({ ...f, text: { ...f.text, en: `${f.text.en} So it said last year.` } })) } }
    for (const visit of [old, reworded]) {
      const dossier = composeDossier(applying(pumpRoom, [visit]), [visit], NOW)
      expect(dossier.cards[0]?.status).toBe('measured')
      expect(dossier.proof).toEqual([])
    }
  })
})

describe('counting again', () => {
  const travelled = (dossier: Dossier): Dossier => Dossier.parse(JSON.parse(JSON.stringify(dossier)))

  it('agrees with everybody who played, whoever they are', async () => {
    for (let i = 0; i < 60; i++) {
      const rng = createRng(`person-${i}`)
      const { rules, policy } = station('cistern')
      const deal = { seed: rng.int(0, 2 ** 32 - 1), band: 2 as const, family: rng.int(0, 1), free: false }
      const form = rules.deal(deal)
      const record = policy(form, present(drawPerson(rng), 'cistern', 0, rng.fork('day')), rng.fork('hands'))
      const visit = cisternVisit(`v-person${i}000`, deal, { actions: record.map(({ t, a }) => [t, a]), reading: rules.read(form, record) })
      const dossier = travelled(composeDossier(applying(pumpRoom, [visit]), [visit], NOW))
      expect(dossier.proof).toHaveLength(1)
      expect(await recount(dossier)).toEqual([{ station: 'cistern', agrees: true }])
    }
  })

  it('looks at each place for itself, and at its moments too', async () => {
    const birds = [birdVisit('watch'), birdVisit('aqueduct')]
    const dossier = travelled(composeDossier(applying(passes, birds), birds, NOW))
    expect(dossier.moments).toHaveLength(2)
    expect(await recount(dossier)).toEqual([{ station: 'watch', agrees: true }, { station: 'aqueduct', agrees: true }])
    const invented = { ...dossier, moments: dossier.moments.map((m) => (m.station === 'aqueduct' ? { ...m, text: { ...m.text, en: 'You saved the whole valley.' } } : m)) }
    expect(await recount(invented)).toEqual([{ station: 'watch', agrees: true }, { station: 'aqueduct', agrees: false }])
  })

  it('notices whatever was changed afterwards', async () => {
    const birds = [birdVisit('watch')]
    const job = { ...passes, quest: { ...passes.quest, stops: passes.quest.stops.slice(0, 1) } }
    const dossier = travelled(composeDossier(applying(job, birds), birds, NOW))
    const changed = (change: (copy: Dossier) => void): Dossier => {
      const copy = structuredClone(dossier)
      change(copy)
      return copy
    }
    const line = (copy: Dossier): NonNullable<Dossier['cards'][number]['seen'][number]['lines'][number]> => {
      const found = copy.cards[0]?.seen[0]?.lines[0]
      if (!found) throw new Error('no line')
      return found
    }
    const forged = [
      changed((d) => (line(d).text = { en: 'Pointed at 5 of 5 birds.', fr: 'A montré 5 oiseaux sur 5.' })),
      changed((d) => (line(d).count = { hits: 5, of: 5, low: 0.57, high: 1 })),
      changed((d) => (line(d).count = { hits: 3, of: 5, low: 0.4, high: 0.88 })),
      changed((d) => (line(d).count = null)),
      changed((d) => d.cards[0]?.seen[0]?.lines.pop()),
      changed((d) => d.proof[0]?.actions.push([40, 'bird'])),
      changed((d) => d.proof[0]?.actions.shift()),
      // Quicker than it was, for the sentence that needs the clock.
      changed((d) => d.proof[0]?.actions.splice(3, 1, [9.9, 'bird'])),
      changed((d) => d.cards[0]?.seen.forEach((s) => (s.edition = 3))),
    ]
    for (const [i, copy] of forged.entries()) expect(await recount(copy), `change ${i}`).toEqual([{ station: 'watch', agrees: false }])
    expect(await recount(dossier)).toEqual([{ station: 'watch', agrees: true }])
  })

  it('says nothing about a place it cannot count again', async () => {
    expect(await recount({ ...sent, proof: [] })).toEqual([])
    const older = structuredClone(sent)
    for (const p of older.proof) p.edition -= 1
    expect(await recount(older)).toEqual([])
    // Nothing on the cards, nothing to count.
    expect(await recount(composeDossier(applying(pumpRoom, [null]), [], NOW))).toEqual([])
  })

  it('survives a record that is nonsense', async () => {
    for (const actions of [[[0, null]], [[0, { gate: 'ü' }]], [[-1, 7], [NaN, []]]] satisfies Array<Array<[number, unknown]>>) {
      const [result] = await recount({ ...sent, proof: sent.proof.map((p) => ({ ...p, actions })) })
      expect(result).toEqual({ station: 'cistern', agrees: false })
    }
  })

  it('tells a record that was played the way everybody plays from one that was not', () => {
    expect(playedAsAsked(sent, pumpRoom)).toBe(true)
    const [proof] = sent.proof
    if (!proof) throw new Error('no proof')
    expect(playedAsAsked({ ...sent, proof: [{ ...proof, deal: { ...proof.deal, band: 1 } }] }, pumpRoom)).toBe(false)
    expect(playedAsAsked({ ...sent, proof: [{ ...proof, deal: { ...proof.deal, free: true } }] }, pumpRoom)).toBe(false)
    expect(playedAsAsked({ ...sent, proof: [{ ...proof, station: 'watch' }] }, pumpRoom)).toBe(false)
  })
})
