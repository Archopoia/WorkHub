import { round } from '../common'
import type { Place } from './layout'
import type { Reach, Thing } from './rules'

/**
 * The last stretch to a thing, measured step by step. Its four numbers are all that is ever read at the Rose,
 * so they are taken here, beside the rules, and not somewhere in the landscape. The landscape only says where
 * somebody is, what hands can go to now, and when a press of theirs has met nothing.
 */

/** Nearer than this to a thing, the last stretch to it has begun, metres. */
const NEAR = 7
/** Slower than this somebody stands, and from the other pace on they walk again, metres per second. */
const STANDS = 0.5
const WALKS = 1.2
/** A press that meets nothing, so shortly before the one that works, still belongs to it, seconds. */
const SAME_GO = 1

/** From what says most about hands to what says nothing about them. A stretch is as good as its worst step. */
const WAYS: readonly Reach['by'][] = ['feet', 'air', 'other']
const worse = (a: Reach['by'], b: Reach['by']): Reach['by'] => (WAYS.indexOf(a) > WAYS.indexOf(b) ? a : b)

const between = (a: Place, b: Place): number => Math.hypot(a[0] - b[0], a[1] - b[1])

interface Stretch {
  from: Place
  walked: number
  by: Reach['by']
  /** Null until the first step: whoever sets out from here has not come to a halt here. */
  walking: boolean | null
  stops: number
  /** When presses met nothing, seconds. */
  pressed: number[]
}
const begun = (from: Place, by: Reach['by']): Stretch => ({ from, walked: 0, by, walking: null, stops: 0, pressed: [] })

function goOn(s: Stretch, metres: number, pace: number, by: Reach['by']): void {
  s.walked += metres
  s.by = worse(s.by, by)
  if (pace >= WALKS) {
    // Only who walks on has made a halt. Standing in front of what one has come for is none.
    if (s.walking === false) s.stops++
    s.walking = true
  } else if (pace < STANDS && s.walking) s.walking = false
}

/**
 * A stretch begins when somebody last came within 7 m of the thing, when hands were done with the thing before,
 * or when this one became possible, whichever is latest. It ends when hands first close on it, or open over an arm.
 */
export class LastStretch {
  private readonly running = new Map<Thing, Stretch>()
  private readonly first = new Map<Thing, Reach>()
  private here: { t: number; at: Place } | null = null

  /**
   * Where somebody is now. Told at every step, but not while hands are hauling: then nobody walks.
   * `can` holds what is `possible` by the rules, and where it is; whether arms are full does not matter.
   */
  step(t: number, at: Place, by: Reach['by'], can: ReadonlyMap<Thing, Place>): void {
    const { here } = this
    const metres = here ? between(here.at, at) : 0
    const pace = here && t > here.t ? metres / (t - here.t) : 0
    this.here = { t, at }
    for (const thing of this.running.keys()) if (!can.has(thing)) this.running.delete(thing)
    for (const [thing, place] of can) {
      const s = this.running.get(thing)
      if (between(at, place) > NEAR) this.running.delete(thing)
      else if (s) goOn(s, metres, pace, by)
      else this.running.set(thing, begun(at, by))
    }
  }

  /**
   * A press has met nothing. With something in the arms it has put that down: then `to` is where it was going,
   * and only the way there has been interrupted, because anybody may make room in their arms for something else.
   */
  missed(t: number, to?: Thing): void {
    for (const [thing, s] of this.running) if (to === undefined || to === thing) s.pressed.push(t)
  }

  /**
   * Hands close on a thing, or open over an arm. Only the first time counts, however often they let go of a rope,
   * and the rules are told when the thing is done. `by` is `other` when a tap on the picture has taken it.
   */
  close(t: number, at: Place, thing: Thing, by: Reach['by'] = 'feet'): Reach {
    const known = this.first.get(thing)
    if (known) return known
    const s = this.running.get(thing) ?? begun(at, by)
    const misses = s.pressed.filter((x) => t - x >= SAME_GO).length
    const reach: Reach = { do: 'reach', thing, by: worse(s.by, by), straight: round(between(s.from, at)), walked: round(s.walked), stops: s.stops, misses }
    this.first.set(thing, reach)
    this.running.clear()
    return reach
  }
}
