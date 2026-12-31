import { faint, needsLamp, type Family, type Kind, type Load, type Row, type Second } from './loads'

/** What the landscape and the page without a world share: what lies on a saddle and how big it is, what is shown first, and what becomes of a line of twelve. */

/** The rules a load can fall foul of: the first two at the stone, one a set, the others in the narrow way. */
export type Rule = 'cords' | 'nests' | 'gap' | 'arch'

export function ruleOf({ family, second }: { family: Family; second: Second }, row: Row): Rule {
  return row === 1 ? second : family === 0 ? 'cords' : 'nests'
}

/** One thing on a saddle, as the rule it belongs to looks at it. */
export interface Piece {
  rule: Rule
  /** Whether it shows the first sign (biggest on top, round, long) and the second (no cord, no nest, across or upright). */
  signs: readonly [boolean, boolean]
  /** Built with the smaller measures, and told by the other end of the same thing. */
  faint: boolean
}

/** What a saddle carries: the load the row is judged by, and in the second row also the one that only the stone would have minded. */
export function piecesOf(rules: { family: Family; second: Second }, row: Row, load: Pick<Load, 'kind' | 'sign'>): Piece[] {
  const both = needsLamp(load)
  const signs = [both || load.sign === 0, both || load.sign === 1] as const
  const own: Piece = { rule: ruleOf(rules, row), signs, faint: faint(load) }
  const old = load.kind === 'old'
  return row === 0 ? [own] : [own, { rule: ruleOf(rules, 0), signs: [old, old], faint: faint(load) }]
}

/**
 * Sizes in metres, plain and faint. A sly load and the half ones it is held against have the same measures, and
 * so have the plain to see ones and theirs. The world builds loads by these numbers and the page draws them.
 */
export const MEASURES = {
  /** Three jars one above the other: the widest, the middle one, the narrowest. The cord lies crosswise over all of them. */
  cords: { high: 0.8, cord: 0.05, plain: [0.5, 0.35, 0.2], faint: [0.44, 0.34, 0.24] },
  /** One jar, round or with a flat foot, and the nest of straw. */
  nests: { nest: 0.22, plain: 0.5, faint: 0.36 },
  /** A carrying pole with a jar at each end. */
  gap: { short: 0.6, plain: 1.5, faint: 1.15 },
  /** A long-necked jar, neck and all. */
  arch: { short: 0.7, plain: 1.35, faint: 1.2 },
} as const

/** What becomes of a load on the way out: it is lost, it was seen to, it was seen to for nothing, or it just gets through. */
export type Fate = 'lost' | 'mended' | 'delayed' | 'through'

export function fateOf(load: Pick<Load, 'kind'>, lit: boolean): Fate {
  if (needsLamp(load)) return lit ? 'mended' : 'lost'
  return lit ? 'delayed' : 'through'
}

/** A load that is shown before anybody has to do anything. */
export type Shown = Pick<Load, 'kind' | 'sign' | 'extra'> & { lit: boolean }

const show = (kind: Kind, lit = false, sign: Load['sign'] = null, extra: Load['extra'] = null): Shown => ({ kind, sign, extra, lit })

/**
 * What the traveller looks on at, in this order. By the stone: a good load with a hat, a bad one, one sign, the
 * other sign, a bad one that gets a lamp, one that is harder to see, and a lamp for nothing. In the narrow way: one that only the
 * stone would have broken, one that gets stuck, one sign, the other sign, and one that is harder to see and gets a lamp.
 */
export const SHOWN: Record<Row, readonly Shown[]> = {
  0: [show('plain', false, null, 0), show('clear'), show('half', false, 0), show('half', false, 1), show('clear', true), show('sly', true), show('plain', true)],
  1: [show('old'), show('clear'), show('half', false, 0), show('half', false, 1), show('sly', true)],
}

/** Which mistake a lamp or a missing one was: something left dark, something with one sign lit, something from the old rule, or a good one. */
export type Slip = 'dark' | 'first' | 'second' | 'old' | 'good'

export function slipOf({ kind, sign }: Pick<Load, 'kind' | 'sign'>, lit: boolean): Slip | null {
  if (lit === needsLamp({ kind })) return null
  if (!lit) return 'dark'
  return kind === 'old' ? 'old' : sign === 0 ? 'first' : sign === 1 ? 'second' : 'good'
}

/** All that went wrong in a line, by its place there. */
export function slipsIn(line: readonly Load[], lit: readonly boolean[]): Array<{ at: number; slip: Slip }> {
  return line.flatMap((load, at) => {
    const slip = slipOf(load, lit[at] === true)
    return slip ? [{ at, slip }] : []
  })
}

/** Whoever gets twelve lamps right, or all but one, has understood what is asked. */
export const proves = (line: readonly Load[], lit: readonly boolean[]): boolean => slipsIn(line, lit).length <= 1

/** The two that are shown once more after a line that proved nothing: of the sort that went wrong most often, the first of them. */
export function toShowAgain(line: readonly Load[], lit: readonly boolean[]): Array<{ at: number; slip: Slip }> {
  const slips = slipsIn(line, lit)
  const often = (slip: Slip): number => slips.filter((x) => x.slip === slip).length
  const worst = slips.reduce<Slip | null>((most, { slip }) => (most === null || often(slip) > often(most) ? slip : most), null)
  return slips.filter(({ slip }) => slip === worst).slice(0, 2)
}

/** How much longer everything takes when the beast was asked to walk more slowly. */
export const SLOWER = 1.4
