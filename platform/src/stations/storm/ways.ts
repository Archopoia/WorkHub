import type { Timed } from '../contract'
import { BEAT, HAUL, haul, isDone, isUp, jolt, pitch, take, anyUp, upOf, type Action, type Camp, type Hat, type Part } from './camp'
import { costs, NEARLY, share, worth, type Choice, type Open, type Sight, type Worth } from './cost'
import { metres, RING } from './layout'

/** Somebody at work in the camp. */
export interface Worker {
  /** The hat they go to next, or stay with if they hold one. */
  choose(sight: Sight): number
  /** Metres a second on the way to it. */
  pace(): number
  /** Seconds they look round with free hands before they set off. */
  look(): number
  /** Whether they think again when something comes up while they are hauling. */
  notices(): boolean
}

/** What of a part somebody wants to hear about. */
export interface Ears {
  /** A choice between several hats, once its first halt is hauled. */
  choice?(c: Choice): void
  act?(a: Action, t: number): void
}

export function sightOf(part: Part, c: Camp, hands: number | null, gone: number): Sight {
  const open = upOf(part, c).map((hat): Open => {
    const { baskets, at } = part.hats[hat] as Hat
    return { hat, baskets, halts: c.halts[hat] as number, joints: c.joints[hat] as number | null, at }
  })
  return { open, here: c.here, hands, gone: Math.min(NEARLY, gone) }
}

/** One part played from the bowl to its last hat, in seconds of its own. */
class Shift {
  readonly camp: Camp
  private t = 0
  private gust = BEAT
  /** Jolts that had come when they last looked round. */
  private seen = 0

  constructor(
    private readonly part: Part,
    private readonly who: Worker,
    private readonly ears: Ears,
  ) {
    this.camp = pitch(part)
  }

  play(wind: boolean): Camp {
    const { part, camp, who } = this
    camp.wind = wind
    this.tell({ do: 'start', wind })
    while (!isDone(camp)) {
      // Between two hats there is nothing to do but wait for a gust.
      if (!anyUp(part, camp)) {
        this.until(this.gust)
        continue
      }
      this.until(this.t + who.look())
      if (isDone(camp)) break
      const sight = this.look(null)
      if (sight.open.length === 0) continue
      let next: Choice | null = { ...sight, chosen: who.choose(sight) }
      while (next && this.reach(next.chosen)) next = this.work(next)
    }
    return camp
  }

  private tell(a: Action): void {
    this.ears.act?.(a, this.t)
  }

  /** Lets time go by, and in a squall the gusts with it. */
  private until(then: number): void {
    const { part, camp } = this
    for (; camp.wind && this.gust <= then && !isDone(camp); this.gust += BEAT) {
      this.t = this.gust
      jolt(part, camp)
      this.tell({ do: 'gust' })
    }
    if (!isDone(camp)) this.t = Math.max(this.t, then)
  }

  private look(hands: number | null): Sight {
    this.seen = this.camp.jolts
    return sightOf(this.part, this.camp, hands, this.camp.wind ? 1 - (this.gust - this.t) / BEAT : 0)
  }

  /** Walks to a hat and takes its loop. False if there was nothing left to take. */
  private reach(hat: number): boolean {
    const { part, camp } = this
    const pace = this.who.pace()
    this.until(this.t + metres(camp.here, hat, camp.halts[hat] as number) / pace)
    if (isDone(camp) || !isUp(part, camp, hat)) return false
    take(camp, hat)
    this.tell({ do: 'take', hat, pace })
    return true
  }

  /** Hauls the loop in hand to its peg, or lets go of it for another hat, which is returned. */
  private work(choice: Choice): Choice | null {
    const { part, camp, who, ears } = this
    let isNew = choice.open.length > 1 && choice.chosen !== choice.here?.hat
    while (camp.hands === choice.chosen) {
      this.until(this.t + HAUL)
      if (isDone(camp)) return null
      haul(part, camp)
      this.tell({ do: 'halt' })
      if (isNew) ears.choice?.(choice)
      isNew = false
      if (camp.hands === null || camp.jolts === this.seen || !this.cameUp()) continue
      const chosen = who.notices() ? who.choose(this.look(choice.chosen)) : choice.chosen
      this.seen = camp.jolts
      if (chosen === choice.chosen) continue
      camp.hands = null
      this.tell({ do: 'leave' })
      return { ...this.look(null), chosen }
    }
    return null
  }

  /** Whether anything has come up since they last looked round. */
  private cameUp(): boolean {
    const { part, camp, seen } = this
    for (let hat = 0; hat < RING; hat++) if ((part.hats[hat] as Hat).at > seen && isUp(part, camp, hat)) return true
    return false
  }
}

/** Plays one part and returns the camp as it is left. */
export function play(part: Part, wind: boolean, who: Worker, ears: Ears = {}): Camp {
  return new Shift(part, who, ears).play(wind)
}

/** How high a hat stands. Where hats climb, only the joints above it can be counted. */
const height = (x: Open): number => (x.joints === null ? x.halts : -x.joints)

/** The first hat with the highest score. */
function most(open: readonly Open[], score: (x: Open) => number): number {
  let best = open[0] as Open
  for (const x of open) if (score(x) > score(best)) best = x
  return best.hat
}

/** Whoever goes by where a hat lies or when it came up finishes what they have begun. */
const stays = (rule: (sight: Sight) => number) => (sight: Sight): number => sight.hands ?? rule(sight)
/** Whoever compares lets go only for a hat that has more of the one thing they look at. */
const inHand = (sight: Sight, x: Open): number => (x.hat === sight.hands ? 0.5 : 0)
const TIE = 0.01

/** Ways of choosing with one eye shut: each looks at one thing and at nothing else. */
export const ONE_EYED = {
  nearest: stays(({ open, here }) => most(open, (x) => -metres(here, x.hat, x.halts))),
  'next round the ring': stays(({ open, here }) => most(open, (x) => -((x.hat - (here?.hat ?? -1) - 1 + RING) % RING))),
  'longest up': stays(({ open }) => most(open, (x) => -x.at)),
  newest: ({ open }) => most(open, (x) => x.at),
  'most baskets': (sight) => most(sight.open, (x) => x.baskets + inHand(sight, x) - TIE * height(x)),
  lowest: (sight) => most(sight.open, (x) => -height(x) + inHand(sight, x) + TIE * x.baskets),
  highest: (sight) => most(sight.open, (x) => height(x) + inHand(sight, x) + TIE * x.baskets),
} satisfies Record<string, (sight: Sight) => number>
export type OneEyed = keyof typeof ONE_EYED

/** The hat that costs least, for somebody who walks at a pace, or in still air. */
export function bestOf(sight: Sight, pace: number | null): number {
  const all = costs(sight, pace)
  return (sight.open[all.indexOf(Math.min(...all))] as Open).hat
}

/** Somebody who always chooses in the same way, walks at one pace and never overlooks anything. */
export function steady(choose: (sight: Sight) => number, pace: number, look = 0): Worker {
  return { choose, pace: () => pace, look: () => look, notices: () => true }
}

/** What a way of choosing earns in one part: its share of best play, and how many of its choices count. */
export function earned(part: Part, wind: boolean, choose: (sight: Sight) => number, pace: number, look = 0): { share: number; choices: number } {
  const list: Worth[] = []
  play(part, wind, steady(choose, pace, look), {
    choice: (c) => {
      const w = worth(c, wind ? pace : null)
      if (w) list.push(w)
    },
  })
  return { share: share(list), choices: list.length }
}

/** Seconds from the last hat of a part to the empty bowl of the next. */
const BETWEEN = 25

/** Plays a whole visit and keeps its record. `calm` is for somebody who does not want to be hurried. */
export function perform(parts: readonly Part[], who: (part: Part) => Worker, { calm = false, from = 0 } = {}): Timed<Action>[] {
  const record: Timed<Action>[] = []
  let began = from
  for (const part of parts) {
    play(part, part.wind && !calm, who(part), { act: (a, t) => record.push({ t: began + t, a }) })
    began = (record.at(-1)?.t ?? began) + BETWEEN
  }
  return record
}
