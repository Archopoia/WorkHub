import { describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import { MOVEMENT } from '@/engine/player/Mover'
import type { Evidence } from '@/science/evidence'
import { averagePerson, drawPerson, present } from '@/science/people'
import type { Band, Timed } from '@/stations/contract'
import { spans } from '@/stations/spans'
import { BREATH, HEAD, laying, PACE, standing, surfacing, TROUGH, tying, watering, type Where } from '@/stations/spans/layout'
import { potsAtFirst, potsBefore } from '@/stations/spans/policy'
import { REACH, stands, tie, tread, untouched, type Lean, type Row, type Site, type Span, type Spot, type Tried } from '@/stations/spans/piles'
import { BREAK } from '@/stations/spans/reading'
import { BAYS, OLD, POTS, PULLS, ROWS, rules, SLANTED, STEPS, type Action, type Form, type State } from '@/stations/spans/rules'
import { climbed, costs, LESSONS } from '@/stations/spans/scene'

const BANDS: readonly Band[] = [1, 2, 3]
const OLD_PILES = 0
const LEANING = 1

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0)
const mean = (list: readonly number[]): number => sum(list) / list.length
const apart = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1])
const rowsOf = (span: Span): Row[] => (span.set === 'old' ? span.rows : [])
const leansOf = (span: Span): Lean[] => (span.set === 'leaning' ? span.rows : [])
const chances = (evidence: readonly Evidence[], id: string, level?: number): { hits: number; of: number } => {
  const some = evidence.filter((e) => e.observable === id && (level === undefined || e.level === level))
  return { hits: sum(some.map((e) => e.hits)), of: sum(some.map((e) => e.of)) }
}
/** Piles in reach that nobody has broken yet, counted from the left. */
const left = (span: Span, { gold, rows }: Site): number[] => (rowsOf(span)[gold]?.reach ?? []).map((_, i) => i).filter((i) => !rows[gold]?.broken.includes(i))
/** Forms are dealt once and looked at by several tests. */
const known = new Map<string, Form[]>()
function dealt(count: number, band: Band, family: number, free = false): Form[] {
  const key = `${band} ${family} ${free}`
  const forms = known.get(key) ?? []
  for (let seed = forms.length; seed < count; seed++) forms.push(rules.deal({ seed, band, family, free }))
  known.set(key, forms)
  return forms.slice(0, count)
}
/** One rope more on the side from which it holds the pile that leans. */
const oneMore = (span: Span, { gold, rows }: Site): Extract<Action, { do: 'rope' }> => {
  const { left: l, right: r } = rows[gold] as Tried
  return (leansOf(span)[gold] as Lean).side > 0 ? { do: 'rope', left: l + 1, right: r } : { do: 'rope', left: l, right: r + 1 }
}

describe('the piles of the High Spans', () => {
  it('give nothing away: from every one in reach just as many of the next row are in reach', () => {
    for (const band of BANDS) {
      const seen = OLD[band].map(() => new Set<number>())
      for (const { span } of dealt(500, band, OLD_PILES).flatMap((form) => form.bays)) {
        let from: Spot[] = [[0, 0]]
        rowsOf(span).forEach((row, r) => {
          for (const spot of from) seen[r]?.add(row.piles.filter((p) => apart(p, spot) <= REACH).length)
          from = row.reach.map((i) => row.piles[i] as Spot)
        })
      }
      expect(seen.map((counts) => [...counts])).toEqual(OLD[band].map((count) => [count]))
    }
  })

  it('can be told apart by a gutter, stand clear of each other and run on beyond those in reach', () => {
    for (const band of BANDS) {
      const least = { distance: Infinity, angle: Infinity, beside: Infinity, beyond: Infinity }
      const inBay: number[] = []
      for (const form of dealt(500, band, OLD_PILES)) {
        inBay.push(...form.bays.map(({ span }) => sum(rowsOf(span).map((row) => row.piles.length))))
        for (const span of [...form.bays.map((x) => x.span), ...form.cracks.flatMap((x) => [x.narrow, x.wide])]) {
          let from: Spot = [0, 0]
          for (const { piles, reach, sound } of rowsOf(span)) {
            const near = reach.map((i) => piles[i] as Spot)
            const angles = near.map((p) => (Math.atan2(p[0] - from[0], p[1] - from[1]) * 180) / Math.PI)
            least.distance = Math.min(least.distance, ...near.map((p) => apart(p, from)))
            least.angle = Math.min(least.angle, ...angles.slice(1).map((a, i) => a - (angles[i] as number)))
            least.beside = Math.min(least.beside, ...piles.slice(1).map((p, i) => apart(p, piles[i] as Spot)))
            least.beyond = Math.min(least.beyond, piles.length - reach.length)
            from = near[sound] as Spot
          }
        }
      }
      expect(least.distance).toBeGreaterThanOrEqual(23)
      expect(least.angle).toBeGreaterThanOrEqual(20)
      expect(least.beside).toBeGreaterThanOrEqual(12)
      expect(least.beyond).toBeGreaterThanOrEqual(1)
      expect(Math.min(...inBay)).toBeGreaterThanOrEqual(35)
      expect(Math.max(...inBay)).toBeLessThanOrEqual(58)
    }
  })

  it('bear by lot: neither the place among those in reach nor the end of a row says which', () => {
    for (const band of BANDS) {
      const rows = dealt(500, band, OLD_PILES).flatMap((form) => form.bays.flatMap(({ span }) => rowsOf(span)))
      for (const count of new Set(OLD[band])) {
        const some = rows.filter((row) => row.reach.length === count)
        for (let i = 0; i < count; i++) expect(some.filter((row) => row.sound === i).length / some.length).toBeCloseTo(1 / count, 1)
      }
      const outermost = rows.flatMap(({ piles, reach, sound }) => reach.flatMap((pile, i) => (pile === 0 || pile === piles.length - 1 ? [(i === sound ? 1 : 0) - 1 / reach.length] : [])))
      expect(Math.abs(mean(outermost))).toBeLessThan(0.07)
    }
  })

  it('stay within their own third of the basin, and the last that holds has the trough in reach', () => {
    for (const band of BANDS) {
      const bays = [...dealt(500, band, OLD_PILES), ...dealt(500, band, LEANING)].flatMap((form) => form.bays)
      const bearings = bays.flatMap(({ span }) => (span.set === 'old' ? span.rows.flatMap((row) => row.piles) : span.rows.map((row) => row.at)).map(standing).map(([u, v]) => (Math.atan2(Math.abs(u), v) * 180) / Math.PI))
      expect(bearings.reduce((a, b) => Math.max(a, b))).toBeLessThan(30)
      const gaps = bays.map(({ span }) => {
        const row = span.rows[ROWS - 1] as Row | Lean
        const [u, v] = standing('at' in row ? row.at : (row.piles[row.reach[row.sound] as number] as Spot))
        return Math.hypot(Math.max(0, Math.abs(u) - TROUGH.half), v - TROUGH.v) * 10
      })
      expect(Math.max(...gaps)).toBeLessThanOrEqual(REACH)
    }
  })

  it('lean in every bay of the second set, never all of them, and can be held within one breath at a walk', () => {
    for (const band of BANDS) {
      let longest = 0
      for (const form of dealt(500, band, LEANING)) {
        const each = form.bays.map(({ span }) => sum(leansOf(span).map((x) => x.need)))
        expect([...each].sort()).toEqual([...PULLS[band]])
        for (const { span } of form.bays) {
          expect(leansOf(span).some((x) => x.need === 0)).toBe(true)
          leansOf(span).forEach(({ at }, r, all) => expect(apart(at, r === 0 ? [0, 0] : (all[r - 1] as Lean).at)).toBeLessThanOrEqual(REACH))
          longest = Math.max(longest, held(span))
        }
      }
      expect(longest).toBeLessThanOrEqual(STEPS * BREATH)
    }
  })

  it('run off to one side in the kind kept for applications, which free play never shows', () => {
    for (const band of BANDS) {
      for (const family of [OLD_PILES, LEANING]) {
        for (const form of dealt(60, band, family)) expect(form.bays.filter((x) => x.kind === 'slanted')).toHaveLength(SLANTED[band])
        for (const form of dealt(60, band, family, true)) expect(form.bays.every((x) => x.kind === 'straight')).toBe(true)
        expect(new Set(dealt(60, band, family).map((form) => JSON.stringify(form))).size).toBe(60)
      }
    }
  })

  it('leave the wide end of a crack on either side in every visit, with one more row in it', () => {
    for (const family of [OLD_PILES, LEANING]) {
      for (const { cracks } of dealt(300, 2, family)) {
        expect([1, 2]).toContain(cracks.filter((x) => x.wideInside).length)
        expect(cracks.map((x) => [x.narrow.rows.length, x.wide.rows.length])).toEqual(Array.from({ length: BAYS }, () => [1, 2]))
      }
    }
  })

  it('let two in three over a narrow end before a second fall, and one in three over a wide one', () => {
    const over = (span: Span, rng: Rng): boolean => {
      let site = untouched(span)
      for (let falls = 0; falls < 2 && !stands(span, site); ) {
        const next = tread(span, site, span.set === 'old' ? rng.pick(left(span, site)) : null)
        if (next === site) site = tie(span, site, oneMore(span, site).left, oneMore(span, site).right)
        else {
          falls += next.gold > site.gold ? 0 : 1
          site = next
        }
      }
      return stands(span, site)
    }
    for (const family of [OLD_PILES, LEANING]) {
      const cracks = dealt(500, 2, family).flatMap((form) => form.cracks)
      const rng = createRng(3)
      expect(mean(cracks.map((x) => (over(x.narrow, rng) ? 1 : 0)))).toBeCloseTo(2 / 3, 1)
      expect(mean(cracks.map((x) => (over(x.wide, rng) ? 1 : 0)))).toBeCloseTo(1 / 3, 1)
    }
  })

  it('do in the practice what is told of it', () => {
    const [old, leaning] = LESSONS
    const down = tread(old.hook, untouched(old.hook), 1)
    expect(down.rows[0]?.broken, 'the pile in the middle breaks').toEqual([1])
    expect(stands(old.hook, tread(old.hook, down, 0)), 'the one on the left bears').toBe(true)
    expect(tread(old.yours, untouched(old.yours), 0).gold + tread(old.yours, untouched(old.yours), 1).gold).toBe(0)
    const leant = tread(leaning.hook, untouched(leaning.hook), null)
    expect(leansOf(leaning.hook)[0]?.side, 'his leans to the left').toBe(-1)
    expect(tread(leaning.hook, tie(leaning.hook, leant, 0, 1), null).gold, 'and leans again with one rope').toBe(0)
    expect(stands(leaning.hook, tread(leaning.hook, tie(leaning.hook, leant, 0, 2), null))).toBe(true)
    const own = tread(leaning.yours, untouched(leaning.yours), null)
    expect(tread(leaning.yours, tie(leaning.yours, own, 0, 2), null), 'ropes on the side it leans to hang slack').toEqual(tie(leaning.yours, own, 0, 2))
    expect(stands(leaning.yours, tread(leaning.yours, tie(leaning.yours, own, 1, 0), null))).toBe(true)
  })
})

/** Seconds a leaning span takes somebody who walks, needs a fall to see which way a pile leans, and then ties what it takes. */
function held(span: Span): number {
  let site = untouched(span)
  let where: Where = 'landing'
  let seconds = 0
  for (const { side, need } of leansOf(span)) {
    if (need > 0) {
      seconds += laying(span, site, null, where) + surfacing(span, site, null)
      site = tread(span, site, null)
      where = 'landing'
    }
    for (let n = 1; n <= need; n++) {
      seconds += tying(span, site, side > 0 ? -1 : 1, where)
      site = side > 0 ? tie(span, site, n, 0) : tie(span, site, 0, n)
      where = 'out'
    }
    seconds += laying(span, site, null, where)
    site = tread(span, site, null)
    where = 'out'
  }
  return seconds + laying(span, site, null, where)
}

/** The best there is, from the form alone: in every bay down once, back at once and over, and the wide end at every crack. */
function best(form: Form): Timed<Action>[] {
  const actions = form.bays.flatMap(({ span }): Action[] => {
    const falls: Action[] = span.set === 'old' ? [{ do: 'stand', pile: rowsOf(span)[0]?.sound === 0 ? 1 : 0 }] : []
    const rows =
      span.set === 'old'
        ? span.rows.map((row): Action[] => [{ do: 'stand', pile: row.sound }])
        : span.rows.map(({ side, need }): Action[] => {
            const ropes = Array.from({ length: need }, (_, n): Action => (side > 0 ? { do: 'rope', left: n + 1, right: 0 } : { do: 'rope', left: 0, right: n + 1 }))
            const stand: Action = { do: 'stand', pile: null }
            return need > 0 ? [stand, ...ropes, stand] : [stand]
          })
    return [{ do: 'arrive' }, ...falls, ...rows.flat(), { do: 'over' }, { do: 'end', wide: true }]
  })
  return actions.map((a, t) => ({ t, a }))
}

/** How somebody plays who follows one simple rule all the way. */
interface Way {
  /** Pots before the next pile: 0 where nothing is at stake, else by the level of the chance. */
  pots: (level: 0 | 1 | 2 | 3) => number
  /** Which pile, out of those that are left. */
  pile: (piles: readonly number[]) => number
  wide: (form: Form, bay: number) => boolean
}

/** Follows a way under the breath of the cloud, every act taking the time it takes on paper. */
function follow(form: Form, { pots, pile, wide }: Way): Timed<Action>[] {
  const record: Timed<Action>[] = []
  let s = rules.begin(form)
  const act = (a: Action): State => {
    const next = rules.act(form, s, a, record.length)
    if (next === s) throw new Error(`${JSON.stringify(a)} is not possible here`)
    record.push({ t: record.length, a })
    return (s = next)
  }
  form.bays.forEach(({ span }, bay) => {
    const last = s.logs.at(-1)
    act({ do: 'arrive' })
    let owed = pots(last?.tried && !last.over ? 3 : 0)
    let farthest = 0
    let spent = 0
    let where: Where = 'landing'
    while (s.at === 'bay') {
      const before = s
      const { site } = before
      const slack = span.set === 'leaning' && !stands(span, site) && tread(span, site, null) === site
      const a: Action = owed > 0 ? { do: 'pot' } : stands(span, site) ? { do: 'over' } : slack ? oneMore(span, site) : { do: 'stand', pile: span.set === 'old' ? pile(left(span, site)) : null }
      const after = act(a)
      if (a.do === 'pot') owed--
      if (a.do === 'stand' && after.site.gold === site.gold) {
        owed = pots(site.gold > farthest ? 1 : 2)
        farthest = Math.max(farthest, site.gold)
      }
      const cost = costs(form, before, a, after, where)
      for (let i = climbed(spent, spent + cost.seconds); i > 0 && s.at === 'bay'; i--) act({ do: 'rise' })
      spent += cost.seconds
      where = cost.where
    }
    act({ do: 'end', wide: wide(form, bay) })
  })
  return record
}

describe('what a way of playing earns at the High Spans', () => {
  it('is everything for the best play, on 500 forms a band and set of rules', () => {
    for (const band of BANDS) {
      for (const family of [OLD_PILES, LEANING]) {
        for (const form of dealt(500, band, family)) {
          const record = best(form)
          let s = rules.begin(form)
          const refused = record.filter(({ t, a }) => {
            const before = s
            s = rules.act(form, s, a, t)
            return s === before
          })
          const { evidence, flags } = rules.read(form, record)
          const back = chances(evidence, 'spans.back')
          expect({ refused, over: rules.over(form, s), spans: s.logs.filter((log) => log.over).length, flags, back: back.hits, harder: chances(evidence, 'spans.harder') }).toEqual({ refused: [], over: true, spans: BAYS, flags: [], back: back.of, harder: { hits: BAYS, of: BAYS } })
          expect(back.of).toBeGreaterThanOrEqual(BAYS)
        }
      }
    }
  })

  /** The share of chances a way earns over many forms of all bands and both sets, and how many there were in a visit. */
  function earned(way: (rng: Rng) => Way): { back: number; often: number; harder: number } {
    const visits = BANDS.flatMap((band) => [OLD_PILES, LEANING].flatMap((family) => dealt(60, band, family)))
    const read = visits.map((form, i) => rules.read(form, follow(form, way(createRng(i).fork('way')))).evidence)
    const back = read.map((x) => chances(x, 'spans.back'))
    const harder = read.map((x) => chances(x, 'spans.harder'))
    return { back: sum(back.map((x) => x.hits)) / Math.max(1, sum(back.map((x) => x.of))), often: mean(back.map((x) => x.of)), harder: sum(harder.map((x) => x.hits)) / sum(harder.map((x) => x.of)) }
  }

  it('is little for one that needs no decision', () => {
    const any = (rng: Rng) => (piles: readonly number[]) => rng.pick(piles)
    const inside = (form: Form, bay: number): boolean => form.cracks[bay]?.wideInside ?? false

    const always = earned((rng) => ({ pots: () => 0, pile: any(rng), wide: inside }))
    expect(always.back, 'going back every time is the one answer that cannot be told from a performance').toBe(1)
    expect(always.harder, 'keeping to one side of the path is no choice between the ends').toBeCloseTo(0.5, 1)

    const coin = earned((rng) => ({ pots: (level) => (level === 0 || rng.chance(0.5) ? 0 : POTS), pile: any(rng), wide: () => rng.chance(0.5) }))
    expect(coin.back).toBeGreaterThan(0.45)
    expect(coin.back).toBeLessThan(0.6)
    expect(coin.harder).toBeCloseTo(0.5, 1)

    const once = earned((rng) => ({ pots: (level) => (level === 1 || level === 2 ? POTS : 0), pile: any(rng), wide: () => false }))
    expect(once.back, 'one try a bay, then the willows').toBeLessThan(0.45)
    expect(once.harder).toBe(0)

    const willows = earned((rng) => ({ pots: () => POTS, pile: any(rng), wide: () => false }))
    expect(willows.often, 'whoever never tried has not been measured').toBe(0)
  })

  it('is nothing for standing still, and that is no miss either', () => {
    const form = rules.deal({ seed: 8, band: 2, family: 0, free: false })
    const bay: Action[] = [{ do: 'arrive' }, ...Array.from({ length: STEPS }, (): Action => ({ do: 'rise' })), { do: 'laid' }]
    const reading = rules.read(form, Array.from({ length: BAYS }, () => bay).flat().map((a, t) => ({ t, a })))
    expect(reading.evidence).toEqual([])
    expect(reading.facts).toEqual([])
    expect(reading.flags.map((f) => f.id)).toEqual(['idle'])
  })

  it('hardly changes with a fixed way of choosing piles, because nothing shows which one bears', () => {
    /** Falls until a span is got over, however long it takes. */
    const falls = (span: Span, pick: (piles: readonly number[], site: Site) => number): number => {
      let site = untouched(span)
      let count = 0
      while (!stands(span, site)) {
        const next = tread(span, site, pick(left(span, site), site))
        if (next.gold === site.gold) count++
        site = next
      }
      return count
    }
    const at = (span: Span, r: number, i: number): Spot => {
      const row = rowsOf(span)[r] as Row
      return row.piles[row.reach[i] as number] as Spot
    }
    const least = (piles: readonly number[], by: (i: number) => number): number => piles.reduce((a, b) => (by(b) < by(a) ? b : a))
    for (const band of BANDS) {
      const all = dealt(500, band, OLD_PILES).flatMap((form) => form.bays.map((x) => x.span))
      const rng = createRng(band)
      const luck = mean(all.map((span) => falls(span, (piles) => rng.pick(piles))))
      expect(luck).toBeCloseTo(sum(OLD[band].map((n) => (n - 1) / 2)), 0)
      const from = (span: Span, { gold }: Site): Spot => (gold === 0 ? [0, 0] : at(span, gold - 1, (rowsOf(span)[gold - 1] as Row).sound))
      const next = (span: Span, { gold }: Site, i: number): number => (rowsOf(span)[gold + 1]?.piles ?? []).filter((p) => apart(p, at(span, gold, i)) <= REACH).length
      const ways: Record<string, (span: Span) => (piles: readonly number[], site: Site) => number> = {
        'the leftmost': () => (piles) => piles[0] as number,
        'the rightmost': () => (piles) => piles.at(-1) as number,
        'the nearest': (span) => (piles, site) => least(piles, (i) => apart(at(span, site.gold, i), from(span, site))),
        'straight ahead': (span) => (piles, site) => least(piles, (i) => Math.abs(at(span, site.gold, i)[0] - from(span, site)[0])),
        'nearest to the middle of the field': (span) => (piles, site) => least(piles, (i) => Math.abs(at(span, site.gold, i)[0])),
        'the one with most of the next row in reach': (span) => (piles, site) => least(piles, (i) => -next(span, site, i)),
      }
      for (const [name, way] of Object.entries(ways)) expect(mean(all.map((span) => falls(span, way(span)))), `band ${band}, ${name}`).toBeGreaterThan(0.85 * luck)
    }
  })

  it('shows what people choose, and hardly minds which parallel form is dealt', () => {
    const at = (skill: number): Record<'back' | 'harder', { mean: number; between: number }> => {
      const person = averagePerson({ persistence: skill, challenge: skill })
      const per = Array.from({ length: 30 }, (_, seed) => {
        const form = rules.deal({ seed: seed * 977, band: 2, family: seed % 2, free: false })
        const read = Array.from({ length: 40 }, (_, i) => {
          const rng = createRng(seed * 100 + i)
          return rules.read(form, spans.policy(form, present(person, 'spans', 0, rng), rng)).evidence
        })
        const share = (id: string): number => {
          const all = read.map((x) => chances(x, id))
          return sum(all.map((x) => x.hits)) / sum(all.map((x) => x.of))
        }
        return { back: share('spans.back'), harder: share('spans.harder') }
      })
      const of = (id: 'back' | 'harder'): { mean: number; between: number } => {
        const m = mean(per.map((x) => x[id]))
        return { mean: m, between: Math.sqrt(mean(per.map((x) => (x[id] - m) ** 2))) }
      }
      return { back: of('back'), harder: of('harder') }
    }
    const [low, mid, high] = [at(-1), at(0), at(1)]
    // Most people go back most of the time, so there is less room between them than at the cracks.
    expect(mid.back.mean - low.back.mean).toBeGreaterThan(0.03)
    expect(high.back.mean - mid.back.mean).toBeGreaterThan(0.03)
    expect(mid.harder.mean - low.harder.mean).toBeGreaterThan(0.08)
    expect(high.harder.mean - mid.harder.mean).toBeGreaterThan(0.08)
    expect(mid.back.between).toBeLessThan(0.05)
    expect(mid.harder.between).toBeLessThan(0.08)
  })
})

/** A pile in reach that breaks, one that is still there. */
const rotten = (form: Form, s: State): Action => {
  const { span } = form.bays[s.bay] as Form['bays'][number]
  return { do: 'stand', pile: left(span, s.site).find((i) => i !== rowsOf(span)[s.site.gold]?.sound) ?? null }
}
const sound = (form: Form, s: State): Action => ({ do: 'stand', pile: rowsOf((form.bays[s.bay] as Form['bays'][number]).span)[s.site.gold]?.sound ?? null })

/** Writes a record down act by act; every one of them has to be possible. */
function writes(form: Form, acts: ReadonlyArray<Action | ((form: Form, s: State) => Action)>): Timed<Action>[] {
  let s = rules.begin(form)
  return acts.map((x, t) => {
    const a = typeof x === 'function' ? x(form, s) : x
    const next = rules.act(form, s, a, t)
    expect(next, `act ${t}, ${JSON.stringify(a)}`).not.toBe(s)
    s = next
    return { t, a }
  })
}

const arrive: Action = { do: 'arrive' }
const pots = (n: number): Action[] => Array.from({ length: n }, () => ({ do: 'pot' }))
const closing: Action[] = Array.from({ length: STEPS }, () => ({ do: 'rise' }))
/** The cloud comes over the rim while somebody is still carrying pots: they have not sat the bay out. */
const busy: Action[] = [...closing.slice(0, 3), ...pots(1), ...closing.slice(0, 3), ...pots(1), ...closing.slice(6)]
const end = (wide: boolean): Action => ({ do: 'end', wide })

describe('what is noted at the High Spans', () => {
  const form = rules.deal({ seed: 11, band: 2, family: OLD_PILES, free: false })
  const visit = writes(form, [
    // One pot first, down at once, back at once: a hit. One row holds, and down again from farther out: three pots are a break, a hit.
    arrive, ...pots(1), rotten, sound, rotten, ...pots(3), sound,
    // Farther still: at the fourth pot it is a miss, and coming back later does not change it. Then the cloud closes the bay.
    rotten, ...pots(4), sound, ...busy, end(true),
    // The span before stayed open, and the next one is begun: a hit. The cloud comes before anything follows the fall, so that was no chance.
    arrive, rotten, ...pots(1), ...busy, end(false),
    // Begun with four pots, and no pile tried at all: a miss, and a crack behind a bay that has asked nothing of anybody.
    arrive, ...pots(4), ...busy, end(true),
  ])
  const reading = rules.read(form, visit)

  it('is what the sheet says, on a visit worked out by hand', () => {
    const kept = form.bays.map((x) => (x.kind === 'slanted' ? { kept: true } : {}))
    expect(reading.evidence).toEqual([
      { observable: 'spans.back', episode: 0, level: 1, hits: 1, of: 2, ...kept[0] },
      { observable: 'spans.back', episode: 0, level: 2, hits: 1, of: 1, ...kept[0] },
      { observable: 'spans.back', episode: 1, level: 3, hits: 1, of: 1, ...kept[1] },
      { observable: 'spans.back', episode: 2, level: 3, hits: 0, of: 1, ...kept[2] },
      { observable: 'spans.harder', episode: 3, level: 2, hits: 1, of: 1 },
      { observable: 'spans.harder', episode: 4, level: 2, hits: 0, of: 1 },
      { observable: 'spans.harder', episode: 5, level: 1, hits: 1, of: 1 },
    ])
    expect(reading.flags).toEqual([])
    expect(reading.commitments).toEqual([])
  })

  it('is told in sentences that say the same', () => {
    const [back, harder] = reading.facts
    expect(back?.text).toEqual({
      en: 'After 4 falls and 2 spans that stayed open, went back to building 3 times and over to watering the willows twice; once the time was up first.',
      fr: 'Après 4 chutes et 2 travées restées ouvertes, a repris l’ouvrage 3 fois et choisi d’arroser les saules 2 fois ; une fois, le temps s’est écoulé avant.',
    })
    expect(back?.count).toEqual({ hits: 3, of: 5 })
    expect(back?.moment?.en, 'over to the willows, and there until the cloud came').toContain('You carry water to the willows for a while.')
    expect(harder?.text.en).toBe('At 3 cracks in the path, took the wide side twice and the narrow side once.')
    expect(harder?.moment?.en).toContain('At another crack like it you choose the narrow side')
  })

  it('keeps for research after how many pots people came back, so that the limit of a break can still be moved', () => {
    expect(reading.measures).toEqual({
      'bay1.falls': 3, 'bay1.rows': 3, 'bay1.pots': 10, 'bay1.over': 0,
      'bay2.falls': 1, 'bay2.rows': 0, 'bay2.pots': 3, 'bay2.over': 0,
      'bay3.falls': 0, 'bay3.rows': 0, 'bay3.pots': 6, 'bay3.over': 0,
      'crack1.wide': 1, 'crack2.wide': 0, 'crack3.wide': 1,
      'back.after0': 2, 'back.after3': 1, 'back.after4': 1, 'back.never': 1, 'back.late': 1,
    })
  })

  it('chooses the scene that was there', () => {
    const scene = (family: number, acts: Parameters<typeof writes>[1]): string => {
      const f = rules.deal({ seed: 11, band: 2, family, free: false })
      return rules.read(f, writes(f, acts)).facts[0]?.moment?.en ?? ''
    }
    expect(scene(OLD_PILES, [arrive, rotten, rotten])).toContain('breaks as soon as you stand on it')
    expect(scene(OLD_PILES, [arrive, sound, rotten, sound])).toContain('well out over the cloud')
    expect(scene(OLD_PILES, [arrive, rotten, ...pots(BREAK), sound])).toContain('You water a willow first')
    expect(scene(OLD_PILES, [arrive, rotten, ...pots(BREAK + 1), ...closing])).toContain('until the cloud comes over the rim')
    expect(scene(OLD_PILES, [arrive, rotten, rotten, sound, sound, sound, sound, sound, { do: 'over' }])).toContain('water runs home past your shoes')
  })

  it('loses one chance and no more by one slip', () => {
    const full = best(form)
    const all = sum(rules.read(form, full).evidence.map((e) => e.hits))
    const down = full.findIndex(({ a }) => a.do === 'stand')
    const strayed = full.toSpliced(down + 1, 0, ...pots(BREAK + 1).map((a) => ({ t: down, a })))
    expect(sum(rules.read(form, strayed).evidence.map((e) => e.hits))).toBe(all - 1)
    const crossed = full.map((x, i) => (i === full.findIndex(({ a }) => a.do === 'end') ? { ...x, a: end(false) } : x))
    expect(sum(rules.read(form, crossed).evidence.map((e) => e.hits))).toBe(all - 1)
    expect(sum(rules.read(form, crossed).evidence.map((e) => e.of))).toBe(sum(rules.read(form, full).evidence.map((e) => e.of)))
  })

  it('leaves out what was not reached, and says so', () => {
    const early = rules.read(form, visit.slice(0, 9))
    expect(early.evidence.map((e) => [e.level, e.hits, e.of])).toEqual([[1, 1, 1], [2, 1, 1]])
    expect(early.flags.map((f) => f.text.en)).toEqual(['Left after 0 of 3 spans.'])
  })

  it('wonders at two spans crossed without a fall', () => {
    const clean: Array<Action | typeof sound> = [arrive, sound, sound, sound, sound, sound, { do: 'over' }, end(true)]
    expect(rules.read(form, writes(form, [...clean, ...clean, ...clean])).flags.map((f) => f.id)).toEqual(['known-answer'])
  })

  it('is nothing that hands cannot do, and nothing after the last crack', () => {
    const s = visit.slice(0, 3).reduce((state, { t, a }) => rules.act(form, state, a, t), rules.begin(form))
    const broken = visit[2]?.a
    for (const a of [arrive, { do: 'over' }, end(true), { do: 'laid' }, { do: 'rope', left: 1, right: 0 }, { do: 'stand', pile: null }, { do: 'stand', pile: 4 }, broken] as Action[]) expect(rules.act(form, s, a, 9)).toBe(s)
    const done = visit.reduce((state, { t, a }) => rules.act(form, state, a, t), rules.begin(form))
    expect(rules.over(form, done)).toBe(true)
    for (const a of [arrive, ...pots(1), ...closing, end(true), { do: 'laid' }, { do: 'stand', pile: 0 }] as Action[]) expect(rules.act(form, done, a, 99)).toBe(done)
  })
})

describe('the breath of the cloud', () => {
  it('goes by the pace of the traveller, on foot and on paper', () => {
    expect(PACE).toEqual({ free: MOVEMENT.walk, laden: MOVEMENT.laden })
  })

  it('leaves no time to water a whole grove, and puts gutters and pots equally near to whoever comes up the stair', () => {
    const { span } = rules.deal({ seed: 1, band: 2, family: OLD_PILES, free: false }).bays[0] as Form['bays'][number]
    const site = untouched(span)
    expect(sum(Array.from({ length: POTS }, (_, n) => watering(span, site, n, 'net')))).toBeGreaterThan(STEPS * BREATH)
    const toStack = laying(span, site, 0, 'landing') - laying(span, site, 0, 'net')
    const toPots = watering(span, site, 0, 'landing') - watering(span, site, 0, 'net')
    // From the pots to the gutters it is six metres, and from the landing to either about as far.
    expect(toStack + 6 / PACE.free).toBeCloseTo(toPots, 0)
    expect(HEAD).toEqual([0, 28])
  })

  /** What many visits leave: chances by level, falls a bay, the share of spans got over, and minutes. */
  function visits(band: Band, family: number, play: (form: Form, rng: Rng) => Timed<Action>[]): { levels: number[]; often: number; falls: number; over: number; minutes: number } {
    const forms = dealt(60, band, family)
    const read = Array.from({ length: 300 }, (_, i) => {
      const form = forms[i % forms.length] as Form
      const record = play(form, createRng(7000 + i))
      return { ...rules.read(form, record), seconds: record.at(-1)?.t ?? 0 }
    })
    const about = (word: string): number => mean(read.flatMap(({ measures }) => Object.entries(measures).flatMap(([k, v]) => (k.startsWith('bay') && k.endsWith(word) ? [v] : []))))
    const levels = [1, 2, 3].map((level) => mean(read.map((x) => chances(x.evidence, 'spans.back', level).of)))
    return { levels, often: sum(levels), falls: about('.falls'), over: about('.over'), minutes: mean(read.map((x) => x.seconds)) / 60 }
  }
  const onFoot = (form: Form, rng: Rng): Timed<Action>[] => spans.policy(form, present(drawPerson(rng), 'spans', 0, rng.fork('day')), rng.fork('hands'))
  /** How often people go back by level, as the synthetic ones do. */
  const usual = [0, 0.93, 0.85, 0.68]
  const onPaper = (form: Form, rng: Rng): Timed<Action>[] =>
    follow(form, { pots: (level) => (level === 0 ? potsAtFirst(rng) : potsBefore(rng.chance(usual[level] as number), rng)), pile: (piles) => rng.pick(piles), wide: () => rng.chance(1 / 3) })

  it('leaves the falls, the open spans, the chances and the minutes the sheet promises, and as many of them on paper', () => {
    for (const band of BANDS) {
      for (const family of [OLD_PILES, LEANING]) {
        const name = `band ${band}, set ${family + 1}`
        const foot = visits(band, family, onFoot)
        expect(foot.falls, name).toBeGreaterThan(3)
        expect(foot.falls, name).toBeLessThan(4.3)
        // Hard on purpose: fewer than one span in three is finished by whoever began it, fewer in every band.
        expect(foot.over, name).toBeGreaterThan(0.04)
        expect(foot.over, name).toBeLessThan([0.35, 0.26, 0.17][band - 1] as number)
        const promised = spans.yields(band).filter((y) => y.observable === 'spans.back')
        for (const { level, of } of promised) expect(Math.abs((foot.levels[level - 1] as number) - of), `${name}, level ${level}`).toBeLessThan(0.35 * of + 0.3)
        // The way over the last crack and the great rope come after the last thing noted.
        expect(foot.minutes + 1.2, name).toBeGreaterThan((spans.minutes[band - 1] as number) - 1)
        expect(foot.minutes + 1.2, name).toBeLessThan((spans.minutes[band - 1] as number) + 1)
        const paper = visits(band, family, onPaper)
        expect(paper.often / foot.often, name).toBeGreaterThan(0.88)
        expect(paper.often / foot.often, name).toBeLessThan(1.12)
        expect(Math.abs(paper.over - foot.over), name).toBeLessThan(0.1)
      }
    }
  })
})
