import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import type { Text } from '@/i18n/text'
import { changes, difference } from '@/journey/change'
import { foretell } from '@/journey/foretold'
import { newJourney } from '@/journey/journey'
import { dateOf, measuredVisits, playsOf, termsFor } from '@/journey/ledger'
import type { Journey, VisitRecord } from '@/journey/model'
import { GATES, playerSheet, stateOf, type Look, type PlayerSheet, type SheetState, type SkillEntry } from '@/journey/sheet'
import { catalogue } from '@/quests/catalogue'
import { calibrate, calibrationOf, declareObservables, observable } from '@/science/calibration'
import type { StationId, Visit } from '@/science/evidence'
import { facetStanding, newProfile, profileOf, surplus, takeIn } from '@/science/measure'
import { averagePerson, drawPerson, present, type Person } from '@/science/people'
import { dayOf, mayCount } from '@/science/practice'
import { DOMAINS, facet, FACETS, priorCorrelation, type FacetId } from '@/science/taxonomy'
import type { SkillSeen } from '@/ui/kit/compass/known'
import { Compass } from '@/ui/kit/compass/Compass'
import { SkillTree, type SkillWithPlaces } from '@/ui/kit/compass/SkillTree'
import { cisternVisit } from './fixtures/dairy'
import { PLACES } from './fixtures/plainLand'

const base = newJourney('2027-01-01T08:00:00.000Z')
const PLANNED = PLACES.flatMap((p) => p.yields(2).map((y) => y.observable))
const iso = (day: number): string => new Date(Date.UTC(2027, 0, 1 + day, 12)).toISOString()

/** As if so many people had been to every place already. */
function peopleBehind(n: number, ids: readonly string[] = PLANNED): void {
  calibrate(ids.map((id) => ({ ...calibrationOf(id), source: 'human', n })))
}
afterEach(() => calibrate([...PLANNED, ...catalogue().flatMap((p) => p.yields(2).map((y) => y.observable))].map((id) => ({ ...calibrationOf(id), source: 'assumed', n: 0 }))))

/** A visit that counts, to a planned place, with results out of thin air. */
function visitTo(station: StationId, day: number, hits: (of: number, observable: string) => number, more: Partial<VisitRecord> & { family?: number } = {}): VisitRecord {
  const { family = 0, ...rest } = more
  const place = PLACES.find((p) => p.station === station)
  if (!place) throw new Error(`${station} is not planned`)
  return {
    id: `v-${station}-${day}-${family}`,
    station,
    edition: 1,
    deal: { seed: day, band: 2, family, free: false },
    startedOn: iso(day),
    seconds: 600,
    purpose: 'apply',
    application: 'a-milkround001',
    route: 'world',
    actions: [],
    reading: { evidence: place.yields(2).map(({ observable: id, level, of }, episode) => ({ observable: id, episode, level, hits: hits(of, id), of })), facts: [], flags: [], commitments: [], measures: {} },
    conditions: { frameTime: 0.016, device: 'keyboard', lang: 'en', away: 0 },
    familiar: 0,
    dose: 1,
    counted: true,
    ...rest,
  }
}
const share = (s: number) => (of: number): number => Math.round(s * of)
const sheetOf = (visits: VisitRecord[], places = PLACES): PlayerSheet => playerSheet({ ...base, visits }, places)
function skill(sheet: PlayerSheet, id: FacetId): SkillEntry {
  const entry = sheet.facets.find((f) => f.facet === id)
  if (!entry) throw new Error(`the sheet leaves out ${id}`)
  return entry
}

/** Somebody plays: the chances are those of the model, written out once more, so that nothing is checked against itself. */
function played(person: Person, plan: ReadonlyArray<readonly [StationId, number, number]>, rng: Rng): VisitRecord[] {
  const visits: VisitRecord[] = []
  for (const [station, day, family] of plan) {
    const { familiar } = termsFor({ visits }, station, { seed: 0, band: 2, family, free: false }, iso(day), PLACES)
    const today = present(person, station, familiar, rng)
    const hits = (of: number, id: string): number => {
      const o = observable(id)
      const p = o.guess + (1 - o.guess) / (1 + Math.exp(-1.2 * (today.behind(o) + 0.2)))
      return Array.from({ length: of }, () => rng.chance(p)).filter(Boolean).length
    }
    visits.push(visitTo(station, day, hits, { family, familiar }))
  }
  return visits
}

describe('what may be told of a skill', () => {
  /** The rule as it stands in docs/science/synthesis.md, e.5. Until 300 people have shown how strongly a place speaks, only .8 of what the model claims is taken for real, and there is no line. */
  const written = (tasks: number, places: number, days: number, certainty: number, checked: boolean): SheetState =>
    places === 0 ? 'not-visited' : tasks < 3 || places < 2 || certainty < (checked ? 0.5 : 0.625) ? 'too-early' : checked && certainty >= 0.7 && days >= 2 ? 'point' : 'range'

  it('follows the written rule for every set of visits there can be', () => {
    for (const people of [5000, 299]) {
      const all: Look[] = (['oasis', 'cistern'] as const).flatMap((station) => [0, 1].flatMap((family) => [10, 11].map((day) => ({ station, family, day, people }))))
      for (let set = 0; set < 2 ** all.length; set++) {
        const looks = all.filter((_, i) => set & (1 << i))
        const kinds = new Set(looks.map((l) => `${l.station} ${l.family}`)).size
        for (const certainty of [0, 0.49, 0.5, 0.62, 0.63, 0.69, 0.7, 1]) expect(stateOf(looks, certainty)).toBe(written(kinds, new Set(looks.map((l) => l.station)).size, new Set(looks.map((l) => l.day)).size, certainty, people === 5000))
      }
    }
  })

  it('waits until enough people have been to a place', () => {
    const looks = (...people: number[]): Look[] => people.map((n, i) => ({ station: i % 2 ? 'oasis' : 'cistern', family: i, day: i, people: n }))
    expect(stateOf(looks(99, 100, 100), 0.9)).toBe('too-early')
    expect(stateOf(looks(100, 100, 100), 0.9)).toBe('range')
    expect(stateOf(looks(300, 300, 299), 0.9)).toBe('range')
    expect(stateOf(looks(300, 300, 300), 0.9)).toBe('point')
    // A place nobody knows does not take away what three known ones have shown, but it keeps the line out.
    expect(stateOf(looks(300, 300, 300, 0), 0.9)).toBe('range')
  })
})

describe('a sheet', () => {
  it('starts empty, and says that empty means nothing', () => {
    const sheet = playerSheet(base, PLACES)
    expect(sheet.facets.map((f) => f.facet)).toEqual(FACETS.map((f) => f.id))
    expect(sheet.domains.map((d) => d.domain)).toEqual(DOMAINS.map((d) => d.id))
    for (const entry of [...sheet.facets, ...sheet.domains]) {
      expect(entry).toMatchObject({ state: 'not-visited', places: 0, band: null })
      expect(entry.says.en).toBe(entry.helps.length > 0 ? 'Not visited. That says nothing about you.' : 'No open place looks at this yet.')
    }
    expect(skill(sheet, 'learning').helps).toEqual([])
    // The Steps look at the skill that cannot be told apart from this one yet, so they help too.
    expect(skill(sheet, 'cause').helps).toEqual([
      { station: 'cistern', from: null, says: { en: 'The Cistern: new to you.', fr: 'The Cistern : nouveau pour vous.' } },
      { station: 'oasis', from: null, says: { en: 'The Steps: new to you.', fr: 'The Steps : nouveau pour vous.' } },
    ])
    expect(sheet.forecasts).toMatchObject({ visits: [], inside: 0, of: 0 })
    expect(sheet.offers).toEqual([])
    expect(sheet.changes.found).toEqual([])
    expect(sheet.says.fr).toContain('Aucune visite ne compte encore.')
  })

  it('tells what was counted at once, visit by visit, the newest first', () => {
    const first = cisternVisit('v-000000000001', {}, { startedOn: iso(4) })
    const second = cisternVisit('v-000000000002', { family: 1, seed: 7 }, { startedOn: iso(45) })
    const sheet = playerSheet({ ...base, visits: [first, second] })
    expect(sheet.says.en).toMatch(/^2 visits count here, the last one of 15 February 2027\./)
    expect(playerSheet({ ...base, visits: [first] }).says.fr).toMatch(/^Une visite compte ici, celle du 5 janvier 2027\./)
    for (const id of ['cause', 'systems'] as const) {
      const { seen, state, places, band } = skill(sheet, id)
      expect({ state, places, band }).toEqual({ state: 'too-early', places: 1, band: null })
      expect(seen.map((s) => s.visit)).toEqual([second, first].filter((v) => v.reading.facts.some((f) => f.facet === id)).map((v) => v.id))
      for (const { visit, lines } of seen) expect(lines).toEqual([first, second].find((v) => v.id === visit)?.reading.facts.filter((f) => f.facet === id).map((f) => f.text))
    }
    expect(skill(sheet, 'cause').seen.map((s) => s.place.en)).toEqual(['The Cistern, 15 February 2027', 'The Cistern, 5 January 2027'])
  })

  it('draws no band while nobody knows what is usual, however much somebody plays', () => {
    const visits = Array.from({ length: 24 }, (_, i) => visitTo(i % 2 ? 'watch' : 'aqueduct', i * 30, share(0.8), { family: i % 3 }))
    const sheet = sheetOf(visits)
    for (const entry of [...sheet.facets, ...sheet.domains]) expect(entry.band).toBeNull()
    expect(skill(sheet, 'precision')).toMatchObject({ state: 'too-early', places: 2 })
    expect(skill(sheet, 'precision').says.en).toBe('Too early to say more than what was counted. Fewer than 100 people have been to some of these places, so nobody knows yet what is usual there.')
    // With one visit two things are missing, and both are said.
    expect(skill(sheetOf(visits.slice(0, 1)), 'precision').says.en).toContain('That takes 3 visits with different tasks, in at least 2 places. Fewer than 100 people')
    // A visit is as well known as the least known thing it is read with: the carpet reads negotiation twice.
    const carpet = (first: number, second: number): string => {
      peopleBehind(first, ['planned.treaty.0'])
      peopleBehind(second, ['planned.treaty.1'])
      return skill(sheetOf([visitTo('treaty', 0, share(0.5))]), 'negotiation').says.en
    }
    expect(carpet(300, 300)).not.toContain('Fewer than')
    for (const [first, second] of [[300, 50], [50, 300]] as const) expect(carpet(first, second)).toContain('Fewer than 100 people have been to some of these places')
    // The same holds for a direction, which looks at several skills at once.
    peopleBehind(300, ['planned.caravan.0'])
    peopleBehind(50, ['planned.caravan.1'])
    const once = sheetOf([visitTo('caravan', 0, share(0.5))])
    expect(skill(once, 'sequencing').says.en).not.toContain('Fewer than')
    expect(once.domains.find((d) => d.domain === 'planning')?.says.en).toContain('Fewer than 100 people have been to some of these places')
    // Numbers that come from a computer's own people are nobody's.
    calibrate(PLANNED.map((id) => ({ ...calibrationOf(id), source: 'simulated', n: 100_000 })))
    expect(skill(sheetOf(visits), 'precision').band).toBeNull()
  })

  it('draws a band after three different visits in two places, and never earlier', () => {
    peopleBehind(300)
    const visits = [visitTo('watch', 0, share(0.7)), visitTo('aqueduct', 0, share(0.7)), visitTo('aqueduct', 30, share(0.7)), visitTo('aqueduct', 60, share(0.7), { family: 1 })]
    // The third visit brings tasks that were there already; only the fourth is different again.
    expect([1, 2, 3, 4].map((n) => skill(sheetOf(visits.slice(0, n)), 'precision').state)).toEqual(['too-early', 'too-early', 'too-early', 'range'])
    const entry = skill(sheetOf(visits), 'precision')
    expect(entry.places).toBe(2)
    expect(entry.says.en).toBe('The band shows where this lies, as far as 4 visits can tell. Of ten such bands, eight hold the right value.')
    expect(skill(sheetOf(visits.slice(0, 2)), 'precision').says.en).toBe('Too early to say more than what was counted. That takes 3 visits with different tasks, in at least 2 places.')
    // With 100 people behind the numbers it is known what is usual, but not how strongly the places speak. Then the same visits are not enough.
    peopleBehind(100)
    expect(skill(sheetOf(visits), 'precision')).toMatchObject({ state: 'too-early', band: null, says: { en: 'Too early to say more than what was counted. What was counted so far could still mean many things.' } })
  })

  it('shows the band of the measurement model and nothing of its own', () => {
    peopleBehind(300)
    const visits = [visitTo('watch', 0, share(0.9)), visitTo('aqueduct', 3, share(0.8)), visitTo('aqueduct', 40, share(0.95), { family: 1, familiar: 0.3 }), visitTo('storm', 41, share(0.6)), visitTo('caravan', 80, share(0.7)), visitTo('storm', 90, share(0.5), { family: 1, familiar: 0.27 }), visitTo('caravan', 120, share(0.6), { family: 2, familiar: 0.25 }), visitTo('oasis', 130, share(0.4)), visitTo('oasis', 170, share(0.6), { family: 1, familiar: 0.27 })]
    const { profile } = profileOf(visits.map(({ station, startedOn, familiar, reading }): Visit => ({ station, day: dayOf(startedOn), familiar, evidence: reading.evidence })))
    const sheet = sheetOf(visits)
    for (const id of ['precision', 'prioritising'] as const) {
      const { mean, low, high } = facetStanding(profile, id)
      const { band } = skill(sheet, id)
      expect(band?.mean).toBeCloseTo(mean, 10)
      expect(band?.low).toBeCloseTo(low, 10)
      expect(band?.high).toBeCloseTo(high, 10)
    }
    // A direction is the plain average of the skills somebody was seen in, worked out here from every pair of them.
    const planning = sheet.domains.find((d) => d.domain === 'planning')
    // With one visit in it a direction is only too early to tell. That is not the same as having no band.
    const started = sheetOf(visits.slice(4, 5)).domains.find((d) => d.domain === 'planning')
    expect(started?.says.en).toBe('Too early to say more than what was counted. That takes 3 visits with different tasks, in at least 2 places.')
    // Only skills that somebody was seen in belong to it. The others are not counted as anything.
    expect(started?.skills).toEqual(['sequencing', 'prioritising'])
    const [a, b, c] = ['sequencing', 'prioritising', 'resources'] as const
    expect(planning?.skills).toEqual([a, b, c])
    const usual = (3 + 2 * (priorCorrelation(a, b) + priorCorrelation(a, c) + priorCorrelation(b, c))) / 9
    const { mean, cov, size } = profile.belief
    const at = [a, b, c].map((id) => facet(id).index)
    const middle = at.reduce((sum, i) => sum + (mean[i] ?? 0), 0) / 3 / Math.sqrt(usual)
    const spread = Math.sqrt(at.reduce((sum, i) => sum + at.reduce((row, j) => row + (cov[i * size + j] ?? 0), 0), 0) / 9 / usual)
    expect(planning?.band?.mean).toBeCloseTo(middle, 10)
    expect((planning?.band?.high ?? 0) - (planning?.band?.low ?? 0)).toBeCloseTo(2 * 1.2816 * spread, 10)
    expect(planning?.says.en).toContain(`This is the average of the skills visited here: ${[a, b, c].map((id) => facet(id).name.en).join(', ')}.`)
  })

  it('draws the line in the middle only after many places, on more than one day, with enough people behind them', () => {
    // No planned skill is looked at in more than two places yet, so one thing is watched for in eight of them here.
    const many = (day: (i: number) => number): VisitRecord[] => PLACES.slice(0, 8).map((p, i) => visitTo(p.station, day(i), share(0.6), { reading: visitTo('aqueduct', 0, share(0.6)).reading }))
    const twoDays = many((i) => i % 2)
    peopleBehind(300)
    expect(skill(sheetOf(twoDays), 'precision')).toMatchObject({ state: 'point', places: 8 })
    expect(skill(sheetOf(twoDays), 'precision').says.en).toContain('The line in the middle is our best guess.')
    expect(skill(sheetOf(twoDays.slice(0, 4)), 'precision').state).toBe('range')
    expect(skill(sheetOf(many(() => 5)), 'precision').state).toBe('range')
    // Two places are never enough: whoever has a knack for both would be drawn too far out, for ever.
    const two = Array.from({ length: 30 }, (_, i) => visitTo(i % 2 ? 'watch' : 'aqueduct', i * 100, share(0.6), { family: i % 3 }))
    expect(skill(sheetOf(two), 'precision').state).toBe('range')
    peopleBehind(299)
    expect(skill(sheetOf(twoDays), 'precision').state).toBe('range')
  })

  it('gives skills without a band none, whatever happens there', () => {
    peopleBehind(5000)
    const rng = createRng('facts only')
    const visits = PLACES.flatMap((p) => [0, 1, 2].map((family) => visitTo(p.station, rng.int(0, 900), (of) => rng.int(0, of), { family })))
    const sheet = sheetOf(visits)
    const bands = sheet.facets.filter((f) => f.band).map((f) => f.facet)
    expect(bands).toEqual(expect.arrayContaining(['precision', 'sharing', 'prioritising']))
    for (const { id, report } of FACETS.filter((f) => f.report !== 'value')) {
      const entry = skill(sheet, id)
      expect(entry.band, `${id}, told as ${report}`).toBeNull()
      if (entry.state !== 'not-visited') expect(entry.says.en).toBe('For this skill we only tell what was counted. It gets no band.')
    }
    // A direction with nothing but such skills has none either, and says why.
    expect(sheet.domains.find((d) => d.domain === 'tenacity')).toMatchObject({ band: null, state: 'facts', skills: [], says: { en: 'What was seen in this direction is told skill by skill. It gets no band.' } })
  })

  it('lets two skills that cannot be told apart share one band, and says so', () => {
    peopleBehind(300)
    const visits = [visitTo('cistern', 0, share(0.8)), visitTo('oasis', 1, share(0.8)), visitTo('oasis', 50, share(0.8), { family: 1 }), visitTo('cistern', 90, share(0.8), { family: 1 })]
    const sheet = sheetOf(visits)
    const [cause, systems] = [skill(sheet, 'cause'), skill(sheet, 'systems')]
    expect(cause.band).not.toBeNull()
    expect(cause.band).toEqual(systems.band)
    expect(cause.says.en).toContain(`We cannot tell “${facet('cause').name.en}” and “${facet('systems').name.en}” apart yet, so they share one band.`)
  })

  it('leaves out what somebody did for themselves, and every visit that does not count', () => {
    peopleBehind(300)
    const counted = [visitTo('watch', 0, share(0.4)), visitTo('aqueduct', 1, share(0.4)), visitTo('aqueduct', 40, share(0.4), { family: 1 })]
    const own = [visitTo('oasis', 5, share(1), { counted: false, purpose: 'explore', application: null }), visitTo('aqueduct', 20, share(1), { counted: false }), visitTo('watch', 90, share(1), { counted: false })]
    const [without, withThem] = [sheetOf(counted), sheetOf([...own, ...counted])]
    const apart = (sheet: PlayerSheet): unknown => ({ ...sheet, facets: sheet.facets.map(({ helps: _, ...f }) => f), domains: sheet.domains.map(({ helps: _, ...d }) => d) })
    expect(apart(withThem)).toEqual(apart(without))
    // Only the list of places knows that somebody has been there.
    expect(skill(withThem, 'resources').helps[0]?.says.en).toBe('The Steps: no visit has counted there yet.')
  })

  it('tells nothing from what is only written down for later studies', () => {
    const visit = cisternVisit('v-000000000001', {}, { startedOn: iso(0) })
    const evidence = visit.reading.evidence.filter((e) => observable(e.observable).use === 'logged' && e.of > 0)
    expect(evidence.length).toBeGreaterThan(0)
    const sheet = playerSheet({ ...base, visits: [{ ...visit, reading: { ...visit.reading, evidence, facts: [] } }] })
    for (const entry of [...sheet.facets, ...sheet.domains]) expect(entry).toMatchObject({ state: 'not-visited', places: 0 })
    expect(sheet.forecasts.visits.map((v) => v.results)).toEqual([[]])
  })

  it('is made from the record alone, so the same record always gives the same sheet', () => {
    peopleBehind(300)
    const rng = createRng('same record')
    const visits = played(drawPerson(rng), [['watch', 0, 0], ['aqueduct', 3, 1], ['storm', 40, 0], ['aqueduct', 41, 2], ['oasis', 90, 1]], rng)
    const sheet = sheetOf(visits)
    expect(sheetOf(rng.shuffle(visits))).toEqual(sheet)
    expect(sheetOf(JSON.parse(JSON.stringify(visits)))).toEqual(sheet)
  })

  it('still opens when a place has closed or watches for other things now', () => {
    const old = visitTo('mast', 4, share(0.5))
    old.reading.evidence.push({ observable: 'something.of.long.ago', episode: 0, level: 1, hits: 3, of: 4 })
    old.reading.facts.push({ id: 'crew', facet: 'leading', tone: 'plain', text: { en: 'The crew pulled together 3 times out of 4.', fr: 'L’équipe a tiré ensemble 3 fois sur 4.' } })
    const sheet = playerSheet({ ...base, visits: [old] }, [])
    expect(skill(sheet, 'leading')).toMatchObject({ state: 'too-early', places: 1, helps: [], seen: [{ place: { en: 'A place that is closed now, 5 January 2027', fr: 'Un lieu aujourd’hui fermé, 5 janvier 2027' } }] })
  })

  it('fits the compass and the rivers of the kit as it is', () => {
    peopleBehind(300)
    const { facets } = sheetOf([visitTo('watch', 0, share(0.4)), visitTo('aqueduct', 1, share(0.4)), visitTo('aqueduct', 40, share(0.4), { family: 1 })])
    const known: readonly SkillSeen[] = facets
    const rivers: readonly SkillWithPlaces[] = facets
    const page = renderToStaticMarkup(createElement(Compass, { skills: known })) + renderToStaticMarkup(createElement(SkillTree, { skills: rivers }))
    // One band on the wheel, one in the legend.
    expect(page.split('k-compass-band').length - 1).toBe(2)
  })

  it('opens without waiting for somebody with sixty visits', () => {
    const rng = createRng('sixty')
    const visits = Array.from({ length: 60 }, (_, i) => {
      const { station, yields } = PLACES[i % PLACES.length] ?? PLACES[0] ?? { station: 'cistern', yields: () => [] }
      const evidence = yields(2).flatMap((y) => [1, 2, 3].map((level) => ({ observable: y.observable, episode: level, level, hits: rng.int(0, Math.ceil(y.of / 3)), of: Math.ceil(y.of / 3) })))
      return visitTo(station, i * 9, share(0), { family: i % 3, id: `v-sixty-${i}`, reading: { evidence, facts: [], flags: [], commitments: [], measures: {} } })
    })
    const times = Array.from({ length: 6 }, () => {
      const start = performance.now()
      sheetOf(visits)
      return performance.now() - start
    })
    // About a tenth of a second on a free machine; the limit leaves room for a busy one.
    expect(Math.min(...times)).toBeLessThan(1000)
  })
})

const asVisit = (v: VisitRecord): Visit => ({ station: v.station, day: dayOf(v.startedOn), familiar: v.familiar, evidence: v.reading.evidence })

/** How many times likelier a record becomes when each visit is expected from the ones before it, and not as from a stranger. */
function oddsOf(visits: readonly VisitRecord[]): number {
  let profile = newProfile()
  let odds = 1
  for (const visit of visits.map(asVisit)) {
    const morning = takeIn(profile, { ...visit, evidence: [] }).profile
    odds *= Math.exp(foretell(morning.belief, visit).ahead)
    profile = takeIn(morning, visit).profile
  }
  return odds
}

describe('a simulated crowd', () => {
  const PLAN = [['watch', 0, 0], ['aqueduct', 1, 0], ['heliograph', 30, 0], ['aqueduct', 60, 1], ['storm', 61, 0], ['herald', 90, 0], ['caravan', 120, 1], ['storm', 150, 1], ['herald', 200, 2]] as const

  it('finds the right value in eight of ten bands, and in its ranges as often as it says', { timeout: 120_000 }, () => {
    peopleBehind(300)
    const rng = createRng('crowd')
    let [bands, held, ahead, unsure] = [0, 0, 0, 0]
    const results = Array.from({ length: 200 }, () => {
      const person = drawPerson(rng)
      const visits = played(person, PLAN, rng)
      const sheet = sheetOf(visits)
      for (const id of ['precision', 'sharing', 'prioritising'] as const) {
        const { band } = skill(sheet, id)
        if (!band) continue
        bands++
        if (person.skill[id] >= band.low && person.skill[id] <= band.high) held++
      }
      // "Helps" is said from twenty to one, worked out here once more from visit to visit, and not before.
      const odds = oddsOf(visits)
      const helps = sheet.forecasts.says.en.includes('What we saw of you before helps us to say what comes next.')
      expect(helps, `odds of ${odds}`).toBe(odds >= 20)
      expect(sheet.forecasts.says.en.includes('does not help us yet')).toBe(!helps)
      if (helps) ahead++
      else if (odds > 1) unsure++
      const { inside, of } = sheet.forecasts
      return { inside, of, likely: sheet.forecasts.visits.flatMap((v) => v.results).filter((r) => r.from > 0 || r.to < r.of).reduce((sum, r) => sum + r.likely, 0) }
    })
    // Three standard errors of that many bands.
    expect(bands).toBeGreaterThan(200)
    expect(Math.abs(held / bands - 0.8)).toBeLessThan(0.08)
    const total = (of: (r: (typeof results)[number]) => number): number => results.reduce((sum, r) => sum + of(r), 0)
    expect(total((r) => r.of)).toBeGreaterThan(2500)
    expect(Math.abs(total((r) => r.inside) - total((r) => r.likely)) / total((r) => r.of)).toBeLessThan(0.03)
    // What was seen of somebody does help, for some of them so clearly that a sheet may say it, for others less clearly.
    expect(ahead).toBeGreaterThan(5)
    expect(unsure).toBeGreaterThan(20)
  })

  it('tells of a change in fewer than one sheet in twenty when nobody has changed', { timeout: 120_000 }, () => {
    const rng = createRng('nobody changed')
    const twice = (['watch', 'aqueduct', 'storm', 'herald'] as const).flatMap((station, i) => [[station, i, 0], [station, 60 + i, 1]] as const)
    for (const places of [1, 4]) {
      const plan = twice.slice(0, places * 2)
      const alarms = Array.from({ length: 700 }, () => changes(measuredVisits({ visits: played(drawPerson(rng), plan, rng) }), () => ({ en: 'x', fr: 'x' })))
      expect(alarms.every((a) => a.compared === places)).toBe(true)
      // 5 in 100 at most, and three standard errors of 700 sheets.
      expect(alarms.filter((a) => a.found.length > 0).length / alarms.length, `${places} places`).toBeLessThan(0.075)
    }
  })

  it('does see somebody who has really become another', () => {
    const rng = createRng('another person')
    const seen = Array.from({ length: 100 }, () => {
      const before = played(averagePerson({ precision: -2.5, reliability: -2.5 }), [['aqueduct', 0, 0]], rng)
      const after = played(averagePerson({ precision: 2.5, reliability: 2.5 }), [['aqueduct', 400, 0]], rng)
      return changes(measuredVisits({ visits: [...before, ...after] }), () => ({ en: 'x', fr: 'x' })).found
    })
    expect(seen.filter((f) => f[0]?.more).length).toBeGreaterThan(85)
    expect(seen.some((f) => f[0]?.more === false)).toBe(false)
  })
})

describe('what was expected', () => {
  /** The chance of each count, by a fine sum over standings and the formula for a binomial, for somebody of whom only mean and spread are known. */
  function chances(of: number, mean: number, sd: number, guess: number, slope: number, hard: number): number[] {
    const choose = Array.from({ length: of + 1 }, () => 1)
    for (let k = 1; k <= of; k++) choose[k] = ((choose[k - 1] ?? 0) * (of - k + 1)) / k
    const out = choose.map(() => 0)
    for (let i = -600; i <= 600; i++) {
      const z = i / 100
      const p = guess + (1 - guess) / (1 + Math.exp(-slope * (mean + sd * z - hard)))
      const weight = Math.exp(-0.5 * z * z) / 100 / Math.sqrt(2 * Math.PI)
      choose.forEach((c, k) => (out[k] = (out[k] ?? 0) + weight * c * p ** k * (1 - p) ** (of - k)))
    }
    return out
  }

  it('is the middle of what was possible, at least eight in ten', () => {
    // A stranger at the storm: skill 1, ease .35, knack .95 and form .85 make a spread of 1.655.
    const sd = Math.sqrt(1 + 0.35 ** 2 + 0.95 ** 2 + 0.85 ** 2)
    const p = chances(20, 0, sd, 0.1, 1.2, -0.2)
    let from = 0
    let below = 0
    while (below + (p[from] ?? 0) <= 0.1) below += p[from++] ?? 0
    let to = 20
    let above = 0
    while (above + (p[to] ?? 0) <= 0.1) above += p[to--] ?? 0
    const { results } = foretell(newProfile().belief, { station: 'storm', day: 0, familiar: 0, evidence: [{ observable: 'planned.storm.0', episode: 0, level: 2, hits: 11, of: 20 }] })
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({ of: 20, from, to, seen: 11, inside: true })
    expect(results[0]?.likely).toBeCloseTo(1 - below - above, 4)
    expect(results[0]?.likely).toBeGreaterThanOrEqual(0.8)
    expect(results[0]?.says.en).toBe(`The Night of Leaks 0: we expected ${from} to ${to} of 20. It was 11.`)
  })

  it('counts part of a success towards the nearest whole one, and says it as it was', () => {
    const told = (hits: number, standing = 0): ReturnType<typeof foretell>['results'][number] | undefined => {
      const { belief } = newProfile()
      belief.mean[facet('prioritising').index] = standing
      return foretell(belief, { station: 'storm', day: 0, familiar: 0, evidence: [{ observable: 'planned.storm.0', episode: 0, level: 2, hits, of: 20 }] }).results[0]
    }
    const { from = 0, to = 0 } = told(10) ?? {}
    expect([from - 0.6, from - 0.4, to + 0.4, to + 0.6].map((hits) => told(hits)?.inside)).toEqual([false, true, true, false])
    expect(told(10.5)?.says).toEqual({ en: `The Night of Leaks 0: we expected ${from} to ${to} of 20. It was 10.5.`, fr: `The Night of Leaks 0 : nous attendions entre ${from} et ${to} sur 20. Il y en a eu 10,5.` })
    // Of somebody for whom everything always came off, one number is expected and not a range.
    expect(told(19, 30)?.says).toEqual({ en: 'The Night of Leaks 0: we expected 20 of 20. It was 19.', fr: 'The Night of Leaks 0 : nous en attendions 20 sur 20. Il y en a eu 19.' })
  })

  it('takes into account how well a place is known, and what is known about the person', () => {
    const own = 1 + 0.35 ** 2 + 0.95 ** 2 + 0.85 ** 2
    const visit = (hits: number, familiar: number): Visit => ({ station: 'storm', day: 0, familiar, evidence: [{ observable: 'planned.storm.0', episode: 0, level: 2, hits, of: 20 }] })
    // Whoever knows a place by half gains a fifth of a standard deviation there, some more and some less.
    const known = chances(20, 0, Math.sqrt(own + (0.5 * 0.58) ** 2), 0.1, 1.2, -0.2 - 0.5 * 0.4)
    const [result] = foretell(newProfile().belief, visit(11, 0.5)).results
    const inside = known.slice(result?.from, (result?.to ?? 0) + 1).reduce((a, b) => a + b, 0)
    expect(result?.likely).toBeCloseTo(inside, 4)
    expect(chances(20, 0, Math.sqrt(own), 0.1, 1.2, -0.2).slice(result?.from, (result?.to ?? 0) + 1).reduce((a, b) => a + b, 0)).not.toBeCloseTo(inside, 3)
    // Somebody known to stand one step higher: how much likelier that made each result than knowing nobody.
    const { belief } = newProfile()
    belief.mean[facet('prioritising').index] = 1
    const [higher, stranger] = [chances(20, 1, Math.sqrt(own), 0.1, 1.2, -0.2), chances(20, 0, Math.sqrt(own), 0.1, 1.2, -0.2)]
    for (const hits of [0, 6, 13, 20]) expect(foretell(belief, visit(hits, 0)).ahead).toBeCloseTo(Math.log((higher[hits] ?? 0) / (stranger[hits] ?? 1)), 2)
  })

  it('comes from the visits before, never from the visit itself or from later ones', () => {
    const plan = [visitTo('storm', 0, share(0.5)), visitTo('caravan', 30, share(0.9)), visitTo('storm', 60, share(0.7), { family: 1, familiar: 0.3 })]
    const ranges = (visits: VisitRecord[]): Array<{ from: number; to: number; of: number }> => sheetOf(visits).forecasts.visits.toReversed().flatMap((v) => v.results.map(({ from, to, of }) => ({ from, to, of })))
    const [first, second, third] = plan
    if (!first || !second || !third) throw new Error('three visits are needed')
    const whole = ranges(plan)
    expect(ranges([first, second])).toEqual(whole.slice(0, 3))
    expect(ranges([first, second, visitTo('storm', 60, share(0), { family: 1, familiar: 0.3 })])).toEqual(whole)
    // What came before does move it: after a visit where nothing came off, less is expected.
    const low = ranges([visitTo('storm', 0, share(0)), third])
    const high = ranges([visitTo('storm', 0, share(1)), third])
    expect(low[1]?.from).toBeLessThan(high[1]?.from ?? 0)
    expect(low[1]?.to).toBeLessThanOrEqual(high[1]?.to ?? 0)
  })

  it('is counted openly, with the number we should reach by our own figures', () => {
    const { forecasts } = sheetOf([visitTo('storm', 0, share(0)), visitTo('oasis', 5, share(0.5))])
    const all = forecasts.visits.flatMap((v) => v.results)
    expect(forecasts.visits.map((v) => v.place.en)).toEqual(['The Steps, 6 January 2027', 'The Night of Leaks, 1 January 2027'])
    // By hand: nothing came off in the storm, which lies outside; both results at the steps lie inside.
    expect(all.map((r) => r.inside)).toEqual([true, true, false])
    expect(forecasts).toMatchObject({ inside: 2, of: 3 })
    expect(all.reduce((sum, r) => sum + r.likely, 0)).toBeCloseTo(2.6, 0)
    expect(forecasts.says.en).toContain('Results inside our range: 2 of 3. By our own numbers it should be about 3.')
    // Before a first visit there was nothing to go by, so nothing is said about whether it helped.
    expect(forecasts.says.en).toContain('What we saw of you before')
    expect(sheetOf([visitTo('storm', 0, share(0))]).forecasts.says.en).not.toContain('What we saw of you before')
    expect(forecasts.says.fr).toContain('Résultats dans notre fourchette : 2 sur 3.')
  })

  it('counts nothing as kept where every result would have fitted', () => {
    const tiny = visitTo('storm', 0, share(0), { reading: { evidence: [{ observable: 'planned.storm.0', episode: 0, level: 2, hits: 1, of: 2 }], facts: [], flags: [], commitments: [], measures: {} } })
    const { forecasts } = sheetOf([tiny])
    expect(forecasts).toMatchObject({ inside: 0, of: 0 })
    expect(forecasts.visits[0]?.results[0]).toMatchObject({ from: 0, to: 2, inside: true })
    expect(forecasts.visits[0]?.results[0]?.says.en).toBe('The Night of Leaks 0: we could not narrow it down beforehand. It was 1 of 2.')
    expect(forecasts.says.en).toContain('So far that was so wide that every result would have fitted.')
  })
})

describe('a change', () => {
  const at = (familiar: number, hits: number): Visit => ({ station: 'aqueduct', day: 0, familiar, evidence: [{ observable: 'planned.aqueduct.0', episode: 0, level: 2, hits, of: 40 }] })

  it('is measured in both visits alone, with the form of two days and the usual practice in between', () => {
    /** What one visit says by itself, summed up over a fine grid with a very wide belief. */
    const alone = (hits: number, familiar: number): { mean: number; variance: number } => {
      let [s0, s1, s2] = [0, 0, 0]
      for (let u = -15; u <= 15; u += 0.002) {
        const p = 0.1 + 0.9 / (1 + Math.exp(-1.2 * (u + 0.2 + 0.4 * familiar)))
        const w = Math.exp(hits * Math.log(p) + (40 - hits) * Math.log(1 - p) - 0.5 * (u / 2.5) ** 2)
        s0 += w
        s1 += w * u
        s2 += w * u * u
      }
      return { mean: s1 / s0, variance: s2 / s0 - (s1 / s0) ** 2 }
    }
    const [a, b] = [alone(18, 0), alone(31, 0.55)]
    const change = difference(at(0, 18), at(0.55, 31))
    expect(change?.by).toBeCloseTo(b.mean - a.mean, 3)
    expect(change?.sd).toBeCloseTo(Math.sqrt(a.variance + b.variance + 2 * 0.85 ** 2 + (0.58 * 0.55) ** 2), 3)
    // Thirteen more in forty look like much, and lie inside what two ordinary days give.
    expect(Math.abs(change?.by ?? 0) / (change?.sd ?? 1)).toBeLessThan(1.96)
  })

  it('takes the usual gain of coming back off again', () => {
    // From the research on practice: one earlier visit is worth 0.22 of a standard deviation.
    expect(difference(at(0, 24), at(0.55, 24))?.by).toBeCloseTo(-0.22, 1)
    expect(difference(at(0.4, 24), at(0.4, 24))?.by).toBeCloseTo(0, 10)
    // That the controls come easier is no news about anybody: they do for everybody who comes back.
    declareObservables([{ ...observable('planned.aqueduct.0'), id: 'planned.hands', loads: {}, kind: 'control' }])
    const hands = (hits: number): Visit => ({ station: 'aqueduct', day: 0, familiar: 0, evidence: [{ observable: 'planned.hands', episode: 0, level: 2, hits, of: 40 }] })
    expect(difference(hands(2), hands(40))).toBeNull()
    const [one, two] = [at(0, 18), at(0.55, 31)]
    expect(difference({ ...one, evidence: [...one.evidence, ...hands(2).evidence] }, { ...two, evidence: [...two.evidence, ...hands(40).evidence] })).toEqual(difference(one, two))
    // Nothing in common, nothing to compare.
    expect(difference(at(0, 24), { station: 'aqueduct', day: 0, familiar: 0, evidence: [{ observable: 'planned.aqueduct.1', episode: 0, level: 2, hits: 3, of: 12 }] })).toBeNull()
  })

  it('is told with its place and its two days, and otherwise the sheet says why there is none', () => {
    const [first, last] = [visitTo('aqueduct', 4, share(0.05)), visitTo('aqueduct', 200, share(1), { family: 1, familiar: 0.27 })]
    expect(sheetOf([first]).changes).toEqual({ found: [], says: { en: 'A change can only be seen at a place you have been to twice.', fr: 'Un changement ne se voit que dans un lieu visité deux fois.' } })
    expect(sheetOf([first, visitTo('aqueduct', 200, share(0.2), { family: 1, familiar: 0.27 })]).changes.says.en).toMatch(/nothing differs by more than luck and practice usually explain/)
    expect(sheetOf([first, last]).changes.found).toEqual([{ station: 'aqueduct', more: true, says: { en: 'The Upper Aqueduct: more came off on 20 July 2027 than on 5 January 2027. Luck and practice alone would rarely do that.', fr: 'The Upper Aqueduct : le 20 juillet 2027, plus de choses ont réussi que le 5 janvier 2027. La chance et l’habitude seules le font rarement.' } }])
    // Of three visits the first and the last are compared, whatever lay between them.
    const between = visitTo('aqueduct', 100, share(1), { family: 2, familiar: 0.27 })
    expect(sheetOf([first, between]).changes.found).toHaveLength(1)
    expect(sheetOf([first, between, visitTo('aqueduct', 200, share(0.05), { family: 1, familiar: 0.27 })]).changes.found).toEqual([])
    // Less is told in the same words, without a reason that nobody knows.
    const [less] = sheetOf([visitTo('aqueduct', 0, share(1)), visitTo('aqueduct', 200, share(0.05), { family: 1 })]).changes.found
    expect(less?.more).toBe(false)
    expect(less?.says.en).toMatch(/The place cannot know the reason\.$/)
  })
})

describe('what would tell more', () => {
  it('names places that look at the skill, new ones first, three at most', () => {
    const visits = [visitTo('aqueduct', 0, share(0.5)), visitTo('watch', 1, share(0.5)), visitTo('mast', 2, share(0.5))]
    const sheet = sheetOf(visits)
    for (const entry of sheet.facets) {
      expect(entry.helps.length).toBeLessThanOrEqual(3)
      expect(new Set(entry.helps.map((h) => h.station)).size).toBe(entry.helps.length)
      for (const { station } of entry.helps) {
        const { claims = {} } = PLACES.find((p) => p.station === station) ?? {}
        const same = entry.facet === 'cause' || entry.facet === 'systems' ? (['cause', 'systems'] as const) : [entry.facet]
        expect(same.some((id) => (claims[id] ?? 0) > 0), `${station} for ${entry.facet}`).toBe(true)
      }
      const known = entry.helps.map((h) => h.from !== null)
      expect(known).toEqual(known.toSorted((a, b) => Number(a) - Number(b)))
    }
    expect(skill(sheet, 'precision').helps.map((h) => h.station)).toEqual(['herald', expect.any(String), expect.any(String)])
  })

  it('gives the first day on which another visit counts, by the rules for everybody', () => {
    const visits = [0, 28, 70, 130].map((day, i) => visitTo('aqueduct', day, share(0.5), { family: i % 3 }))
    for (let n = 1; n <= visits.length; n++) {
      const journey: Journey = { ...base, visits: visits.slice(0, n) }
      const help = skill(playerSheet(journey, PLACES), 'reliability').helps.find((h) => h.station === 'aqueduct')
      const plays = playsOf(journey)
      let day = dayOf(visits[n - 1]?.startedOn ?? '')
      while (!mayCount(plays, 'aqueduct', day).counts) day++
      expect(help?.from).toBe(dateOf(day))
    }
    // Four in a year are enough: after the fourth the first of them has to be a year old.
    expect(skill(sheetOf(visits), 'reliability').helps[0]).toMatchObject({ from: '2028-01-01', says: { en: 'The Upper Aqueduct: another visit counts from 1 January 2028.' } })
  })

  it('asks for another view after a visit far above everything before, until there was one', () => {
    const [before, above] = [visitTo('oasis', 0, share(0)), visitTo('oasis', 40, share(1), { family: 1, familiar: 0.27 })]
    expect(sheetOf([before]).offers).toEqual([])
    const { offers } = sheetOf([before, above])
    expect(offers).toEqual([{ facet: 'systems', station: 'cistern', says: { en: `We would like another view of “${facet('systems').name.en}”. Here is a different place: The Cistern.`, fr: `Nous aimerions voir « ${facet('systems').name.fr} » autrement. Voici un autre lieu : The Cistern.` } }])
    expect(sheetOf([before, above, visitTo('cistern', 45, share(0.5))]).offers).toEqual([])
    // The same place once more is no other view.
    expect(sheetOf([before, above, visitTo('oasis', 80, share(0.5), { family: 2, familiar: 0.4 })]).offers).toEqual(offers)
    // A first visit is never compared with anything, however well it went.
    expect(sheetOf([visitTo('oasis', 0, share(1))]).offers).toEqual([])
    // Where only facts are told, another view would change nothing. The evening fire is built for such a skill, and other places look at it.
    const fire = [visitTo('tales', 0, share(0)), visitTo('tales', 40, share(1), { family: 1, familiar: 0.27 })]
    expect(surplus(profileOf(fire.slice(0, 1).map(asVisit)).profile, asVisit(fire[1] ?? visitTo('tales', 40, share(1))))?.ask).toBe(true)
    expect(facet('support').report).toBe('facts')
    expect(sheetOf(fire).offers).toEqual([])
  })
})

describe('the words of a sheet', () => {
  it('are finished in both languages, whatever happened', () => {
    peopleBehind(150)
    const rng = createRng('words')
    for (let i = 0; i < 12; i++) {
      const visits = Array.from({ length: rng.int(0, 14) }, (_, k) => visitTo(rng.pick(PLACES).station, k * rng.int(1, 60), (of) => rng.int(0, of), { family: rng.int(0, 2), id: `v-words-${k}`, counted: rng.chance(0.8) }))
      const sheet = sheetOf(visits)
      const says: Text[] = [sheet.says, sheet.forecasts.says, sheet.changes.says, ...sheet.changes.found.map((c) => c.says), ...sheet.offers.map((o) => o.says), ...[...sheet.facets, ...sheet.domains].flatMap((e) => [e.says, ...e.helps.map((h) => h.says)]), ...sheet.forecasts.visits.flatMap((v) => [v.place, ...v.results.map((r) => r.says)])]
      for (const { en, fr } of says) {
        expect(`${en}${fr}`).not.toMatch(/[{}]|undefined|NaN|Infinity/)
        expect(en.length * fr.length).toBeGreaterThan(0)
      }
    }
  })

  it('know the gates by their real numbers', () => {
    expect(GATES).toEqual({ tasks: 3, places: 2, band: 0.5, line: 0.7, caution: 0.8, usual: 100, strength: 300, days: 2 })
    expect(Object.isFrozen(GATES)).toBe(true)
  })

  it('come from the belief of the morning, before the visit has taught anything', () => {
    const [first, second] = [visitTo('storm', 0, share(1)), visitTo('storm', 50, share(0.4), { family: 1, familiar: 0.27 })]
    // Fifty days without a visit let a skill drift; the forecast has to know that too.
    const morning = takeIn(takeIn(newProfile(), asVisit(first)).profile, { ...asVisit(second), evidence: [] }).profile
    expect(sheetOf([first, second]).forecasts.visits[0]?.results).toEqual(foretell(morning.belief, asVisit(second)).results)
  })
})
