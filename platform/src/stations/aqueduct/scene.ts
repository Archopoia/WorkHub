import { PRACTICE_GOES } from '../common'
import type { Form, State } from './rules'
import { SHORT_LOAVES, type Slip, type Stone } from './stones'

/** What the landscape and the page without a world share: how the short line is shown and judged, and where the water jumps out. */

/** Stones of a row that will not go down. */
export function wrongIn(stones: readonly Stone[]): number[] {
  return stones.flatMap((stone, i) => (stone.slip === null ? [] : [i]))
}

/**
 * Where Ruler lays his three loaves on the side that is shown, in this order: under the look-alike, over the bare
 * brick, then under a stone where everything fits. He looks again, takes that one out and lays it at the changed pair.
 */
export function shown(side: readonly Stone[]): { where: readonly [number, number, number]; first: number } {
  const at = (slip: Slip): number => side.findIndex((stone) => stone.slip === slip)
  const pair = Math.max(at('swap'), at('twice'))
  const sound = side.flatMap((stone, i) => (stone.slip === null && stone.odd === null ? [i] : []))
  const near = sound.reduce((best, i) => (Math.abs(i - pair) < Math.abs(best - pair) ? i : best), sound[0] ?? 0)
  return { where: [at('other'), at('gone'), pair], first: near }
}

/** Stones of a row where the water jumps out: they stay up, and no clay lies under them. */
export function spouts(stones: readonly Stone[], under: readonly boolean[]): number[] {
  return wrongIn(stones).filter((i) => !under[i])
}

/** The same for every line once the wall has come down. */
export function openJoints(form: Form, s: State): number[][] {
  return form.lines.map(({ stones }, line) => spouts(stones, s.loaf[line] ?? []))
}

/** Which sorts of mistake somebody found on one side of the beam. */
export function foundIn(side: readonly Stone[], under: readonly boolean[]): Slip[] {
  return side.flatMap((stone, i) => (stone.slip !== null && under[i] ? [stone.slip] : []))
}

/**
 * What the goes at the short line show so far: `true` once it is clear that somebody knows what is asked, `false`
 * after the last go without that, `null` while there is another side to try. All three on one side are proof, and so
 * are two on every side if each sort has been found.
 */
export function understood(goes: readonly (readonly Slip[])[]): boolean | null {
  if (goes.at(-1)?.length === SHORT_LOAVES) return true
  if (goes.length < PRACTICE_GOES) return null
  return goes.every((found) => found.length >= SHORT_LOAVES - 1) && new Set(goes.flat()).size === SHORT_LOAVES
}
