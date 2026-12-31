import { bothWays, number, percent } from '@/i18n/format'
import type { Text } from '@/i18n/text'
import { Z95 } from './numbers'
import type { Estimate } from './verdict'

/** How a number is told to a visitor, and the scale on which its range reaches equally far to both sides. */
export const SCALES = {
  /** So many out of a hundred. */
  share: { even: (v) => v, back: (v) => Math.min(1, Math.max(0, v)), told: (v) => bothWays((l) => percent(v, l)) },
  /** How much of the differences between people is more than luck. */
  certainty: { even: Math.atanh, back: Math.tanh, told: (v) => bothWays((l) => percent(Math.max(0, v), l)) },
  /** How closely two things go together, up to 1. */
  relation: { even: Math.atanh, back: Math.tanh, told: (v) => bothWays((l) => number(v, 2, l)) },
  /** How near something comes to the best that is possible, which is 1. */
  closeness: { even: (v) => v, back: (v) => Math.min(1, Math.max(0, v)), told: (v) => bothWays((l) => number(v, 2, l)) },
  /** So many times as much. */
  ratio: { even: Math.log, back: Math.exp, told: (v) => bothWays((l) => number(v, 2, l)) },
  difference: { even: (v) => v, back: (v) => v, told: (v) => bothWays((l) => number(v, 2, l)) },
} satisfies Record<string, { even(value: number): number; back(value: number): number; told(value: number): Text }>
/** The kinds of number a registered question can be about. */
export type Scale = keyof typeof SCALES

/** Sets where the widened range is tightest: at about two hundred people. */
const TIGHTEST = (-2 * Math.log(0.05) + Math.log(-2 * Math.log(0.05) + 1)) / 200

/**
 * A range that may be read on any day. An ordinary one is right 95 times out of 100 for somebody who
 * looks once. Whoever looks every week and stops when they like what they see is misled far more
 * often. This one is about one and a half times as wide, and all the ranges of a study that keeps
 * growing are right together 95 times out of 100 (Waudby-Smith and others, 2024).
 */
export function anyDay(range: Estimate, people: number, scale: Scale): Estimate {
  const { even, back } = SCALES[scale]
  const n = (people - 3) * TIGHTEST
  const wider = Math.sqrt(((n + 1) / n) * Math.log((n + 1) / 0.05 ** 2)) / Z95
  const [value, low, high] = [even(range.value), even(range.low), even(range.high)]
  return { value: range.value, low: back(value - wider * (value - low)), high: back(value + wider * (high - value)) }
}
