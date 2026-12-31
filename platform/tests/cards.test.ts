import { describe, expect, it, vi } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import { cardsFor, EXPLORATORY, heard, momentsFor, visitsOf } from '@/hiring/cards'
import { Card, type Job, type Need } from '@/hiring/model'
import { trIn, type Text } from '@/i18n/text'
import type { VisitRecord } from '@/journey/model'
import type { Fact, StationId } from '@/science/evidence'
import type { FacetId } from '@/science/taxonomy'
import { station } from '@/stations'
import type { Station } from '@/stations/contract'
import { applying, cisternVisit, milkRound, PRIVATE, pumpRoom } from './fixtures/dairy'

const both = (en: string, fr = en): Text => ({ en, fr })

/** Two small places beside the real ones, so that there is something to spread over and nothing to add up. */
vi.mock(import('@/stations'), async (original) => {
  const real = await original()
  const small = (id: StationId, name: Text): Station => ({
    ...real.station('cistern'),
    id,
    edition: 1,
    name,
    silent: { en: `Nothing about ${name.en}.`, fr: `Rien sur ${name.fr}.` },
    observables: [
      { ...observable(`${id}.birds`, { vigilance: 1 }), counts: { en: 'Points at a bird before it is gone.', fr: 'Montre un oiseau avant qu’il ne parte.' } },
      { ...observable(`${id}.other`, { precision: 1 }), counts: { en: 'Leaves a stone where it belongs.', fr: 'Laisse une pierre à sa place.' } },
      { ...observable(`${id}.steps`, { vigilance: 1 }), use: 'logged', counts: { en: 'Walks a step.', fr: 'Fait un pas.' } },
    ],
  })
  const places = { watch: small('watch', { en: 'The Narrow Pass', fr: 'Le Défilé' }), aqueduct: small('aqueduct', { en: 'The Upper Aqueduct', fr: 'L’Aqueduc d’en haut' }), storm: small('storm', { en: 'The Ten Hats', fr: 'Les Dix Chapeaux' }) }
  const STATIONS = { ...real.STATIONS, ...places }
  return { ...real, STATIONS, station: (id: StationId) => STATIONS[id] }

  function observable(id: string, loads: Partial<Record<FacetId, number>>): Station['observables'][number] {
    return { id, name: { en: id, fr: id }, counts: { en: id, fr: id }, loads, kind: 'ability', use: 'scored', guess: 0, start: { slope: 1, difficulty: [0] }, sources: [] }
  }
})

const need = (id: FacetId): Need => ({ facet: id, task: `Une tâche qui demande ${id}.`, main: false, reason: null })

function job(needs: readonly FacetId[], stops: Job['quest']['stops']): Job {
  return { ...milkRound, needs: needs.map(need), quest: { ...milkRound.quest, stops } }
}

function fact(id: string, facet: FacetId, more: Partial<Fact> = {}): Fact {
  return { id, facet, text: both(`Something counted: ${id}.`, `Quelque chose de compté : ${id}.`), tone: 'plain', ...more }
}

function visit(at: StationId, facts: Fact[], more: Partial<VisitRecord> = {}): VisitRecord {
  return { ...cistern, id: `v-${at}`, station: at, edition: 1, deal: { seed: 1, band: 2, family: 0, free: false }, actions: [], reading: { evidence: [], facts, flags: [], commitments: [], measures: { seconds: 987 } }, ...more }
}

const cistern = cisternVisit('v-cistern00001')

const birds = (hits: number, of: number): Fact => fact('watch.birds', 'vigilance', { count: { hits, of }, text: both(`Pointed at ${hits} of ${of} birds.`, `A montré ${hits} oiseaux sur ${of}.`) })

describe('cards for a House', () => {
  it('tells every sentence the place counted about the skill, and nothing about another skill', () => {
    const asked = job(['vigilance', 'precision'], [{ station: 'watch', band: 2, about: ['vigilance', 'precision'] }])
    const there = visit('watch', [birds(2, 9), fact('watch.other', 'precision'), fact('watch.more', 'vigilance'), fact('watch.word', 'judgement')])
    const of = (id: FacetId): Text[] => there.reading.facts.filter((f) => f.facet === id).map((f) => f.text)
    expect(cardsFor(asked, [there]).map((c) => c.seen.map((s) => s.lines.map((l) => l.text)))).toEqual([[of('vigilance')], [of('precision')]])
    // The same visit, for a job that only asked about one of the two.
    expect(cardsFor({ ...asked, needs: asked.needs.slice(0, 1) }, [there]).flatMap((c) => c.seen.flatMap((s) => s.lines.map((l) => l.text)))).toEqual(of('vigilance'))
  })

  it('hears a skill also under the name it cannot be told apart from yet', () => {
    const told = cistern.reading.facts.filter((f) => f.facet === 'cause' || f.facet === 'systems')
    expect(new Set(told.map((f) => f.facet))).toEqual(new Set(['cause', 'systems']))
    const asked = job(['cause'], [{ station: 'cistern', band: 2, about: ['cause'] }])
    expect(cardsFor(asked, [cistern])[0]?.seen[0]?.lines.map((l) => l.text)).toEqual(told.map((f) => f.text))
    // A scene stands under the name the House asked for.
    expect(new Set(momentsFor(asked, [cistern]).map((m) => m.facet))).toEqual(new Set(['cause']))
    // A House that asks for both reads each sentence once, on the card where it belongs.
    for (const card of cardsFor(pumpRoom, [cistern])) expect(card.seen[0]?.lines.map((l) => l.text)).toEqual(told.filter((f) => f.facet === card.facet).map((f) => f.text))
    expect(new Set(momentsFor(pumpRoom, [cistern]).map((m) => m.facet))).toEqual(new Set(['cause', 'systems']))
  })

  it('lets nothing out that a place only writes down', () => {
    const asked = job(['vigilance'], [{ station: 'watch', band: 2, about: ['vigilance'] }])
    const there = visit('watch', [fact('watch.steps', 'vigilance', { moment: both('You took a step.') }), birds(2, 9)])
    expect(heard(asked, [there])[0]?.facts.map((f) => f.id)).toEqual(['watch.birds'])
    expect(JSON.stringify([cardsFor(asked, [there]), momentsFor(asked, [there])])).not.toMatch(/steps|step\./)
  })

  it('has one sentence that stands with every card, and promises nothing', () => {
    checkText(EXPLORATORY)
    expect(EXPLORATORY.en).toMatch(/^Exploratory\. .*Not validated against work\./)
    expect(EXPLORATORY.fr).toMatch(/^Exploratoire\. .*Non validé par rapport au travail\./)
  })

  it('shows how far luck reaches, as worked out by hand for 14 of 18', () => {
    const [card] = cardsFor(job(['vigilance'], [{ station: 'watch', band: 2, about: ['vigilance'] }]), [visit('watch', [birds(14, 18)])])
    const count = card?.seen[0]?.lines[0]?.count
    // p = 14/18, z²/n = 3.8416/18 = 0.21342; middle (0.77778 + 0.10671) / 1.21342; half 1.96 √(0.009602 + 0.002964) / 1.21342.
    expect(count).toMatchObject({ hits: 14, of: 18 })
    expect(count?.low).toBeCloseTo(0.548, 3)
    expect(count?.high).toBeCloseTo(0.91, 3)
  })

  it('leaves the count away where there is none, instead of making one up', () => {
    const line = (count: Fact['count']): unknown => cardsFor(job(['vigilance'], [{ station: 'watch', band: 2, about: ['vigilance'] }]), [visit('watch', [{ ...birds(1, 2), count }])])[0]?.seen[0]?.lines[0]?.count
    expect(line(undefined)).toBeNull()
    expect(line({ hits: 0, of: 0 })).toBeNull()
    expect(line({ hits: 3, of: 2 })).toBeNull()
  })

  it('never adds up what two places saw', () => {
    const asked = job(['vigilance'], [{ station: 'watch', band: 2, about: ['vigilance'] }, { station: 'storm', band: 2, about: ['vigilance'] }])
    const [card] = cardsFor(asked, [visit('watch', [birds(7, 11)]), visit('storm', [{ ...birds(4, 13), id: 'storm.birds' }])])
    expect(card?.seen.map((s) => s.lines.map((l) => l.count && [l.count.hits, l.count.of]))).toEqual([[[7, 11]], [[4, 13]]])
    // 7 + 4, 11 + 13, 7 + 13 and the shares of the sums are nowhere.
    const numbers = JSON.stringify({ ...card, rung: null, seen: card?.seen.map((s) => s.lines.map((l) => l.text)) }).match(/\d+/g) ?? []
    expect(new Set(numbers)).toEqual(new Set(['7', '11', '4', '13']))
    expect(card?.silent.en).toBe('The Narrow Pass: Nothing about The Narrow Pass. The Ten Hats: Nothing about The Ten Hats. Another place or another day can differ. Ask about it in the interview.')
    expect(card?.otherwise?.fr).toContain('Le Défilé : Montre un oiseau avant qu’il ne parte.')
  })

  it('says the same whatever kept a visit from being read, so that nobody can guess what it was', () => {
    const asked = job(['vigilance'], [{ station: 'watch', band: 2, about: ['vigilance'] }])
    const there = visit('watch', [birds(2, 9)])
    const cards = [
      [],
      [{ ...there, counted: false }],
      [{ ...there, deal: { ...there.deal, free: true } }],
      [{ ...there, deal: { ...there.deal, band: 1 as const } }],
      [{ ...there, reading: { ...there.reading, facts: [] } }],
      [visit('storm', [birds(2, 9)])],
    ].map((visits) => cardsFor(asked, visits))
    for (const card of cards) expect(card).toEqual(cards[0])
    expect(cards[0]?.[0]).toMatchObject({
      status: 'not-measured',
      seen: [],
      otherwise: null,
      because: { en: 'The Narrow Pass: nothing can be counted. A machine, an interruption or our own rules can be behind that, and we do not say which.', fr: 'Le Défilé : rien ne peut être compté. Une machine, une interruption ou nos propres règles peuvent en être la cause, et nous ne disons pas laquelle.' },
      silent: { en: 'This says nothing about the person. Ask about this skill in the interview.', fr: 'Cela ne dit rien de la personne. Abordez cette compétence pendant l’entretien.' },
    })
  })

  it('tells of the place that could be read when the other could not', () => {
    const asked = job(['vigilance'], [{ station: 'watch', band: 2, about: ['vigilance'] }, { station: 'storm', band: 2, about: ['vigilance'] }])
    const [card] = cardsFor(asked, [visit('storm', [{ ...birds(4, 13), id: 'storm.birds' }])])
    expect(card?.status).toBe('measured')
    expect(card?.silent.en).toBe('Nothing about The Ten Hats. The Narrow Pass: nothing can be counted. This says nothing about the person. Seen in one place only. Another place or another day can differ. Ask about it in the interview.')
  })

  it('says so when no place of the quest looks at a skill', () => {
    const [, sequencing] = cardsFor(job(['vigilance', 'sequencing'], [{ station: 'watch', band: 2, about: ['vigilance'] }]), [visit('watch', [birds(1, 3), fact('watch.order', 'sequencing')])])
    expect(sequencing).toMatchObject({ status: 'not-measured', because: { en: 'No place of this quest looks at this skill.' }, rung: 'E0' })
  })

  it('keeps what is told to the player alone away from every House, even if a job asks for it', () => {
    const asked = job(['curiosity', 'fairness'], [{ station: 'watch', band: 2, about: ['curiosity', 'fairness'] }])
    const there = visit('watch', [fact('watch.far', 'curiosity', { moment: both('You went up the hill.') }), fact('watch.word', 'fairness', { moment: both('You gave it back.') })])
    for (const card of cardsFor(asked, [there])) expect(card).toMatchObject({ status: 'not-measured', seen: [], because: { en: 'A House is never told anything about this skill.' } })
    expect(momentsFor(asked, [there])).toEqual([])
  })

  it('names what is counted as the only thing that would have changed a number', () => {
    const [cause] = cardsFor(pumpRoom, [cistern])
    const counts = station('cistern').observables.filter((o) => cistern.reading.facts.some((f) => f.facet === 'cause' && f.id === o.id)).map((o) => o.counts.en)
    expect(counts.length).toBeGreaterThan(0)
    expect(cause?.otherwise?.en).toBe(`${counts.join(' ')} One more of these, or one fewer, and a number above would be different.`)
  })

  it('names what the place counts for a skill when a sentence belongs to no single thing that was counted', () => {
    const [card] = cardsFor(job(['vigilance'], [{ station: 'watch', band: 2, about: ['vigilance'] }]), [visit('watch', [fact('something-else', 'vigilance')])])
    // Steps are written down as well, but nothing on a card comes from them.
    expect(card?.otherwise).toEqual({ en: 'Points at a bird before it is gone. One more of these, or one fewer, and a number above would be different.', fr: 'Montre un oiseau avant qu’il ne parte. Une fois de plus ou de moins, et un chiffre ci-dessus serait différent.' })
  })

  it('says which edition of a place it was, not which one is open today', () => {
    const [card] = cardsFor(job(['vigilance'], [{ station: 'watch', band: 2, about: ['vigilance'] }]), [visit('watch', [birds(1, 3)], { edition: 7 })])
    expect(card?.seen[0]?.edition).toBe(7)
  })

  it('stands only as firm as the least known of its places', () => {
    const asked = job(['cause'], [{ station: 'cistern', band: 2, about: ['cause'] }, { station: 'watch', band: 2, about: ['cause'] }])
    expect(cardsFor({ ...asked, quest: { ...asked.quest, stops: asked.quest.stops.slice(0, 1) } }, [cistern])[0]?.rung).toBe('E1')
    expect(cardsFor(asked, [cistern, visit('watch', [fact('watch.why', 'cause')])])[0]?.rung).toBe('E0')
  })

  it('carries the applicant’s own word, and no empty one', () => {
    const [cause, systems] = cardsFor(pumpRoom, [cistern], { cause: '  My screen went dark once. ', systems: '   ', curiosity: 'not asked' })
    expect(cause?.remark).toBe('My screen went dark once.')
    expect(systems?.remark).toBeNull()
  })

  it('lets one visit answer one stop, in the order of the road', () => {
    const again = { ...cistern, id: 'v-cistern00002' }
    const twice = { ...pumpRoom, quest: { ...pumpRoom.quest, stops: [...pumpRoom.quest.stops, ...pumpRoom.quest.stops] } }
    expect(cardsFor(twice, [cistern])[0]?.seen).toHaveLength(1)
    expect(cardsFor(twice, [cistern, again])[0]?.seen).toHaveLength(2)
    expect(visitsOf(applying(twice, [again, null, cistern]), [cistern, again]).map((v) => v.id)).toEqual(['v-cistern00002', 'v-cistern00001'])
  })

  it('holds nothing but what the model of a card allows, in words that judge nobody', () => {
    const asked = job(['cause', 'vigilance', 'sequencing', 'curiosity'], [{ station: 'cistern', band: 2, about: ['cause'] }, { station: 'watch', band: 2, about: ['vigilance'] }])
    const cards = [...cardsFor(asked, [cistern, visit('watch', [birds(3, 8)])]), ...cardsFor(asked, [])]
    for (const card of cards) {
      expect(Card.strict().parse(card)).toEqual(card)
      for (const text of [card.silent, card.otherwise, card.because, ...card.seen.flatMap((s) => s.lines.map((l) => l.text))]) if (text && typeof text === 'object') checkText(text)
      const words = JSON.stringify(card)
      for (const secret of [PRIVATE.startedOn, String(PRIVATE.seconds), String(PRIVATE.familiar), 'counted":false', 'v-cistern']) expect(words).not.toContain(secret)
    }
  })
})

describe('moments for the end of an interview', () => {
  const scene = (id: string, facet: FacetId, tone: Fact['tone']): Fact => fact(id, facet, { tone, moment: both(`You did ${id}.`, `Vous avez fait ${id}.`) })
  const asked = job(['vigilance', 'precision'], [{ station: 'watch', band: 2, about: ['vigilance'] }, { station: 'aqueduct', band: 2, about: ['precision', 'vigilance'] }])

  it('takes one done well and one to ask about from each place', () => {
    const chosen = momentsFor(asked, [
      visit('watch', [scene('a', 'vigilance', 'strong'), scene('b', 'vigilance', 'strong'), scene('c', 'vigilance', 'open'), scene('d', 'vigilance', 'plain')]),
      visit('aqueduct', [scene('e', 'precision', 'plain'), scene('f', 'precision', 'open'), scene('g', 'vigilance', 'strong')]),
    ])
    expect(new Set(chosen.map((m) => m.text.en))).toEqual(new Set(['You did a.', 'You did c.', 'You did f.', 'You did g.']))
  })

  it('leaves out what the place was not asked about, what the job does not need, and what no visit tells as a scene', () => {
    const there = visit('watch', [scene('a', 'precision', 'strong'), fact('b', 'vigilance'), scene('c', 'vigilance', 'open')])
    const wider = { ...asked, needs: asked.needs.slice(0, 1), quest: { ...asked.quest, stops: asked.quest.stops.map((s) => ({ ...s, about: ['vigilance', 'precision'] as FacetId[] })) } }
    expect(momentsFor(wider, [there]).map((m) => m.facet)).toEqual(['vigilance'])
    expect(momentsFor(asked, [there])).toEqual([{ facet: 'vigilance', station: 'watch', tone: 'open', text: both('You did c.', 'Vous avez fait c.') }])
    expect(momentsFor(asked, [{ ...there, counted: false }])).toEqual([])
  })

  it('offers everybody the same number, spread evenly, as far as their visits hold that many', () => {
    const tones: readonly Fact['tone'][] = ['strong', 'open', 'plain']
    for (let i = 0; i < 300; i++) {
      const rng = createRng(i)
      const places = rng.shuffle<StationId>(['watch', 'aqueduct', 'storm']).slice(0, rng.int(1, 3))
      const quest = job(['vigilance', 'precision'], places.map((s) => ({ station: s, band: 2, about: ['vigilance', 'precision'] })))
      const visits = places.map((s) => visit(s, Array.from({ length: rng.int(2, 7) }, (_, n) => scene(`${s}-${n}`, facetOf(rng), rng.pick(tones)))))
      const chosen = momentsFor(quest, visits)
      expect(chosen).toHaveLength(Math.min(4, 2 * places.length))
      expect(new Set(chosen.map((m) => m.text.en)).size).toBe(chosen.length)
      const perPlace = places.map((s) => chosen.filter((m) => m.station === s))
      expect(Math.max(...perPlace.map((p) => p.length)) - Math.min(...perPlace.map((p) => p.length))).toBeLessThanOrEqual(1)
      // Whoever has both kinds at a place is given both, if two scenes come from there.
      for (const [n, there] of perPlace.entries()) {
        const has = new Set(visits[n]?.reading.facts.map((f) => f.tone))
        if (there.length === 2 && has.has('strong') && has.has('open')) expect(new Set(there.map((m) => m.tone))).toEqual(new Set(['strong', 'open']))
      }
    }
  })
})

function facetOf(rng: Rng): FacetId {
  return rng.pick<FacetId>(['vigilance', 'precision'])
}

/** What the house rules ask of every sentence. */
function checkText({ en, fr }: Text): void {
  expect(fr).not.toMatch(/[\p{L}\d)][;!?:](\s|$)/u)
  for (const s of [en, fr]) expect(s).not.toMatch(/'|—|!|undefined|\{/)
  expect(`${en} ${fr}`.replace('not to rank or reject', '')).not.toMatch(/honest|integrity|personality|potential|talent|weak|poor|fail|cheat|suspicious|rank|score|honnêt|intégrité|personnalité|faible|échec|trich|suspect|classement/i)
  // Nothing breaks when it is shown.
  expect(trIn('fr', { en, fr })).not.toMatch(/ [;:!?»]/)
}
