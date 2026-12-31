import type { Rng } from '@/core/rng'
import { logistic } from '@/science/gaussian'
import type { Observable } from '@/science/evidence'
import { round } from '../common'
import type { Policy, Timed } from '../contract'
import { BREATH, laying, surfacing, tying, watering, type Where } from './layout'
import { back, harder } from './observables'
import { ROPES, stands, tread, type Lean, type Site, type Span, type Tried } from './piles'
import { BREAK } from './reading'
import { POTS, rules, type Action, type Form } from './rules'

/** Seconds of the road and the practice, of the crew at work behind a bay, of the way to a crack and over it. */
const BEFORE = 135
const CREW = { over: 9, closed: 20 } as const
const TO_CRACK = 8
const ACROSS = { wide: 32, narrow: 22 } as const

/** Pots before the next pile, for somebody who goes back or not. A break is one willow; of the pots for good some people tire. */
export function potsBefore(back: boolean, rng: Rng): number {
  return back ? (rng.chance(0.12) ? rng.int(1, BREAK) : 0) : rng.chance(0.4) ? rng.int(BREAK + 1, 3 * BREAK) : POTS
}

/** Pots before the first pile, where nothing has given way yet: now and then somebody begins with a few. */
export function potsAtFirst(rng: Rng): number {
  return rng.chance(0.1) ? rng.int(1, 2 * BREAK) : 0
}

/** Plays the place as somebody would who knows no more than anybody can: which pile bears is luck, what they do after a fall is theirs. */
export const policy: Policy<Form, Action> = (form, who, rng) => {
  const record: Timed<Action>[] = []
  const pace = Math.exp(rng.normal(0.05, 0.08) - 0.08 * who.hands)
  /** Some people like to walk along the inner edge, some along the outer wall. */
  const inwards = rng.normal(0, 0.5)
  let s = rules.begin(form)
  let t = BEFORE * pace
  let tide = Infinity
  const act = (a: Action): void => {
    record.push({ t: round(t), a })
    s = rules.act(form, s, a, t)
  }
  /** Time goes by, and the cloud with it. False as soon as it has closed the bay. */
  const pass = (seconds: number): boolean => {
    const until = t + seconds * pace * Math.exp(rng.normal(0, 0.15))
    for (; s.at === 'bay' && tide <= until; tide += BREATH) {
      t = tide
      act({ do: 'rise' })
    }
    if (s.at === 'bay') t = until
    return s.at === 'bay'
  }
  /** Whether somebody does what an observable looks at. A little steeper than the model bets, because moods come on top and blur it. */
  const chooses = (o: Observable, level: number, mood: number): boolean => rng.chance(logistic(1.15 * o.start.slope * (who.behind(o) - (o.start.difficulty[level - 1] as number)) + mood))

  form.bays.forEach(({ span }, i) => {
    const mood = rng.normal(0, 0.4)
    const last = s.logs.at(-1)
    const turn = (level: number): number => potsBefore(chooses(back, level, mood), rng)
    act({ do: 'arrive' })
    tide = t + BREATH
    let where: Where = 'landing'
    let best = 0
    let pots = last?.tried && !last.over ? turn(3) : potsAtFirst(rng)
    while (s.at === 'bay') {
      const { site } = s
      if (pots > 0) {
        if (!pass(watering(span, site, s.logs[i]?.pots ?? 0, where))) break
        act({ do: 'pot' })
        where = 'net'
        pots--
      } else if (stands(span, site)) {
        if (pass(laying(span, site, null, where))) act({ do: 'over' })
      } else if (span.set === 'leaning' && tread(span, site, null) === site) {
        const { side } = span.rows[site.gold] as Lean
        const { left, right } = site.rows[site.gold] as Tried
        // Now and then somebody ties a rope where the pile leans to, where it hangs slack.
        const muddled = rng.chance(0.08) && (side < 0 ? left : right) < ROPES
        const from = muddled ? side : side > 0 ? -1 : 1
        if (!pass(tying(span, site, from, where))) break
        act(from < 0 ? { do: 'rope', left: left + 1, right } : { do: 'rope', left, right: right + 1 })
        where = 'out'
      } else {
        const pile = span.set === 'old' ? rng.pick(untried(span, site)) : null
        if (!pass(laying(span, site, pile, where))) break
        act({ do: 'stand', pile })
        where = 'out'
        if (s.site.gold > site.gold) continue
        if (!pass(surfacing(span, site, pile))) break
        where = 'landing'
        pots = turn(site.gold > best ? 1 : 2)
        best = Math.max(best, site.gold)
      }
    }
    const log = s.logs[i]
    t += (log?.over ? CREW.over : CREW.closed) + TO_CRACK * pace
    const wide = chooses(harder, log?.tried && !log.over ? 2 : 1, form.cracks[i]?.wideInside ? inwards : -inwards)
    act({ do: 'end', wide })
    t += (wide ? ACROSS.wide : ACROSS.narrow) * pace
  })
  return record
}

/** Piles in reach that nobody has broken yet, counted from the left. */
function untried(span: Extract<Span, { set: 'old' }>, { gold, rows }: Site): number[] {
  return (span.rows[gold]?.reach ?? []).map((_, i) => i).filter((i) => !rows[gold]?.broken.includes(i))
}
