import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { declareObservables, observable } from '@/science/calibration'
import { MOMENTS, STATION_IDS, type Reading } from '@/science/evidence'
import { averagePerson, drawPerson, present } from '@/science/people'
import { isFacetId, type FacetId } from '@/science/taxonomy'
import { replay, type Band, type Deal, type Station } from '@/stations/contract'
import type { Text } from '@/i18n/text'

/**
 * What every station has to live up to, whoever builds it. A new station is covered as soon as it is
 * listed in src/stations/index.ts. One that is not listed yet, or whose neighbours are being built, is
 * tried on its own with: PLACE=cistern npx vitest run tests/stations.test.ts
 */
const list: Station[] = await (async () => {
  const one = STATION_IDS.find((id) => id === process.env.PLACE)
  if (!one) return Object.values((await import('@/stations')).STATIONS)
  const found = ((await import(`../src/stations/${one}/index.ts`)) as Record<string, Station>)[one]
  if (!found) throw new Error(`src/stations/${one}/index.ts exports no ${one}`)
  declareObservables(found.observables)
  return [found]
})()

const BANDS: readonly Band[] = [1, 2, 3]

/** Words that promise what a game cannot know, or that turn an observation into a verdict. */
const NEVER_EN = /\b(honest|honesty|integrity|personality|intelligen\w*|IQ|resilien\w*|gritty|grit|agile|stress[- ]resistant|talent(ed)?|potential|weak(ness)?|poor|bad|fail(ed|ure)?|excellent|brilliant|cheat\w*|suspicious|anxious|emotion\w*)\b/i
const NEVER_FR = /(honnête|honnêteté|intégrité|personnalité|intelligen\w*|\bQI\b|résilien\w*|agile|résistan\w* au stress|talent\w*|potentiel|faible|mauvais|échec|échou\w*|excellent|brillant|trich\w*|suspect|anxieu\w*|émotion\w*)/i
/** Words of praise and blame, which have no business in what the scribe remembers. */
const JUDGES_EN = /\b(well done|good|better|best|perfect|correct|wrong|mistakes?|errors?|missed|succeed\w*|points?|win|won|lost|slow|fast|quick\w*|clever)\b/i
const JUDGES_FR = /(?<!\p{L})(bravo|parfait\w*|mieux|meilleure?s?|erreurs?|fautes?|raté\w*|réussi\w*|manqué\w*|gagné\w*|perdu\w*|lent\w*|vite|rapide\w*|malin)(?!\p{L})/iu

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
    expect(station.observables.find((o) => o.id === f.id)?.use, `${where}: ${f.id} is told, so it has to be something this place scores`).toBe('scored')
    expect(f.count, `${f.id}: a fact carries the count behind it`).toBeDefined()
    if (f.count) {
      expect(f.count.of, f.id).toBeGreaterThan(0)
      expect(f.count.hits, f.id).toBeLessThanOrEqual(f.count.of)
      expect(Number.isInteger(f.count.hits) && Number.isInteger(f.count.of), `${f.id}: things that were counted come in whole numbers`).toBe(true)
    }
    if (f.moment) checkText({ path: `${where} moment ${f.id}`, text: f.moment })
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
  for (const [k, v] of Object.entries(reading.measures)) expect(Number.isFinite(v), `${where}: measure ${k}`).toBe(true)
}

for (const station of list) {
  const deals: Deal[] = BANDS.flatMap((band) => station.families.flatMap((_, family) => [false, true].map((free) => ({ seed: 100 + band * 10 + family, band, family, free }))))

  describe(station.id, () => {
    it('says who it is in both languages', () => {
      for (const t of texts({ name: station.name, pitch: station.pitch, notice: station.notice, shows: station.shows, silent: station.silent, onlyIf: station.onlyIf, families: station.families, rule: station.rule, observables: station.observables.map(({ name, counts }) => ({ name, counts })) })) checkText(t)
      expect(station.rule.length, 'the task in writing, one for every set of rules').toBe(station.families.length)
      expect(Object.keys(station.claims).every(isFacetId)).toBe(true)
      for (const o of station.observables) {
        expect(o.id.startsWith(`${station.id}.`), o.id).toBe(true)
        expect(Object.keys(o.loads).every(isFacetId), o.id).toBe(true)
        expect(Object.keys(o.moments ?? {}).every((m) => (MOMENTS as readonly string[]).includes(m)), o.id).toBe(true)
        expect(Object.values(o.moments ?? {}).every((loads) => Object.keys(loads).every(isFacetId)), o.id).toBe(true)
        expect(o.share ?? 1, `${o.id}: a share is a part of one chance`).toBeGreaterThan(0)
        expect(o.share ?? 1).toBeLessThanOrEqual(1)
        expect(o.sources.length, `${o.id} rests on nothing`).toBeGreaterThan(0)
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
          // Where only the hands are looked at, it is the hands that differ.
          const person = { ...averagePerson(Object.fromEntries(tested.flatMap((o) => Object.keys(o.loads).map((f) => [f as FacetId, skill])))), ease: tested.every((o) => o.kind === 'control') ? skill : 0 }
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

    it('lets the scribe remember one small choice, in lines of equal length, without praise or blame', () => {
      const { line, plain, seen, values, of } = station.echo
      for (const t of [line, plain, seen, ...values]) {
        checkText({ path: 'echo', text: t })
        expect(t.en).not.toMatch(JUDGES_EN)
        expect(t.fr).not.toMatch(JUDGES_FR)
      }
      expect(values.length, 'a short list, and never a single value').not.toBe(1)
      expect(values.length).toBeLessThanOrEqual(5)
      if (values.length > 0) expect(line.en.includes('{x}') && line.fr.includes('{x}')).toBe(true)
      for (const x of values) for (const lang of ['en', 'fr'] as const) expect(Math.abs(line[lang].replace('{x}', x[lang]).length / plain[lang].length - 1), line[lang]).toBeLessThan(0.15)
      expect(of([])).toBeNull()
      const found = Array.from({ length: 20 }, (_, i) => {
        const rng = createRng(700 + i)
        const form = station.rules.deal({ seed: 700 + i, band: 2, family: i % station.families.length, free: false })
        return of(station.policy(form, present(averagePerson(), station.id, 0, rng.fork('day')), rng.fork('hands')).map(({ a }) => a))
      })
      for (const v of found) expect(v === null || (Number.isInteger(v) && v >= 0 && v < values.length), `${v}`).toBe(true)
      if (values.length > 0) expect(new Set(found.filter((v) => v !== null)).size, 'everybody would be told the same').toBeGreaterThan(1)
    })

    it('has a plain page, and a pilot as soon as it has a landscape', async () => {
      expect(typeof (await station.plain())).toBe('function')
      const there = await station.stage().then(() => true, (e: Error) => !e.message.includes('not built yet'))
      if (there) expect(typeof (await station.pilot()).act).toBe('function')
    })
  })
}
