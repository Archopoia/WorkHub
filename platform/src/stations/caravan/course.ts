import { changeAt } from './change'
import type { Form } from './dealing'
import { circlesOf, DAWN, has, legs, LOOPS, sceneOf, type Change, type Day, type Point } from './rounds'
import { stretchBetween, type Valley } from './valley'

/** What hands do in the valley, and what comes of it: the same on a morning to practise as on the days that count. */

/** A day as far as it has gone. */
export interface Course extends Point {
  /** The last empty jar still stands the right way up. */
  upright: boolean
  /** What trailed behind Noon hangs on the rack. */
  hung: boolean
  change: Change | null
}
export interface State extends Course {
  day: number
}

export type Action = { do: 'step'; to: number } | { do: 'give' } | { do: 'turn' } | { do: 'hang'; up: boolean }

export const MORNING: Course = { ...DAWN, upright: false, hung: false, change: null }

/** The circle whose cairn Noon stands at, and whether they can drink now or why not. */
export function guestsAt(valley: Valley, day: Day, now: Course): { circle: number; can: 'drink' | 'gone' | 'asleep' | 'no-reeds' | 'no-jar' } | null {
  const circles = circlesOf(day, now.change)
  const circle = circles.findIndex((c) => c.at === now.at)
  const them = circles[circle]
  if (!them) return null
  if (has(now.drunk, circle)) return { circle, can: 'asleep' }
  if (now.walked > them.until) return { circle, can: 'gone' }
  if (!them.reeds && now.bundles === 0) return { circle, can: 'no-reeds' }
  return { circle, can: jarsLeft(day, now) > 0 ? 'drink' : 'no-jar' }
}

export const jarsLeft = ({ jars }: Day, { walked, given }: Point): number => jars - walked - given

/** Whether Noon can go to a cairn from where it stands: there is a channel, no house sits in it, and a jar is left. */
export function canStep(valley: Valley, day: Day, now: Course, to: number): boolean {
  const stretch = stretchBetween(valley, now.at, to)
  return stretch >= 0 && jarsLeft(day, now) > 0 && !(now.change?.kind === 'house' && now.change.stretch === stretch)
}

/** One thing done by hand. What cannot be done returns the same object. */
export function go(valley: Valley, day: Day, now: Course, a: Action): Course {
  switch (a.do) {
    case 'step':
      return canStep(valley, day, now, a.to) ? { ...now, at: a.to, walked: now.walked + 1, upright: false, bundles: a.to === valley.cutter ? LOOPS : now.bundles } : now
    case 'give': {
      const guests = guestsAt(valley, day, now)
      if (guests?.can !== 'drink') return now
      const reeds = circlesOf(day, now.change)[guests.circle]?.reeds ?? true
      return changing(valley, day, { ...now, given: now.given + 1, drunk: now.drunk | (1 << guests.circle), bundles: reeds ? now.bundles : now.bundles - 1, upright: true })
    }
    case 'turn':
      return now.upright ? { ...now, upright: false } : now
    case 'hang':
      return day.behind && now.hung !== a.up ? { ...now, hung: a.up } : now
  }
}

/** The change comes while a circle drinks: with the jar it was dealt for, or with the next one if nothing is worth it then. */
function changing(valley: Valley, day: Day, now: Course): Course {
  if (day.change === 'none' || now.change || now.given < day.after) return now
  const change = changeAt(valley, day, now)
  if (!change) return now
  return { ...now, change, drunk: change.kind === 'cloud' ? now.drunk | (1 << change.circle) : now.drunk }
}

/** Nobody can be reached any more: Noon yawns, drinks what is left, and night falls. */
export const isOver = (valley: Valley, day: Day, now: Course): boolean => legs(sceneOf(valley, day, now.change), now).length === 0

export const begin = (): State => ({ ...MORNING, day: 0 })

/** One action of the visit. After the last one of a day the next morning has come. */
export function act({ valley, days }: Form, state: State, a: Action): State {
  const day = days[state.day]
  if (!day) return state
  const next = go(valley, day, state, a)
  if (next === state) return state
  return isOver(valley, day, next) ? { ...MORNING, day: state.day + 1 } : { ...next, day: state.day }
}
