import type { Rng } from '@/core/rng'
import { logistic } from '@/science/gaussian'
import type { Presence } from '@/science/people'
import { headStart } from '../common'
import type { Policy, Timed } from '../contract'
import { exact, matters, source } from './observables'
import { actOn, arrive, needs, SEATS, shown, WHICH, type Action, type Doubt, type Form, type Kind, type Ledge, type LedgeLog, type Place, type State, type Which } from './road'

/** How far somebody stands above the average in what a ledge asks: reading a family, finding who was there, minding the spot. */
interface Standing {
  reads: number
  asks: number
  minds: number
}

/** What a story gives away: that it is hearsay, and whom it happened to. Whoever points gives away both. */
const HINTS: Record<Doubt, { hearsay: number; person: number }> = {
  heard: { hearsay: 1.6, person: 1.6 },
  quarrel: { hearsay: 0.8, person: 0 },
  sure: { hearsay: 0, person: 0 },
}

/**
 * Which things somebody believes a family needs. They take in some of the signs and not others; a thing that
 * changed when the family got up may stay in their mind as it was; and where they are not sure they rather
 * leave something than nothing.
 */
function picture(ledge: Ledge, reads: number, stood: boolean, rng: Rng): Set<Kind> {
  const takesIn = logistic(1.4 + 1.1 * reads)
  const notices = logistic(0.8 + 1.1 * reads)
  return new Set(
    ledge.places.flatMap(({ kind }, i) => {
      const before = ledge.looks.includes(kind)
      const now = needs(ledge, i)
      const seen = stood && (before === now || rng.chance(notices)) ? now : before
      return (rng.chance(takesIn) ? seen : rng.chance(0.6)) ? [kind] : []
    }),
  )
}

/** Whom somebody takes to a place first, if anybody: whoever does not notice that a story is hearsay trusts it. */
function firstAsked(p: Place, place: number, asks: number, rng: Rng): number | null {
  const hint = HINTS[p.doubt ?? 'sure']
  if (!rng.chance(logistic(1.5 + 1.2 * asks + hint.hearsay))) return null
  return rng.chance(logistic(1 + asks + hint.person)) ? p.source : rng.pick(SEATS.filter((i) => i !== place))
}

/** Plays the ledges as somebody of known skill would: listens, overlooks, trusts, asks around, muddles up left and right, and puts some of it right. */
export const policy: Policy<Form, Action> = (form, who: Presence, rng) => {
  const record: Timed<Action>[] = []
  let s: State = arrive(form)
  let t = 3
  const act = (a: Action, seconds: number): void => {
    t += seconds * Math.exp(rng.normal(0, 0.35)) * Math.exp(-0.12 * who.hands)
    record.push({ t: Math.round(t * 100) / 100, a })
    s = actOn(s, a)
  }

  form.ledges.forEach((ledge, k) => {
    const start = headStart(who, k)
    const standing: Standing = { reads: who.behind(matters) + start, asks: who.behind(source), minds: who.behind(exact) + start }
    const log = (): LedgeLog => s.logs[k] as LedgeLog
    act({ do: 'climb', ledge: k }, 16)
    ledge.places.forEach((_, place) => rng.chance(logistic(2.6 + 0.6 * standing.asks)) && act({ do: 'hear', place }, 7))

    // Some set to work before they have seen the family on its feet, and look again afterwards, or do not.
    const hasty = rng.chance(logistic(-1.7 - 0.8 * standing.reads))
    if (!hasty) act({ do: 'greet' }, 12)
    const wanted = picture(ledge, standing.reads, !hasty, rng)
    const back = ledge.places.map((_, i) => i).reverse()
    for (const i of back) if (wanted.has((ledge.places[i] as Place).kind)) settle(ledge, i, standing, log, act, rng)
    if (!hasty) return
    act({ do: 'greet' }, 12)
    if (!rng.chance(logistic(0.4 + standing.reads))) return
    const second = picture(ledge, standing.reads, true, rng)
    for (const i of back) {
      const wants = second.has((ledge.places[i] as Place).kind)
      if (wants && log().lies[i] === null) settle(ledge, i, standing, log, act, rng)
      if (!wants && log().lies[i] !== null) act({ do: 'lift', place: i }, 7)
    }
  })
  act({ do: 'climb', ledge: -1 }, 20)
  act({ do: 'call' }, 7)
  return record
}

/** Finds out where the thing of one place belongs, as well as this person can, and lays it down. */
function settle(ledge: Ledge, place: number, { asks, minds }: Standing, log: () => LedgeLog, act: (a: Action, seconds: number) => void, rng: Rng): void {
  const p = ledge.places[place] as Place
  if (log().heard[place] === 0) act({ do: 'hear', place }, 7)
  if (p.doubt !== null) {
    const tried: number[] = []
    let next = firstAsked(p, place, asks, rng)
    while (next !== null) {
      act({ do: 'bring', who: next, place }, 18)
      tried.push(next)
      // Nothing has moved. Look round once more, or make do with the story.
      const left = SEATS.filter((i) => i !== place && !tried.includes(i))
      next = shown(p, log(), place) || left.length === 0 || !rng.chance(logistic(0.8 + 0.8 * asks)) ? null : rng.chance(logistic(1.2 + asks)) ? p.source : rng.pick(left)
    }
  }
  const known = shown(p, log(), place)
  const believed = known ? p.bad : p.rival && rng.chance(0.5) ? p.rival.says : p.says
  const minded = (): Which => (rng.chance(logistic(1.7 + minds)) ? believed : rng.pick(WHICH))
  const at = minded()
  act({ do: 'leave', place, at }, 11)
  // What was shown can still be seen: a slab that lies crooked, straw out of a hole.
  if (!known || at === p.bad || !rng.chance(logistic(-0.6 + 0.8 * minds))) return
  act({ do: 'lift', place }, 5)
  act({ do: 'leave', place, at: p.bad }, 4)
}
