import { describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import type { Text } from '@/i18n/text'
import { committed, type Evidence } from '@/science/evidence'
import { averagePerson, present } from '@/science/people'
import type { Band, Timed } from '@/stations/contract'
import { heliograph } from '@/stations/heliograph'
import { programme, SCENES } from '@/stations/heliograph/dealing'
import {
  actOn, arrive, BEDS, bestSpread, canAnswer, chances, dropped, fit, freshNight, answer, hanging, isKnown, LOOKOUTS, perBed, pointsAt, provenBy, rules, SPREADS, standing,
  type Action, type Bed, type Errand, type Evening, type Form, type Lookout, type Night, type PerBed,
} from '@/stations/heliograph/rules'
import { answered, demonstration, namesOf, spoiler } from '@/stations/heliograph/scene'
import { DROPPINGS, LOOKOUT_NAMES, THINGS } from '@/stations/heliograph/story'
import { bedByBed, best, careful, looksRight, neverShows, tugsWhatMoves, type Hands } from '@/stations/heliograph/ways'

const BANDS: readonly Band[] = [1, 2, 3]

/** Five hundred visits of every band and set of rules, dealt once for all tests. */
const DEALT = BANDS.flatMap((band) => ([0, 1] as const).map((family) => ({
  band,
  family,
  where: `band ${band}, set ${family + 1}`,
  forms: Array.from({ length: 500 }, (_, i) => rules.deal({ seed: 1000 + i, band, family, free: false })),
})))
const EVENINGS = DEALT.flatMap(({ forms }) => forms.flatMap((form) => form.evenings))

const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length
const share = <T>(list: readonly T[], is: (x: T) => boolean): number => list.filter(is).length / list.length
const within = (value: number, [least, most]: readonly [number, number], what: string): void => {
  expect(value, what).toBeGreaterThanOrEqual(least)
  expect(value, what).toBeLessThanOrEqual(most)
}

// Playing -----------------------------------------------------------------------------------------------------------

type Ropes = (hands: Hands, rng: Rng) => void
type Herd = (e: Evening, n: Night, rng: Rng) => PerBed<number>
type Way = [ropes: Ropes, herd: Herd, brings: (thing: Errand, rng: Rng) => boolean]

const allBy = (bed: number): PerBed<number> => perBed((b) => (b === bed ? 6 : 0))
/** Every rope somebody can be handed now, that of the camp included. */
const calls = (e: Evening, n: Night): { who: Lookout; bed: Bed | null }[] => LOOKOUTS.flatMap((who) => [null, ...BEDS].filter((bed) => canAnswer(e, n, who, bed)).map((bed) => ({ who, bed })))

/** Plays three evenings: ropes as one way of asking has it, then whatever has dropped, then the herd. */
function visit(form: Form, [ropes, herd, brings]: Way, rng: Rng): Timed<Action>[] {
  const record: Timed<Action>[] = []
  let s = rules.begin(form)
  let t = 0
  const act = (a: Action): void => {
    record.push({ t: (t += 9), a })
    s = rules.act(form, s, a, t)
  }
  form.evenings.forEach((e, i) => {
    const night = (): Night => s.nights[i] as Night
    let decided = -1
    const up = (who: Lookout, bed: Bed | null): void => {
      act(bed === null ? { do: 'show', who } : { do: 'ask', who, bed })
      const errand = dropped(e, night())
      if (errand === null || errand <= decided) return
      decided = errand
      if (brings(e.errands[errand] as Errand, rng)) act({ do: 'bring', errand })
    }
    ropes({ e, night, up }, rng)
    act({ do: 'go', flock: herd(e, night(), rng) })
  })
  return record
}

/** An evening asked in one way, without herd and errands. */
function asked(e: Evening, ropes: (hands: Hands) => void): Night {
  const night = freshNight(e, 0)
  ropes({ e, night: () => night, up: (who, bed) => canAnswer(e, night, who, bed) && answer(e, night, who, bed) })
  return night
}

const showAll: Ropes = ({ up }) => LOOKOUTS.forEach((who) => up(who, null))
/** Asks about bed after bed, everybody `times` over, up to the end or to the first bed that looks right. */
const bedAfterBed = (times: number, stops: boolean): Ropes => ({ e, night, up }, rng) => {
  for (const bed of rng.shuffle(BEDS)) {
    for (const who of e.slept[bed]) for (let k = 0; k < times; k++) if (canAnswer(e, night(), who, bed)) up(who, bed)
    if (stops && looksRight(e, night(), bed)) return
  }
}
const inTurn = (...parts: Ropes[]): Ropes => (hands, rng) => parts.forEach((part) => part(hands, rng))
const byLot: Ropes = ({ e, night, up }, rng) => {
  for (let open = calls(e, night()); open.length > 0 && !rng.chance(0.05); open = calls(e, night())) {
    const { who, bed } = rng.pick(open)
    up(who, bed)
  }
}

const fits: Herd = (e, n) => bestSpread(chances(e, n))
/** All six by a bed that looks right to somebody who believes everything. */
const trusting: Herd = (e, n, rng) => {
  const right = BEDS.filter((bed) => looksRight(e, n, bed))
  return allBy(rng.pick(right.length > 0 ? right : BEDS))
}
const scattered: Herd = (_e, _n, rng) => {
  const at = Array.from({ length: 6 }, () => rng.pick(BEDS))
  return perBed((bed) => at.filter((x) => x === bed).length)
}

const CAREFUL: Way = [(hands, rng) => careful(hands, rng, () => true), fits, ({ lacks }) => lacks]
const BEST: Way = [best, fits, ({ lacks }) => lacks]

/** Hits and chances of each count over many records. */
function counted(list: readonly (readonly Evidence[])[]): (...ids: string[]) => { share: number; of: number } {
  const all = list.flat()
  return (...ids) => {
    const own = all.filter(({ observable }) => ids.includes(observable.slice('heliograph.'.length)))
    const of = own.reduce((sum, x) => sum + x.of, 0)
    return { share: own.reduce((sum, x) => sum + x.hits, 0) / of, of: of / list.length }
  }
}
const SHARING = ['draw', 'mend', 'tell'] as const
const played = (forms: readonly Form[], way: Way): ReturnType<typeof counted> => counted(forms.map((form, i) => rules.read(form, visit(form, way, createRng(i))).evidence))

// Dealing -----------------------------------------------------------------------------------------------------------

describe('evenings at the bottom of the sea', () => {
  it('hold the misunderstandings of their band: somebody mishears on the first and the last, and free play never shows two kinds', () => {
    expect(BANDS.map((band) => programme({ band, free: false }).map((x) => x.length))).toEqual([[1, 1, 2], [2, 2, 2], [3, 2, 3]])
    for (const { band, forms, where } of DEALT) {
      const plan = programme({ band, free: false })
      expect(plan.map((x) => x.includes('misheard')), where).toEqual([true, false, true])
      for (const { evenings } of forms) {
        expect(evenings.map((e) => [...e.finds.flatMap((f) => f.lapse ?? []), ...(e.wrong ? ['misheard'] : [])].sort()), where).toEqual(plan.map((x) => x.toSorted()))
        expect(evenings.map((e) => e.kept), where).toEqual([true, false, true])
      }
      const free = programme({ band, free: true })
      expect(free.flat().filter((x) => x === 'misheard' || x === 'hearsay')).toEqual([])
      for (const evening of free) expect(new Set(evening).size, 'a kind comes once an evening, or it could not be told which was cleared up').toBe(evening.length)
    }
    expect(rules.deal({ seed: 3, band: 3, family: 0, free: true }).evenings.some((e) => e.kept)).toBe(false)
  })

  it('give every lookout a lamp for each bed they know and one for the camp, and one fewer when the camp comes late', () => {
    for (const { forms, where } of DEALT) {
      for (const { evenings } of forms) {
        for (const e of evenings) {
          const knows = LOOKOUTS.map((who) => BEDS.filter((bed) => e.slept[bed].includes(who)).length)
          expect(knows.toSorted(), where).toEqual([3, 3, 4])
          expect(e.lamps).toEqual(knows.map((n) => n + (e.late ? 0 : 1)))
          expect(new Set(e.slept.map((pair) => pair.join('')))).toEqual(new Set(['01', '02', '12']))
          expect([e.slept[0], e.slept[4]], 'no rope runs past a strange nest').toEqual([[0, 1], [1, 2]])
        }
        expect(evenings.map((e) => [e.late, e.lamps.reduce((a, b) => a + b, 0)])).toEqual([[false, 13], [true, 10], [false, 13]])
      }
    }
  })

  it('have one bed that is right for all guests; each of the others fails one, and every guest is failed somewhere', () => {
    for (const e of EVENINGS) {
      const there = (bed: Bed): number[] => e.needs.filter((m) => e.finds.some((f) => f.bed === bed && f.matter === m && f.so))
      const fails = BEDS.map((bed) => (e.family === 0 ? there(bed) : e.needs.filter((m) => !there(bed).includes(m))))
      expect(fails.map((x) => x.length)).toEqual(BEDS.map((bed) => (bed === e.right ? 0 : 1)))
      expect(new Set(fails.flat())).toEqual(new Set(e.needs))
      expect(BEDS.map((bed) => spoiler(e, bed))).toEqual(fails.map((x) => x[0] ?? null))
      for (const who of LOOKOUTS) expect(e.finds.some((f) => f.by === who && e.needs.includes(f.matter)), 'nobody can be left out').toBe(true)
    }
  })

  it('give nothing away: neither the place of a bed, nor a sagging rope, a doubt, a full sack or somebody who mishears', () => {
    for (const bed of BEDS) within(share(EVENINGS, (e) => e.right === bed), [0.17, 0.23], `bed ${bed} is right`)
    for (const { forms, where } of DEALT) {
      const evenings = forms.flatMap((form) => form.evenings)
      for (const lapse of ['quiet', 'unsure', 'conflict', 'hearsay'] as const) {
        const hung = evenings.flatMap((e) => e.finds.filter((f) => f.lapse === lapse).map((f) => f.bed === e.right))
        if (hung.length > 0) within(share(hung, Boolean), [0.14, 0.26], `${where}: ${lapse} hangs on the right bed`)
      }
      within(share(evenings.flatMap((e) => (e.wrong ? [e.slept[e.right].includes(e.wrong.by)] : [])), Boolean), [0.6, 0.73], `${where}: whoever mishears knows the right bed`)
      const things = (e: Evening, bed: Bed): number => e.finds.filter((f) => f.bed === bed).length
      const [here, elsewhere] = [mean(evenings.map((e) => things(e, e.right))), mean(evenings.map((e) => mean(BEDS.filter((bed) => bed !== e.right).map((bed) => things(e, bed)))))]
      expect(Math.abs(here - elsewhere), `${where}: things in the sacks`).toBeLessThan(0.25)
      for (const e of evenings) for (const bed of BEDS) for (const who of e.slept[bed]) expect(e.finds.filter((f) => f.by === who && f.bed === bed).length).toBeGreaterThanOrEqual(2)
    }
  })

  it('never come twice, and nobody hangs out a second thing by mistake', () => {
    for (const { forms, where } of DEALT) expect(new Set(forms.map(({ evenings }) => JSON.stringify(evenings))).size, where).toBe(forms.length)
    for (const { wrong, needs, finds } of EVENINGS) {
      if (!wrong) continue
      expect(needs).toContain(wrong.misses)
      expect(needs).not.toContain(wrong.hangs)
      expect(finds.some((f) => f.by === wrong.by && f.matter === wrong.hangs), 'what they hang out by mistake is in no sack of theirs, or it would come out for nobody').toBe(false)
    }
  })

  it('drop eight different things, half of them lacking and half of them waved after, crosswise', () => {
    for (const { forms } of DEALT) {
      for (const { evenings } of forms) {
        const things = evenings.flatMap((e) => e.errands)
        expect(evenings.map((e) => e.errands.map((x) => x.after))).toEqual([[1, 4, 7], [1, 4], [1, 4, 7]])
        expect(new Set(things.map((x) => x.scene))).toEqual(new Set(Array.from({ length: SCENES }, (_, i) => i)))
        expect(things.map((x) => `${x.lacks} ${x.calls}`).sort()).toEqual(['false false', 'false false', 'false true', 'false true', 'true false', 'true false', 'true true', 'true true'])
      }
    }
    const inBeds = THINGS.flat().map(({ name }) => name.en)
    for (const { thing } of DROPPINGS) expect(inBeds, 'nobody takes it for an answer').not.toContain(thing.en)
  })
})

// Answers -----------------------------------------------------------------------------------------------------------

/**
 * Written by hand, with one misunderstanding of every kind. The guests hold a thorn branch (0), a crab (1) and
 * a fish (2), and the shell is right. The lady holds a thorn branch, says the pelican; the boat a crab, which
 * the other lookout denies; the anchor a fish that is kept back; the window a thorn branch, about which nobody
 * will hear anything as long as the third lookout has hung out a cockerel (5) instead.
 */
const NIGHTFALL: Evening = {
  family: 0,
  needs: [0, 1, 2],
  right: 2,
  slept: [[0, 1], [0, 2], [1, 2], [0, 1], [1, 2]],
  finds: [
    { by: 0, bed: 0, matter: 0, lapse: 'hearsay', so: true },
    { by: 0, bed: 0, matter: 6, lapse: null, so: true },
    { by: 2, bed: 1, matter: 1, lapse: 'conflict', so: true },
    { by: 1, bed: 2, matter: 7, lapse: null, so: true },
    { by: 1, bed: 2, matter: 1, lapse: 'unsure', so: false },
    { by: 2, bed: 2, matter: 3, lapse: null, so: true },
    { by: 2, bed: 4, matter: 0, lapse: null, so: true },
    { by: 1, bed: 3, matter: 2, lapse: 'quiet', so: true },
  ],
  wrong: { by: 2, misses: 0, hangs: 5 },
  errands: [
    { after: 1, scene: 0, lacks: true, calls: false },
    { after: 4, scene: 1, lacks: false, calls: true },
    { after: 7, scene: 2, lacks: true, calls: true },
  ],
  lamps: [4, 5, 4],
  late: false,
  kept: true,
  practice: false,
}

const show = (who: Lookout): Action => ({ do: 'show', who })
const ask = (who: Lookout, bed: Bed): Action => ({ do: 'ask', who, bed })
/** The evening after some answers, as the rules leave it. */
const after = (...actions: Action[]): Night => actions.reduce((s, a) => actOn([NIGHTFALL], s, a, 1), arrive([NIGHTFALL])).nights[0] as Night
const matters = (n: Night): (number | undefined)[] => n.out.map((i) => NIGHTFALL.finds[i]?.matter)

describe('an answer at a crow’s nest', () => {
  it('brings whatever lies on top to somebody who has not said who wants to sleep, one thing at a time', () => {
    const once = after(ask(1, 2))
    expect(matters(once), 'a smoking pot, which concerns nobody').toEqual([7])
    expect([once.ropes[1][2], once.lamps[1], once.answers]).toEqual(['sagging', 4, [{ by: 1, bed: 2, told: false }]])
    expect(matters(after(ask(1, 2), ask(1, 2)))).toEqual([7, 1])
  })

  it('brings all that matters at once to somebody who has, and leaves the rest in the sack', () => {
    const n = after(show(1), ask(1, 2))
    expect(hanging(NIGHTFALL, n, 1)).toEqual([0, 1, 2])
    expect(matters(n)).toEqual([1])
    expect(n.ropes[1][2], 'the pot is still in there, but it concerns nobody').toBe('straight')
    expect(n.answers.map((a) => a.told)).toEqual([false, true])
  })

  it('makes ropes sag again when somebody learns who wants to sleep only afterwards', () => {
    const before = after(ask(2, 4), ask(2, 1), ask(2, 1))
    expect([before.ropes[2][4], before.ropes[2][1]]).toEqual(['straight', 'straight'])
    const early = after(ask(0, 0), show(0))
    expect([early.ropes[0][0], early.searched[0][0]], 'a seal is left, and they have not looked for these guests yet').toEqual(['sagging', false])
  })

  it('shows a wrong thing on the rail, asks the sack for it, and mends that with a second look', () => {
    const misheard = after(show(2), ask(2, 4))
    expect(hanging(NIGHTFALL, misheard, 2)).toEqual([5, 1, 2])
    expect([misheard.out, misheard.ropes[2][4], misheard.met]).toEqual([[], 'straight', { misheard: 3 }])
    expect(standing(NIGHTFALL, misheard, 4), 'silence from somebody who has misheard says nothing').toBe('open')
    const heard = after(show(2), ask(2, 4), show(2))
    expect([hanging(NIGHTFALL, heard, 2), heard.ropes[2][4], heard.mended]).toEqual([[0, 1, 2], 'sagging', ['misheard']])
    expect(standing(NIGHTFALL, after(show(2), ask(2, 4), show(2), ask(2, 4)), 4)).toBe('out')
  })

  it('keeps something back without hiding that it does, and brings it at a tug', () => {
    const kept = after(show(1), ask(1, 3))
    expect([kept.out, kept.ropes[1][3], kept.met]).toEqual([[], 'sagging', { quiet: 3 }])
    const told = after(show(1), ask(1, 3), ask(1, 3))
    expect([matters(told), told.ropes[1][3], told.mended]).toEqual([[2], 'straight', ['quiet']])
  })

  it('settles a doubt at a tug: what is so comes to stay, what is not goes back for good', () => {
    const doubt = after(show(0), ask(0, 0))
    expect(standing(NIGHTFALL, doubt, 0)).toBe('open')
    expect(standing(NIGHTFALL, after(show(0), ask(0, 0), ask(0, 0)), 0)).toBe('out')
    const cleared = after(show(1), ask(1, 2), ask(1, 2))
    expect([cleared.clear, cleared.mended, standing(NIGHTFALL, cleared, 2)]).toEqual([[4], ['unsure'], 'half'])
    const all = after(show(1), ask(1, 2), ask(1, 2), show(2), show(2), ask(2, 2))
    expect([standing(NIGHTFALL, all, 2), chances(NIGHTFALL, all)]).toEqual(['settled', [0, 0, 1, 0, 0]])
  })

  it('costs a lamp even when it is for nothing, and none when it cannot be given', () => {
    const twice = after(show(0), ask(0, 1), ask(0, 1), show(0))
    expect([twice.lamps[0], twice.out]).toEqual([0, []])
    const s = [show(0), ask(0, 1), ask(0, 1), show(0)].reduce((x, a) => actOn([NIGHTFALL], x, a, 1), arrive([NIGHTFALL]))
    expect(actOn([NIGHTFALL], s, ask(0, 0), 2), 'a dark yard').toBe(s)
    expect(actOn([NIGHTFALL], s, ask(2, 0), 2), 'somebody who has not slept there').toBe(s)
  })

  it('leaves what has dropped lying for three answers, or until bedtime', () => {
    const bring = (errand: number): Action => ({ do: 'bring', errand })
    expect(after(bring(0)).brought).toEqual([])
    expect(after(show(0), bring(0)).brought).toEqual([0])
    expect(after(show(0), bring(0), bring(0)).brought).toEqual([0])
    expect(after(show(0), show(0), show(0), bring(0)).brought).toEqual([0])
    expect(after(show(0), show(0), show(0), show(0), bring(0)).brought, 'by now something else lies there').toEqual([])
    expect(dropped(NIGHTFALL, after(show(0), show(0), show(0), show(0)))).toBe(1)
    expect(dropped(NIGHTFALL, after(show(0), { do: 'go', flock: allBy(2) }))).toBeNull()
  })

  it('is over when the guests are beckoned, which takes one to six animals', () => {
    const go = (...flock: number[]): Night => after({ do: 'go', flock: flock as PerBed<number> })
    for (const none of [go(0, 0, 0, 0, 0), go(3, 3, 1, 0, 0), go(-1, 2, 0, 0, 0), go(0.5, 0.5, 0, 0, 0)]) expect(none.ended).toBeNull()
    expect(go(0, 1, 0, 0, 0).ended).toBe(1)
    expect(after({ do: 'go', flock: allBy(0) }, show(0)).answers).toEqual([])
  })
})

// What pays ---------------------------------------------------------------------------------------------------------

describe('what is known about the beds', () => {
  it('is honest: of the beds that stand at a third, a third are right, and what is beyond doubt is so', () => {
    const seen = new Map<string, boolean[]>()
    for (const { forms } of DEALT) {
      forms.slice(0, 150).forEach(({ evenings }, i) => {
        for (const e of evenings) {
          const rng = createRng(i)
          asked(e, ({ night, up }) => careful({
            e,
            night,
            up: (who, bed) => {
              up(who, bed)
              const shares = chances(e, night())
              for (const b of BEDS) seen.set(shares[b].toFixed(2), [...(seen.get(shares[b].toFixed(2)) ?? []), b === e.right])
            },
          }, rng, () => rng.chance(0.8)))
        }
      })
    }
    for (const [told, right] of seen) {
      if (told === '0.00' || told === '1.00') expect(share(right, Boolean)).toBe(Number(told))
      else if (right.length > 500) expect(Math.abs(share(right, Boolean) - Number(told)), `told ${told}, ${right.length} beds`).toBeLessThan(0.05)
    }
    expect([...seen].filter(([, right]) => right.length > 500).length).toBeGreaterThan(6)
  })

  it('has one best way to spread six animals, and an even one that says nothing', () => {
    expect(SPREADS.length).toBe(210)
    const shares = [1 / 3, 0, 1 / 3, 1 / 3, 0]
    expect(bestSpread(shares)).toEqual([2, 0, 2, 2, 0])
    expect(fit([2, 0, 2, 2, 0], shares)).toBeCloseTo(1, 9)
    expect(fit(allBy(0), shares)).toBeCloseTo(1 / 3, 9)
    expect(fit([1, 1, 1, 1, 1], shares), 'the sixth animal lies nowhere and counts for all').toBeCloseTo(0.6, 9)
    expect(bestSpread([0, 1, 0, 0, 0])).toEqual(allBy(1))
  })
})

describe('what pays at the last light', () => {
  it('is best play: every chance on five hundred visits of every band and set, for four to six lamps an evening', () => {
    for (const { forms, where } of DEALT) {
      const got = played(forms, BEST)
      for (const id of [...SHARING, 'hand']) expect(got(id).share, `${where}: ${id}`).toBeCloseTo(1, 9)
      expect(got('weigh').of, 'nothing stays open').toBe(0)
      for (const e of forms.flatMap((form) => form.evenings)) within(asked(e, best).answers.length, [4, 6], where)
    }
  })

  it('is not a routine: showing nobody, believing everything, tugging at whatever moves, everything twice', () => {
    const some = DEALT.map((x) => ({ ...x, forms: x.forms.slice(0, 150) }))
    const routines: Record<string, { way: Way; most: number; draw: number }> = {
      'never says who wants to sleep': { way: [neverShows, trusting, () => true], most: 0.15, draw: 0.2 },
      'believes everything, bed after bed': { way: [bedByBed, trusting, () => true], most: 0.48, draw: 0.48 },
      'asks everybody once about everything': { way: [inTurn(showAll, bedAfterBed(1, false)), trusting, () => true], most: 0.56, draw: 0.62 },
      'tugs at whatever moves': { way: [tugsWhatMoves, trusting, () => true], most: 0.68, draw: 0.62 },
      'asks everything twice': { way: [inTurn(showAll, showAll, bedAfterBed(2, false)), trusting, () => true], most: 0.72, draw: 0.42 },
      'asks everything twice, up to a bed that looks right': { way: [inTurn(showAll, showAll, bedAfterBed(2, true)), trusting, () => true], most: 0.72, draw: 0.42 },
    }
    for (const { forms, where } of some) {
      const good = played(forms, CAREFUL)
      expect(good(...SHARING).share, where).toBeGreaterThan(0.86)
      expect(good('hand').share).toBe(1)
      for (const [name, { way, most, draw }] of Object.entries(routines)) {
        const got = played(forms, way)
        expect(got(...SHARING).share, `${name}: ${where}`).toBeLessThan(most)
        expect(got('draw').share, `${name}, the bed alone: ${where}`).toBeLessThan(Math.min(draw, 0.72 * good('draw').share))
        expect(Math.abs(got('hand').share - 0.5), 'handing everything up').toBeLessThan(0.06)
        if (got('weigh').of > 0.2) expect(got('weigh').share, `${name}, all six by one bed: ${where}`).toBeLessThan(0.25)
      }
    }
  })

  it('earns the guess when ropes are handed up by lot', () => {
    const got = counted(DEALT.flatMap(({ forms }) => forms.slice(0, 200).map((form, i) => rules.read(form, visit(form, [byLot, scattered, (_, rng) => rng.chance(0.5)], createRng(i))).evidence)))
    for (const { id, guess } of heliograph.observables) expect(Math.abs(got(id.slice('heliograph.'.length)).share - guess), id).toBeLessThan(0.05)
  })

  it('does not depend on a wave: whoever follows it, or never does, is right about every second thing', () => {
    const { forms } = DEALT[2] as (typeof DEALT)[number]
    for (const brings of [({ calls: waves }: Errand) => waves, ({ calls: waves }: Errand) => !waves, () => false]) expect(Math.abs(played(forms.slice(0, 200), [CAREFUL[0], fits, brings])('hand').share - 0.5)).toBeLessThan(0.06)
  })

  it('leaves the late evening open for many who ask with care, and hardly any other', () => {
    for (const { forms, where } of DEALT) {
      const open = [0, 1, 2].map((i) => share(forms.slice(0, 200), (form) => !isKnown(chances(form.evenings[i] as Evening, asked(form.evenings[i] as Evening, (hands) => careful(hands, createRng(form.evenings[i]?.right ?? 0), () => true))))))
      within(open[1] ?? 0, [0.15, 0.62], where)
      for (const i of [0, 2]) expect(open[i], where).toBeLessThan(0.25)
    }
  })

  it('forgives a slip: whatever is asked first for nothing, the right bed can still be found', () => {
    for (const { forms, where } of DEALT) {
      for (const e of forms.slice(0, 60).flatMap((form) => form.evenings)) {
        for (const slip of calls(e, freshNight(e, 0))) {
          const shares = chances(e, asked(e, (hands) => {
            hands.up(slip.who, slip.bed)
            best(hands)
          }))
          expect(shares[e.right], where).toBeGreaterThanOrEqual(0.2)
        }
      }
      const slipped = forms.slice(0, 60).flatMap((form) => form.evenings).flatMap((e) => calls(e, freshNight(e, 0)).map((slip) => isKnown(chances(e, asked(e, (hands) => {
        hands.up(slip.who, slip.bed)
        best(hands)
      })))))
      expect(share(slipped, Boolean), where).toBeGreaterThan(0.95)
    }
  })
})

// People ------------------------------------------------------------------------------------------------------------

/** What somebody of known standing leaves on a form. */
const lived = (form: Form, z: number, rng: Rng): Evidence[] => rules.read(form, heliograph.policy(form, present(averagePerson({ sharing: z, support: z, judgement: z }), 'heliograph', 0, rng.fork('day')), rng.fork('hands'))).evidence

describe('three evenings and somebody with a skill', () => {
  it('tell people one deviation apart clearly from one another, in every band and set', () => {
    for (const { forms, where } of DEALT) {
      const [low, mid, high] = [-1, 0, 1].map((z) => counted(forms.slice(0, 200).map((form, i) => lived(form, z, createRng(i))))) as [ReturnType<typeof counted>, ReturnType<typeof counted>, ReturnType<typeof counted>]
      for (const [a, b] of [[low, mid], [mid, high]] as const) expect(b(...SHARING).share - a(...SHARING).share, where).toBeGreaterThan(0.1)
      expect(high('hand').share - low('hand').share, where).toBeGreaterThan(0.15)
      within(mid(...SHARING).share, [0.42, 0.6], where)
    }
  })

  it('end as teams with simulated partners did: the bed is known on half of the full evenings one deviation up, on few one down', () => {
    for (const { forms, band, where } of DEALT) {
      if (band !== 2) continue
      const known = (z: number): number => share(forms.slice(0, 300).flatMap((form, i) => lived(form, z, createRng(i)).filter((x) => x.observable === 'heliograph.draw' && x.level === band)), (x) => x.hits === x.of)
      within(known(1), [0.42, 0.68], where)
      within(known(-1), [0.08, 0.28], where)
    }
  })

  it('hardly depend on the form that is dealt', () => {
    for (const { forms, where } of DEALT) {
      const [halves, others] = [0, 1].map((half) => forms.slice(0, 24).map((form, k) => counted(Array.from({ length: 30 }, (_, i) => lived(form, 0, createRng(k * 100 + i * 2 + half))))(...SHARING).share)) as [number[], number[]]
      // Two halves of the same people on each form: what they share is the form, the rest is chance.
      const [a, b] = [mean(halves), mean(others)]
      const spread = mean(halves.map((x, k) => (x - a) * ((others[k] ?? 0) - b)))
      expect(Math.sqrt(Math.max(0, spread)), where).toBeLessThan(0.08)
    }
  })

  it('see as many chances as a quest is planned with', () => {
    for (const { forms, band, family, where } of DEALT) {
      const got = counted(forms.slice(0, 200).map((form, i) => lived(form, 0, createRng(i))))
      const planned = (id: string): number => heliograph.yields(band).filter((y) => y.observable === `heliograph.${id}`).reduce((sum, y) => sum + y.of, 0)
      for (const id of [...SHARING, 'hand']) within(got(id).of / planned(id), [0.85, 1.2], `${where}: ${id}`)
      within(got('weigh').of, family === 0 ? [0.65, 1.05] : [0.25, 0.75], `${where}: evenings that stay open`)
    }
  })
})

// Practice ----------------------------------------------------------------------------------------------------------

/** Plays one practice evening after Match has done her half. Follows her chin when it points somewhere. */
function practised(form: Form, go: number, ropes: (hands: Hands) => void, herd: (n: Night) => PerBed<number>, follows = true): Night {
  const e = form.lessons[go] as Evening
  let s = demonstration(form, go)
  const night = (): Night => s.nights[0] as Night
  const act = (a: Action): void => {
    s = actOn([e], s, a, 1)
  }
  const up = (who: Lookout, bed: Bed | null): void => act(bed === null ? { do: 'show', who } : { do: 'ask', who, bed })
  ropes({ e, night, up })
  for (let i = 0; i < 9 && night().ended === null; i++) {
    const flock = herd(night())
    const hint = pointsAt(e, night(), flock)
    act({ do: 'go', flock })
    if (hint && follows) up(hint.who, hint.bed)
  }
  return night()
}

describe('the practice with Match', () => {
  const { forms } = DEALT[0] as (typeof DEALT)[number]
  const second = (DEALT[1] as (typeof DEALT)[number]).forms
  const free = (e: Evening): Bed[] => BEDS.filter((bed) => e.slept[bed].length > 0)

  it('has done Domino’s half, thorn branch in the boat and doubt at the shell included, and leaves Thermos to the traveller', () => {
    for (const form of [forms[0], second[0]] as Form[]) {
      const e = form.lessons[0] as Evening
      const n = demonstration(form, 0).nights[0] as Night
      expect([n.rails, n.answers.length, n.brought, e.right]).toEqual([['right', 'bare', 'bare'], 4, [0], 2])
      expect([n.ropes[0], n.ropes[1]]).toEqual([['none', 'straight', 'straight', 'none', 'none'], perBed(() => 'none')])
      expect(standing(e, n, 2)).toBe('half')
      const done = practised(form, 0, ({ up }) => [null, 2, 2].forEach((bed) => up(1, bed as Bed | null)), () => allBy(2))
      expect([done.pointed, provenBy(e, done), done.mended.toSorted()]).toEqual([0, true, ['quiet', 'unsure']])
    }
    expect(spoiler(forms[0]?.lessons[0] as Evening, 1), 'a thorn branch').toBe(0)
  })

  it('goes on with other things in other beds, and keeps the last lamp of every yard', () => {
    for (const { lessons } of [...forms.slice(0, 100), ...second.slice(0, 100)]) {
      expect(lessons.length).toBe(3)
      expect(new Set(lessons.map((e) => e.right)).size).toBe(3)
      expect(new Set(lessons.flatMap((e) => e.needs)).size).toBe(6)
      for (const e of lessons) expect(free(e)).toEqual([0, 1, 2])
    }
    const spent = practised(forms[0] as Form, 0, ({ up }) => Array.from({ length: 20 }, () => up(1, null)).length, () => allBy(2))
    expect([spent.lamps[1], provenBy(forms[0]?.lessons[0] as Evening, spent), spent.pointed]).toEqual([1, false, 2])
  })

  it('never ends where a rope of the chosen bed is missing or sags, nor with animals among strangers', () => {
    const form = forms[0] as Form
    const e = form.lessons[0] as Evening
    const s = demonstration(form, 0)
    expect(actOn([e], s, { do: 'go', flock: allBy(3) }, 1)).toBe(s)
    const stopped = actOn([e], s, { do: 'go', flock: allBy(2) }, 1).nights[0] as Night
    expect([stopped.ended, stopped.pointed]).toEqual([null, 1])
    for (const bed of free(e)) expect(pointsAt(e, practised(form, 0, () => undefined, () => allBy(bed)), allBy(bed))).toBeNull()
  })

  it('lets through everybody who looks, some who overlook a lot, few who try their luck, and nobody who only does as Match points', () => {
    const passes = (of: readonly Form[], play: (form: Form, go: number, rng: Rng) => Night): number =>
      share(of, (form) => {
        const rng = createRng(form.evenings[0]?.finds.length ?? 0).fork(JSON.stringify(form.lessons[1]?.needs))
        return [0, 1, 2].some((go) => provenBy(form.lessons[go] as Evening, play(form, go, rng)))
      })
    for (const list of [forms.slice(0, 200), second.slice(0, 200)]) {
      const looks = (sees: number) => (form: Form, go: number, rng: Rng) => practised(form, go, (hands) => careful(hands, rng, () => rng.chance(sees)), (n) => bestSpread(chances(form.lessons[go] as Evening, n)))
      expect(passes(list, looks(1))).toBe(1)
      expect(passes(list, looks(0.75))).toBeGreaterThan(0.97)
      expect(passes(list, (form, go, rng) => {
        const bed = rng.pick(free(form.lessons[go] as Evening))
        return practised(form, go, () => undefined, () => allBy(bed))
      })).toBe(0)
      expect(passes(list, (form, go, rng) => practised(form, go, (hands) => {
        for (let k = rng.int(2, 9); k > 0; k--) {
          const { who, bed } = rng.pick(calls(hands.e, hands.night()))
          hands.up(who, bed)
        }
      }, () => allBy(rng.pick(free(form.lessons[go] as Evening))), false))).toBeLessThan(0.25)
    }
  })
})

// Reading -----------------------------------------------------------------------------------------------------------

const go = (...flock: PerBed<number>): Action => ({ do: 'go', flock })
const bring = (errand: number): Action => ({ do: 'bring', errand })
const timed = (actions: readonly Action[], step = 9): Timed<Action>[] => actions.map((a, i) => ({ t: (i + 1) * step, a }))
const VISIT: Form = {
  family: 0,
  band: 2,
  lessons: [],
  evenings: [NIGHTFALL, { ...NIGHTFALL, late: true, kept: false, errands: [{ after: 1, scene: 3, lacks: false, calls: true }, { after: 4, scene: 4, lacks: true, calls: false }] }, NIGHTFALL],
}

/** Three evenings by hand: the first asked as well as it can be, the second hardly, the third half. */
const FIRST: Action[] = [show(1), bring(0), show(2), show(2), ask(1, 2), ask(1, 2), ask(2, 2), go(0, 0, 6, 0, 0)]
const LATE: Action[] = [ask(0, 0), bring(0), show(0), ask(0, 1), ask(0, 3), go(3, 0, 0, 3, 0)]
const THIRD: Action[] = [show(0), show(1), ask(0, 0), ask(0, 0), ask(1, 3), ask(1, 3), show(2), bring(2), ask(2, 1), go(0, 3, 3, 0, 0)]

describe('what is read from three evenings', () => {
  const reading = rules.read(VISIT, timed([...FIRST, ...LATE, ...THIRD]))
  const facts = (list: { text: Text }[]): string[] => list.map((f) => f.text.en)
  const hits = (evidence: readonly Evidence[], id: string): number[][] => evidence.filter((x) => x.observable === `heliograph.${id}`).map((x) => [x.episode, x.level, x.hits, x.of])

  it('is what happened, counted by hand', () => {
    // First evening: the shell beyond doubt. Second: a feather, two ropes with nothing on them, 1 of 7 for the shell. Third: lady and anchor out, a third each for the rest.
    expect(hits(reading.evidence, 'draw')).toEqual([[0, 2, 2, 2], [1, 5, 0, 2], [2, 2, 0.33, 2]])
    expect(hits(reading.evidence, 'mend')).toEqual([[0, 1, 1, 1], [0, 4, 1, 1], [1, 5, 0, 1], [2, 1, 0, 1], [2, 2, 0, 1], [2, 3, 1, 1], [2, 5, 1, 1]])
    expect(hits(reading.evidence, 'tell')).toEqual([[0, 1, 1, 1], [1, 1, 0.67, 1], [2, 1, 0.8, 1]])
    // Spoon up, boot left; shawl up for nothing, broom left; spoon left, boot left, cup up.
    expect(hits(reading.evidence, 'hand')).toEqual([[3, 2, 1, 1], [4, 4, 1, 1], [5, 4, 0, 1], [6, 2, 0, 1], [7, 2, 0, 1], [8, 4, 1, 1], [9, 1, 1, 1]])
    // Three beds at a third each: 2, 2, 2 would be best and fits by 1, an even spread by .6, 3 and 3 by two thirds.
    expect(hits(reading.evidence, 'weigh')).toEqual([[2, 1, 0.17, 1]])
    expect(reading.commitments).toEqual([committed(6, true), committed(3, false), committed(3, false), committed(3, false), committed(3, true)])
    expect(reading.flags).toEqual([])
    expect(reading.measures).toMatchObject({ 'evening1.shown': 3, 'evening1.asked': 2, 'evening1.again': 1, 'evening1.lampsLeft': 7, 'evening1.animalsRight': 6, 'evening1.share': 1, 'evening3.animalsRight': 3, 'evening3.share': 0.33 })
  })

  it('is told in sentences that say the same', () => {
    expect(facts(reading.facts)).toEqual([
      'Got enough out of three lookouts to know the right bed on 1 of 3 evenings.',
      'Cleared up 4 of 7 misunderstandings.',
      'Got 9 of 11 answers from a lookout who had been told who wanted to sleep.',
      'Handed up 2 of 4 dropped things to people who had no other, and left 2 of 3 where there was another already.',
      'With the right bed still open, spread 4 of 6 animals by how likely each bed was.',
    ])
    expect(reading.facts.map((f) => f.text.fr)).toEqual([
      'A appris assez de trois guetteurs pour connaître le bon lit 1 soir sur 3.',
      'A levé 4 malentendus sur 7.',
      'A obtenu 9 réponses sur 11 d’un guetteur qui savait qui voulait dormir.',
      'A rendu 2 objets tombés sur 4 à qui n’en avait pas d’autre, et en a laissé 2 sur 3 là où il y en avait déjà un.',
      'Le bon lit restant incertain, a réparti 4 bêtes sur 6 selon les chances de chaque lit.',
    ])
    expect(reading.facts.map((f) => f.count)).toEqual([{ hits: 1, of: 3 }, { hits: 4, of: 7 }, { hits: 9, of: 11 }, { hits: 4, of: 7 }, { hits: 4, of: 6 }])
  })

  it('marks what free play never shows and what comes first, for abilities only', () => {
    const marks = (id: string): unknown[] => reading.evidence.filter((x) => x.observable === `heliograph.${id}`).map((x) => [x.kept ?? false, x.moments ?? []])
    expect(marks('draw')).toEqual([[true, ['first']], [false, []], [true, []]])
    expect(marks('weigh')).toEqual([[true, []]])
    for (const id of ['tell', 'hand']) for (const mark of marks(id)) expect(mark).toEqual([false, []])
  })

  it('leaves out a misunderstanding nobody could have cleared up any more, or had to', () => {
    // The last lamp of the third lookout shows that they have misheard.
    const last: Action[] = [ask(2, 1), ask(2, 2), ask(2, 4), show(2), go(6, 0, 0, 0, 0)]
    expect(hits(rules.read(VISIT, timed(last)).evidence, 'mend').map(([, level]) => level)).toEqual([2])
    // Four beds out of the question, and somebody still keeps something back.
    const spare: Evening = { ...NIGHTFALL, finds: [...NIGHTFALL.finds.filter((f) => f.lapse === null || f.lapse === 'hearsay').map((f) => ({ ...f, lapse: null })), { by: 2, bed: 1, matter: 1, lapse: null, so: true }, { by: 1, bed: 3, matter: 2, lapse: null, so: true }, { by: 1, bed: 2, matter: 4, lapse: 'quiet', so: true }], wrong: null }
    const without: Action[] = [show(0), show(1), show(2), ask(1, 2), ask(0, 0), ask(1, 3), ask(2, 1), ask(2, 4), go(0, 0, 6, 0, 0)]
    const read = rules.read({ ...VISIT, evenings: [spare, spare, spare] }, timed(without))
    expect([hits(read.evidence, 'draw'), hits(read.evidence, 'mend')]).toEqual([[[0, 2, 2, 2]], []])
  })

  it('does not judge an evening on which hardly anything was asked, nor a thing that still lies there', () => {
    const early = rules.read(VISIT, timed([show(0), show(1), ask(0, 0), go(6, 0, 0, 0, 0), ...LATE.slice(0, 1)]))
    expect(hits(early.evidence, 'draw')).toEqual([])
    expect(hits(early.evidence, 'hand'), 'the spoon of the first evening; the shawl of the second is still open').toEqual([[3, 2, 0, 1]])
    expect(early.flags.map((f) => [f.id, f.text.en])).toEqual([['left-early', 'Left after 1 of 3 evenings.']])
    expect(rules.read(VISIT, []).evidence).toEqual([])
  })

  it('remarks on somebody who knew the bed beforehand, on a recipe and on haste, and on nothing else', () => {
    const some = DEALT.flatMap(({ forms }) => forms.slice(0, 80))
    const flags = (way: Way): string[][] => some.map((form, i) => rules.read(form, visit(form, way, createRng(i))).flags.map((f) => f.id))
    expect(flags(BEST).every((ids) => ids.includes('known-answer'))).toBe(true)
    expect(flags(CAREFUL).flat()).toEqual([])
    // The same six questions every evening, whatever is answered.
    const recipe = [show(0), show(1), show(2), ask(0, 0), ask(0, 1), ask(1, 2)]
    const ids = (actions: Action[], step?: number): string[] => rules.read(VISIT, timed(actions, step)).flags.map((f) => f.id)
    expect(ids([1, 2, 3].flatMap(() => [...recipe, go(6, 0, 0, 0, 0)]))).toEqual(['unusual-pattern'])
    expect(ids([...FIRST, ...LATE, ...THIRD], 2)).toEqual(['too-fast'])
  })
})

// Telling -----------------------------------------------------------------------------------------------------------

describe('what one sees of an answer', () => {
  it('is told in full, in both languages, whatever was asked', () => {
    for (const { forms } of DEALT) {
      for (const form of forms.slice(0, 25)) {
        form.evenings.forEach((e, i) => {
          const rng = createRng(i)
          let s = arrive([e])
          for (let open = calls(e, s.nights[0] as Night); open.length > 0; open = calls(e, s.nights[0] as Night)) {
            const { who, bed } = rng.pick(open)
            const next = actOn([e], s, bed === null ? { do: 'show', who } : { do: 'ask', who, bed }, 1)
            const { en, fr } = answered(e, s.nights[0] as Night, next.nights[0] as Night, namesOf(i))
            for (const text of [en, fr]) expect(text).toMatch(/^[^{}]{20,}$/)
            expect(en).toContain(namesOf(i)[who].en)
            expect(fr).toContain(namesOf(i)[who].fr)
            s = next
          }
        })
      }
    }
    expect(new Set(LOOKOUT_NAMES.flat().map((name) => name.fr)).size, 'nobody stands in a nest twice').toBe(9)
  })

  it('says who nods, who has it from the pelican and who has misheard', () => {
    const tell = (...actions: Action[]): string => {
      const before = after(...actions.slice(0, -1))
      return answered(NIGHTFALL, before, after(...actions), namesOf(0)).en
    }
    expect(tell(show(2))).toBe('Stamp looks down at the carpet and hangs out a cockerel, a crab and an old fish, so as not to forget. Stamp has 3 lamps left.')
    expect(tell(show(2), show(2))).toBe('Stamp looks down again, slaps their forehead, takes a cockerel off the rail and hangs out a thorn branch in its place. Stamp has 2 lamps left.')
    expect(tell(show(0), ask(0, 0))).toContain('Walnut has it from the pelican')
    expect(tell(show(0), ask(0, 0), ask(0, 0))).toContain('Now a thorn branch lies by the wooden lady for certain.')
    expect(tell(show(2), show(2), ask(2, 1))).toContain('Walnut, who has slept there too, shakes their head')
    expect(tell(show(1), ask(1, 2), ask(1, 2))).toContain('slaps their forehead. Back it goes into the sack: a crab.')
    expect(tell(show(1), ask(1, 3))).toContain('The rope sags. There is something left in the sack.')
  })
})
