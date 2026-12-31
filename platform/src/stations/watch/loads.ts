/** What sleeps in the yard: a hundred loads in each row, and what each of them is there for. */

/** 0 is the outer row, which leaves over the stone; 1 the inner one, which leaves by the narrow way. */
export type Row = 0 | 1
/** Which first rule was dealt: piles that topple without a cord, or round jars that roll without a nest. */
export type Family = 0 | 1
/** The narrow way: a gap as wide as one animal, or the same gap with a boulder stuck across it. */
export type Second = 'gap' | 'arch'

/**
 * `clear` and `sly` would not get through, because both signs come together, plainly or faintly. `half` shows
 * one sign of the two and gets through. `plain` shows neither. `old` lies in the second row only: the stone
 * would have broken it, the narrow way does not.
 */
export type Kind = 'plain' | 'clear' | 'sly' | 'half' | 'old'

/** The one observable a load counts for. */
export type Counts = 'steady' | 'close' | 'turn'

export interface Load {
  kind: Kind
  /** Which of the two signs a half one shows; null for every other. */
  sign: 0 | 1 | null
  counts: Counts
  /** Seconds after the one before, at the beast's own pace. */
  after: number
  /** Size of the animal, never of what it carries. */
  size: number
  /** One of the odd things that hang on horns and mean nothing. */
  extra: number | null
}

export const ROW = 100
export const QUARTER = 25
/** Sleepers lie side by side in families of this many. */
export const FAMILY = 5
/** Straw hat, sock, towel and the like: how many sorts there are. */
export const EXTRAS = 8

/** Whether it would get lost on the way its row takes, so that it needs a lamp. */
export const needsLamp = ({ kind }: Pick<Load, 'kind'>): boolean => kind === 'clear' || kind === 'sly'

/**
 * Faint signs: the sly ones, and the half ones they are held against. Everything else has the plain measures,
 * so that size alone, or the way something is worded, tells nobody anything.
 */
export const faint = ({ kind }: Pick<Load, 'kind'>): boolean => kind === 'sly' || kind === 'half'

/**
 * The round of the visit a load belongs to. Steady watch is read by quarters of the first row (0 to 3) and
 * halves of the second (4, 5), look-alikes by rows (6, 7), the new rule once (8).
 */
export function episodeOf({ counts }: Pick<Load, 'counts'>, row: Row, i: number): number {
  if (counts === 'turn') return 8
  if (counts === 'close') return 6 + row
  return row === 0 ? Math.floor(i / QUARTER) : 4 + Math.floor(i / (2 * QUARTER))
}
export const EPISODES = 9

/** How many got what: loads that needed a lamp and those of them that got one, and the same of all others. */
export interface Tally {
  need: number
  found: number
  rest: number
  wrong: number
}

export const tally = (): Tally => ({ need: 0, found: 0, rest: 0, wrong: 0 })

/** Puts one load and its lamp to the others. Changes the tally it is given, because dealing does this a million times. */
export function add(to: Tally, load: Load, lit: boolean): void {
  if (needsLamp(load)) {
    to.need++
    if (lit) to.found++
  } else {
    to.rest++
    if (lit) to.wrong++
  }
}

/** Loads found, less as many as the same hand would have found by lighting that share of everything. Never below nothing. */
export function hitsOf({ need, found, rest, wrong }: Tally): number {
  return Math.max(0, found - (rest === 0 ? 0 : (need * wrong) / rest))
}
