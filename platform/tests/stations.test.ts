import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { observable } from '@/science/calibration'
import { TALLY_IDS, type Reading } from '@/science/evidence'
import { averagePerson, drawPerson, present } from '@/science/people'
import { isFacetId, type FacetId } from '@/science/taxonomy'
import { STATIONS } from '@/stations'
import { replay, type Band, type Deal, type Station } from '@/stations/contract'
import type { Text } from '@/i18n/text'

/**
 * What every station has to live up to, whoever builds it. A new station is covered as soon as
 * it is listed in src/stations/index.ts. Run one with: npx vitest run tests/stations.test.ts -t cistern
 */
const BANDS: readonly Band[] = [1, 2, 3]

/** Words that promise what a game cannot know, or that turn an observation into a verdict. */
const NEVER_EN = /\b(honest|honesty|integrity|personality|intelligen\w*|IQ|resilien\w*|gritty|grit|agile|stress[- ]resistant|talent(ed)?|potential|weak(ness)?|poor|bad|fail(ed|ure)?|excellent|brilliant|cheat\w*|suspicious|anxious|emotion\w*)\b/i
const NEVER_FR = /(honnête|honnêteté|intégrité|personnalité|intelligen\w*|\bQI\b|résilien\w*|agile|résistan\w* au stress|talent\w*|potentiel|faible|mauvais|échec|échou\w*|excellent|brillant|trich\w*|suspect|anxieu\w*|émotion\w*)/i

function texts(value: unknown, path = ''): Array<{ path: string; text: Text }> {
  if (value === null || typeof value !== 'object') return []
  const v = value as Record<string, unknown>
  if (typeof v.en === 'string' && typeof v.fr === 'string' && Object.keys(v).length === 2) return [{ path, text: v as unknown as Text }]
  return Object.entries(v).flatMap(([k, x]) => (typeof x === 'function' ? [] : texts(x, `${path}.${k}`)))
}

function checkText({ path, text }: { path: string; text: Text }): void {
  expect(text.en.trim(), path).not.toBe('')
  expect(text.fr.trim(), path).not.toBe('')
  // Any space will do in the source, `spaced` makes it one that never breaks; but there must be one.
  expect(text.fr, `${path}: no space before ; ! ?`).not.toMatch(/[\p{L}\d)][;!?]/u)
  for (const s of [text.en, text.fr]) {
    expect(s, `${path}: typewriter apostrophe`).not.toContain("'")
    expect(s, `${path}: unfilled blank`).not.toMatch(/undefined|NaN|\[object/)
  }
}

function checkReading(station: Station, reading: Reading, where: string): void {
  for (const e of reading.evidence) {
    const o = station.observables.find((x) => x.id === e.observable)
    expect(o, `${where}: ${e.observable} is not declared`).toBeDefined()
    expect(e.of, where).toBeGreaterThan(0)
    expect(e.hits, `${where}: ${e.observable}`).toBeGreaterThanOrEqual(0)
    expect(e.hits, `${where}: ${e.observable}`).toBeLessThanOrEqual(e.of + 1e-9)
    expect(e.level, where).toBeGreaterThanOrEqual(1)
    expect(e.level, `${where}: ${e.observable} level`).toBeLessThanOrEqual((o?.start.difficulty.length ?? 0) + 1e-9)
  }
  for (const f of reading.facts) {
    expect(isFacetId(f.facet), f.facet).toBe(true)
    checkText({ path: `${where} fact ${f.id}`, text: f.text })
    expect(f.text.en, `${f.id}: a fact is a number, never a verdict`).not.toMatch(NEVER_EN)
    expect(f.text.fr, `${f.id}: a fact is a number, never a verdict`).not.toMatch(NEVER_FR)
    expect(f.text.en, `${f.id}: a fact holds a number`).toMatch(/\d|\b(no|none|one|two|three|four|five|six|seven|eight|nine|ten|every|all|both|never|once|twice)\b/i)
  }
  for (const x of reading.flags) checkText({ path: `${where} flag ${x.id}`, text: x.text })
  for (const c of reading.commitments) {
    expect(c.p).toBeGreaterThanOrEqual(0)
    expect(c.p).toBeLessThanOrEqual(1)
  }
  for (const [id, t] of Object.entries(reading.tallies ?? {})) {
    expect(TALLY_IDS as readonly string[]).toContain(id)
    expect(t.hits).toBeLessThanOrEqual(t.of)
  }
  for (const [k, v] of Object.entries(reading.measures)) expect(Number.isFinite(v), `${where}: measure ${k}`).toBe(true)
}

for (const station of Object.values(STATIONS)) {
  const deals: Deal[] = BANDS.flatMap((band) => station.families.flatMap((_, family) => [false, true].map((free) => ({ seed: 100 + band * 10 + family, band, family, free }))))

  describe(station.id, () => {
    it('says who it is in both languages', () => {
      for (const t of texts({ name: station.name, pitch: station.pitch, notice: station.notice, shows: station.shows, silent: station.silent, onlyIf: station.onlyIf, families: station.families, rule: station.rule, observables: station.observables.map(({ name, counts }) => ({ name, counts })) })) checkText(t)
      expect(station.rule.length, 'the task in writing, one for every set of rules').toBe(station.families.length)
      expect(Object.keys(station.claims).every(isFacetId)).toBe(true)
      for (const o of station.observables) {
        expect(o.id.startsWith(`${station.id}.`), o.id).toBe(true)
        expect(Object.keys(o.loads).every(isFacetId), o.id).toBe(true)
        expect(o.start.difficulty.length, o.id).toBeGreaterThan(0)
        expect(o.guess).toBeLessThan(0.6)
      }
      expect(new Set(station.observables.map((o) => o.id)).size).toBe(station.observables.length)
    })

    it('deals the same form for the same seed, and another for another', () => {
      for (const d of deals) {
        const form = station.rules.deal(d)
        expect(JSON.stringify(station.rules.deal(d))).toBe(JSON.stringify(form))
        expect(JSON.stringify(station.rules.deal({ ...d, seed: d.seed + 1 }))).not.toBe(JSON.stringify(form))
      }
    })

    it('can be played to the end by anybody, and replayed to the same reading', () => {
      for (const d of deals) {
        const form = station.rules.deal(d)
        for (let i = 0; i < 6; i++) {
          const rng = createRng(d.seed * 7 + i)
          const record = station.policy(form, present(drawPerson(rng), station.id, 0, rng.fork('day')), rng.fork('hands'))
          expect(record.length).toBeGreaterThan(0)
          for (let k = 1; k < record.length; k++) expect((record[k] as { t: number }).t).toBeGreaterThanOrEqual((record[k - 1] as { t: number }).t)
          let s = station.rules.begin(form)
          let progress = station.rules.progress(form, s)
          expect(progress).toBeLessThan(0.05)
          for (const { t, a } of record) {
            const before = JSON.stringify(s)
            const next = station.rules.act(form, s, a, t)
            expect(JSON.stringify(s), 'act must not change the state it was given').toBe(before)
            const now = station.rules.progress(form, next)
            expect(now, 'progress never goes back').toBeGreaterThanOrEqual(progress - 1e-9)
            progress = now
            s = next
          }
          expect(station.rules.over(form, s), JSON.stringify(d)).toBe(true)
          expect(progress).toBeCloseTo(1, 6)
          expect(JSON.stringify(replay(station.rules, form, record))).toBe(JSON.stringify(s))
          const reading = station.rules.read(form, record)
          checkReading(station, reading, `${station.id} ${JSON.stringify(d)}`)
          expect(reading.flags.some((f) => f.id === 'left-early')).toBe(false)
          if (d.free) expect(reading.evidence.some((e) => e.kept), 'free play shows nothing that is kept for applications').toBe(false)
        }
      }
    })

    it('copes with somebody who leaves at any moment, or does nothing at all', () => {
      const d: Deal = { seed: 4, band: 2, family: 0, free: false }
      const form = station.rules.deal(d)
      const rng = createRng(31)
      const record = station.policy(form, present(averagePerson(), station.id, 0, rng.fork('day')), rng.fork('hands'))
      const nothing = station.rules.read(form, [])
      checkReading(station, nothing, 'nothing')
      expect(nothing.evidence.filter((e) => observable(e.observable).use === 'scored' && e.hits > 0)).toEqual([])
      for (const share of [0.1, 0.35, 0.6, 0.9]) checkReading(station, station.rules.read(form, record.slice(0, Math.floor(record.length * share))), `left at ${share}`)
    })

    it('gives more to those who have more of the skill', () => {
      const tested = station.observables.filter((o) => o.use === 'scored')
      const share = (skill: number): Map<string, { hits: number; of: number }> => {
        const sum = new Map<string, { hits: number; of: number }>()
        for (let i = 0; i < 90; i++) {
          const band = BANDS[i % 3] as Band
          const form = station.rules.deal({ seed: 900 + i, band, family: i % station.families.length, free: false })
          const rng = createRng(5000 + i)
          const person = averagePerson(Object.fromEntries(tested.flatMap((o) => Object.keys(o.loads).map((f) => [f as FacetId, skill]))))
          for (const e of station.rules.read(form, station.policy(form, present(person, station.id, 0, rng.fork('day')), rng.fork('hands'))).evidence) {
            const at = sum.get(e.observable) ?? { hits: 0, of: 0 }
            sum.set(e.observable, { hits: at.hits + e.hits, of: at.of + e.of })
          }
        }
        return sum
      }
      const low = share(-1.3)
      const high = share(1.3)
      for (const o of tested) {
        const a = low.get(o.id)
        const b = high.get(o.id)
        expect(a && b, `${o.id} was never offered`).toBeTruthy()
        if (a && b) expect(b.hits / b.of - a.hits / a.of, `${o.id}: ${(a.hits / a.of).toFixed(2)} -> ${(b.hits / b.of).toFixed(2)}`).toBeGreaterThan(0.1)
      }
    })

    it('offers about as many chances as it promises when quests are planned', () => {
      for (const band of BANDS) {
        const promised = new Map<string, number>()
        for (const y of station.yields(band)) promised.set(y.observable, (promised.get(y.observable) ?? 0) + y.of)
        const offered = new Map<string, number>()
        const n = 8
        for (let i = 0; i < n; i++) {
          const form = station.rules.deal({ seed: 40 + i, band, family: 0, free: false })
          const rng = createRng(60 + i)
          for (const e of station.rules.read(form, station.policy(form, present(averagePerson(), station.id, 0, rng.fork('day')), rng.fork('hands'))).evidence) offered.set(e.observable, (offered.get(e.observable) ?? 0) + e.of / n)
        }
        for (const [id, of] of promised) {
          expect(observable(id).use, `${id} is promised but not scored`).toBe('scored')
          const seen = offered.get(id) ?? 0
          expect(seen, `${id} in band ${band}: promised ${of}, offered ${seen.toFixed(1)}`).toBeGreaterThan(of * 0.6)
          expect(seen, `${id} in band ${band}: promised ${of}, offered ${seen.toFixed(1)}`).toBeLessThan(of * 1.6)
        }
      }
    })

    it('has a world, a plain page and a pilot', async () => {
      expect(typeof (await station.plain())).toBe('function')
      expect(typeof (await station.pilot()).act).toBe('function')
    })
  })
}
