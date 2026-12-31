import type { Rng } from '@/core/rng'

/**
 * One span: rows of old piles between two edges, and what becomes of them under a gutter, a foot or a rope.
 * Those over the basin, the small ones over a crack and the one of the practice all work alike.
 */

/** Ropes a pile can take on either side. None needs more. */
export const ROPES = 2
/** How far a gutter reaches, in decimetres. */
export const REACH = 39

/** Decimetres to the right of the bridge head and out from the edge, as one stands there and looks across. */
export type Spot = readonly [across: number, out: number]

/** A row of old piles that runs right across the field. */
export interface Row {
  piles: Spot[]
  /** Those in reach of the pile that holds in the row before, from left to right: indices into `piles`. */
  reach: number[]
  /** Which of those in reach bears, counted from the left. */
  sound: number
}

/** A big pile that may lean over as soon as somebody stands on it. */
export interface Lean {
  at: Spot
  /** Where it leans to: -1 to the left, 1 to the right. A rope from the other side holds it. */
  side: -1 | 1
  /** How many ropes it takes. */
  need: number
}

export type Span = { set: 'old'; rows: Row[] } | { set: 'leaning'; rows: Lean[] }

/** What has become of one row. */
export interface Tried {
  /** Which of those in reach have broken, counted from the left. */
  broken: number[]
  /** Ropes that pull from the left and from the right. */
  left: number
  right: number
  /** How many ropes held the pile when it last leant over; -1 if nobody has stood on it yet. */
  leant: number
}

/** A span as it stands. */
export interface Site {
  /** Rows that hold. */
  gold: number
  rows: Tried[]
}

/** Decimetres between two rows, over the basin and in a crack. */
const APART = 28
const APART_IN_CRACK = 29
/** Half the width of the five rows over the basin, and of the two in a crack. */
const HALF = [60, 80, 85, 78, 60]
const HALF_IN_CRACK = [42, 52]
/** Two piles never stand closer than this, and one in reach never closer than that to the pile it is reached from. */
const CLOSEST = 12
const NEAREST = 23
/** Degrees between two piles in reach, so that a gutter finds the one its bearer turns to. */
const ANGLE = 20
/** How far apart the piles of a row stand, and how far each is off its place: for three in reach and for four. */
const SPACING: Record<number, { gap: readonly [number, number]; across: number; out: number }> = {
  3: { gap: [17.6, 19], across: 1.5, out: 2 },
  4: { gap: [13.4, 14.4], across: 1, out: 2 },
}
/** How far to the side of the last one a big pile stands at most. */
const ASIDE = 7

/** Five rows over the basin with so many piles in reach; `slant` is how far they have run off to the side by the last. */
export function oldField(rng: Rng, wanted: readonly number[], slant: number): Span {
  return field(rng, { wanted, half: HALF, apart: APART, slant })
}

/** Big piles over the basin that take so many ropes together. One at least stands by itself; every other way of sharing them out is equally likely. */
export function leaningLine(rng: Rng, piles: number, ropes: number, slant: number): Span {
  for (;;) {
    const needs = Array.from({ length: piles }, () => rng.int(0, ROPES))
    if (needs.includes(0) && needs.reduce((a, b) => a + b, 0) === ropes) return line(rng, needs, APART, slant)
  }
}

/** The way over one end of a crack. */
export function crossing(rng: Rng, set: Span['set'], rows: number): Span {
  const each = Array.from({ length: rows }, () => 3)
  return set === 'old' ? field(rng, { wanted: each, half: HALF_IN_CRACK, apart: APART_IN_CRACK, slant: 0 }) : line(rng, each.map(() => rng.int(0, ROPES)), APART_IN_CRACK, 0)
}

interface Field {
  /** Piles in reach, row by row. */
  wanted: readonly number[]
  half: readonly number[]
  apart: number
  slant: number
}

/** Rows of old piles; one of those in reach is drawn by lot to bear, and the next row is reached from there. */
function field(rng: Rng, { wanted, half, apart, slant }: Field): Span {
  for (let go = 0; go < 500; go++) {
    const rows: Row[] = []
    let near: Spot[] = [[0, 0]]
    let holds = 0
    for (const [r, count] of wanted.entries()) {
      const row = drawRow(rng, { count, half: half[r] as number, middle: (slant * (r + 1)) / wanted.length, out: apart * (r + 1), near, holds })
      if (!row) break
      rows.push(row)
      near = row.reach.map((i) => row.piles[i] as Spot)
      holds = row.sound
    }
    if (rows.length === wanted.length) return { set: 'old', rows }
  }
  throw new Error('spans: no field of piles found')
}

interface Drawn {
  count: number
  half: number
  middle: number
  out: number
  /** Those in reach in the row before, and which of them holds. */
  near: readonly Spot[]
  holds: number
}

/**
 * One row that looks the same from every pile in reach in the row before: as many in reach, and as clear of
 * one another. If it suited only the one that holds, a look ahead would tell which that is. Null if none turns up.
 */
function drawRow(rng: Rng, { count, half, middle, out, near, holds }: Drawn): Row | null {
  const spacing = SPACING[count] as (typeof SPACING)[number]
  for (let go = 0; go < 200; go++) {
    const gap = rng.range(...spacing.gap)
    const piles: Spot[] = []
    for (let x = -half + rng.range(0, gap); x <= half; x += gap) piles.push([Math.round(x + middle + rng.range(-spacing.across, spacing.across)), Math.round(out + rng.range(-spacing.out, spacing.out))])
    const crowded = piles.some((p, i) => i > 0 && distance(p, piles[i - 1] as Spot) < CLOSEST)
    if (!crowded && near.every((from) => leadsOn(piles, from, count))) return { piles, reach: inReach(piles, near[holds] as Spot), sound: rng.int(0, count - 1) }
  }
  return null
}

function distance(a: Spot, b: Spot): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function inReach(piles: readonly Spot[], from: Spot): number[] {
  return piles.flatMap((p, i) => (distance(p, from) <= REACH ? [i] : []))
}

/** Whether so many piles are in reach from here, none too close and no two of them where a gutter could mean either. */
function leadsOn(piles: readonly Spot[], from: Spot, count: number): boolean {
  const near = inReach(piles, from).map((i) => piles[i] as Spot)
  const angles = near.map((p) => (Math.atan2(p[0] - from[0], p[1] - from[1]) * 180) / Math.PI)
  return near.length === count && near.every((p) => distance(p, from) >= NEAREST) && angles.every((a, i) => i === 0 || a - (angles[i - 1] as number) >= ANGLE)
}

/** Big piles one behind the other, each a little to the side of the last. */
function line(rng: Rng, needs: readonly number[], apart: number, slant: number): Span {
  let across = 0
  const rows = needs.map((need, r): Lean => {
    across += rng.range(-ASIDE, ASIDE)
    return { at: [Math.round(across + (slant * (r + 1)) / needs.length), apart * (r + 1)], side: rng.chance(0.5) ? 1 : -1, need }
  })
  return { set: 'leaning', rows }
}

/** A span nobody has touched. */
export function untouched(span: Span): Site {
  return { gold: 0, rows: span.rows.map(() => ({ broken: [], left: 0, right: 0, leant: -1 })) }
}

function withRow(site: Site, change: Partial<Tried>, gold = site.gold): Site {
  return { gold, rows: site.rows.map((row, r) => (r === site.gold ? { ...row, ...change } : row)) }
}

/**
 * Somebody walks out over a gutter onto a pile of the next row. It holds for good, or it goes down with them.
 * The same object if there is no such pile, if it is gone, or if it leans exactly as it did the last time.
 */
export function tread(span: Span, site: Site, pile: number | null): Site {
  const now = site.rows[site.gold]
  if (!now) return site
  if (span.set === 'old') {
    const row = span.rows[site.gold] as Row
    if (pile === null || !(pile in row.reach) || now.broken.includes(pile)) return site
    return pile === row.sound ? withRow(site, {}, site.gold + 1) : withRow(site, { broken: [...now.broken, pile] })
  }
  const { side, need } = span.rows[site.gold] as Lean
  const held = side > 0 ? now.left : now.right
  if (pile !== null || held <= now.leant) return site
  return held >= need ? withRow(site, {}, site.gold + 1) : withRow(site, { leant: held })
}

/** Ropes on a pile that has leant over. One on the side it leans to hangs slack and does no harm. */
export function tie(span: Span, site: Site, left: number, right: number): Site {
  const now = site.rows[site.gold]
  const fits = [left, right].every((n) => Number.isInteger(n) && n >= 0 && n <= ROPES)
  if (span.set !== 'leaning' || !now || now.leant < 0 || !fits || (left === now.left && right === now.right)) return site
  return withRow(site, { left, right })
}

/** Every row holds, and only the last gutter is missing. */
export function stands(span: Span, site: Site): boolean {
  return site.gold === span.rows.length
}
