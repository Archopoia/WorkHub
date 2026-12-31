import type { Site, Span, Spot } from './piles'

/**
 * One bay in metres, all three being alike: u along the rim in walking direction, v outwards from the rock.
 * The landscape builds it. The synthetic people and the paper page take their time from it, so that a gutter
 * or a pot costs as much of the cloud's breath on paper as it does on foot.
 */
export type Place = readonly [u: number, v: number]

/** The stair that comes up out of the cloud ends here, as far from the gutters as from the pots. */
export const LANDING: Place = [-3.5, 33]
/** The stack of gutters. */
export const STACK: Place = [2, 30]
/** The net with the pots under it. */
export const NET: Place = [2, 36]
/** The only gap in the coping, where the first gutter is laid. */
export const HEAD: Place = [0, 28]
/** The trough along the edge of the ledge on the rock: how far out it runs, and half its length. */
export const TROUGH = { v: 11.2, half: 6.4 } as const
/** Coils of rope, equally far to the left and to the right of the bridge head as one looks at the rock. */
export const COILS: Readonly<Record<-1 | 1, Place>> = { [-1]: [5.5, 28.7], 1: [-5.5, 28.7] }
/** Foot of the stair, in the cloud, and how far it is from there up to the landing. */
export const STAIR: Place = [-7.5, 27.4]
export const CLIMB = 9.6
/** Eight willows, those nearest to the pots first. */
export const WILLOWS: readonly Place[] = [[6.2, 34.6], [6, 39.4], [2.2, 41.6], [9.6, 37], [-2.4, 43.6], [5.8, 44.6], [9.8, 41.8], [13.4, 39.6]]

/** Seconds in which the cloud climbs one step of the stair. */
export const BREATH = 20
/** Metres a second, with free hands and with something in them; wading is as slow as carrying. What the engine does. */
export const PACE = { free: 3.4, laden: 3.1 } as const
/** Seconds to take a thing up, to lay it down, to tie it, to pour it out, or to empty one's shoes. */
const HANDLE = 2.5
/** Seconds from the moment a pile gives way until one can stand again. */
const DROP = 1.5

/** Where a pile stands. */
export function standing([across, out]: Spot): Place {
  return [-across / 10, HEAD[1] - out / 10]
}

/** Where somebody makes up their mind: at the top of the stair, among the pots, or out on the last pile that holds. */
export type Where = 'landing' | 'net' | 'out'

function along(way: readonly Place[]): number {
  return way.reduce((sum, p, i) => (i === 0 ? 0 : sum + Math.hypot(p[0] - (way[i - 1] as Place)[0], p[1] - (way[i - 1] as Place)[1])), 0)
}

/** From the bridge head over every pile that holds. */
function bridge(span: Span, { gold }: Site): Place[] {
  const piles = span.set === 'old' ? span.rows.map((row) => row.piles[row.reach[row.sound] as number] as Spot) : span.rows.map((row) => row.at)
  return [HEAD, ...piles.slice(0, gold).map(standing)]
}

/** The way back from wherever somebody stands to the rim. */
function home(span: Span, site: Site, from: Where): Place[] {
  return from === 'landing' ? [LANDING] : from === 'net' ? [NET] : bridge(span, site).reverse()
}

/** Where the next gutter leads: a pile in reach, the only pile there is, or the trough once every row holds. */
function next(span: Span, site: Site, pile: number | null): Place {
  if (site.gold === span.rows.length) return [Math.max(-TROUGH.half, Math.min(TROUGH.half, (bridge(span, site).at(-1) as Place)[0])), TROUGH.v]
  if (span.set === 'leaning') return standing((span.rows[site.gold] as (typeof span.rows)[number]).at)
  const row = span.rows[site.gold] as (typeof span.rows)[number]
  return standing(row.piles[row.reach[pile ?? 0] as number] as Spot)
}

/** Seconds until somebody stands on the next pile over a gutter of their own, or on the ledge once every row holds. */
export function laying(span: Span, site: Site, pile: number | null, from: Where): number {
  const out = bridge(span, site)
  const last = along([out.at(-1) as Place, next(span, site, pile)]) / PACE.free
  // A pile that has leant still carries its gutter, so there is nothing to fetch.
  if ((site.rows[site.gold]?.leant ?? -1) >= 0) return (from === 'out' ? 0 : along([...home(span, site, from), ...out]) / PACE.free) + last
  // Hook slides the next one out along those that lie, to the feet of whoever stands there.
  if (from === 'out') return 2 * HANDLE + last
  return along([...home(span, site, from), STACK]) / PACE.free + HANDLE + along([STACK, ...out]) / PACE.laden + HANDLE + last
}

/** Seconds until a rope from one side holds the next pile; one ties it from the last pile that stands. */
export function tying(span: Span, site: Site, side: -1 | 1, from: Where): number {
  return (along([...home(span, site, from), COILS[side]]) + along([COILS[side], ...bridge(span, site)])) / PACE.free + 2 * HANDLE
}

/** Seconds from a pile that has given way through the cloud, up the stair and out of one's wet shoes. */
export function surfacing(span: Span, site: Site, pile: number | null): number {
  return DROP + (along([next(span, site, pile), STAIR]) + CLIMB) / PACE.laden
}

/** Seconds until the next pot has been poured out and one stands among the pots again. */
export function watering(span: Span, site: Site, pots: number, from: Where): number {
  const tree = along([NET, WILLOWS[Math.min(WILLOWS.length - 1, Math.floor(pots / 3))] as Place])
  return (from === 'net' ? 0 : along([...home(span, site, from), NET]) / PACE.free) + HANDLE + tree / PACE.laden + HANDLE + tree / PACE.free
}
