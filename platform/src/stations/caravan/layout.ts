import { apart, PLACES, seenFrom, SILL, turnNet, VIEWS, type Spot, type Stretch, type Valley, type View } from './valley'

/** Where things stand between the channels, in metres. The same valley always gives the same ground. */

export const HOUSE = { wide: 3.2, deep: 2.6, high: 2.6 }
/** The round house: a basket turned upside down. */
export const ROUND = { radius: 1.3, high: 2.6 }
/** Half a channel, and the room somebody takes who stands about. */
const [CHANNEL, BODY] = [1.1, 0.4]
/** People stand on half a circle behind their stand, so far from it. */
const RING = 2.1
/** From its own cairn to a stand, and the least distance to any other: a jar always goes to the circle one has stopped for. */
export const OWN = [3.4, 5] as const
export const OTHER = 7
/** From the leftmost cairn of the first row the drain runs to its mouth and on under the wall. */
const MOUTH: Spot = [-24, 27]
const CULVERT: Spot = [-24, 33]
/** The three basins under the gate. */
const BASINS = { at: [0, -36] as Spot, wide: 11, deep: 13 }
/** From where one looks at the valley, and how high above it: `vista` on the wall. */
const EYE = { z: 54.1, y: 23.4 }
/** The middle, where the round house likes to stand. */
const MIDDLE: Spot = [0, -2]

/** A house, its stand, and the six places behind the stand, from left to right. */
export interface Home {
  cairn: number
  house: Spot
  stand: Spot
  ring: readonly Spot[]
}

export interface Ground {
  homes: readonly Home[]
  /** The reed bed. */
  bed: Spot | null
  /** Where the round house stands in the morning. */
  den: Spot
}

type Land = Pick<Valley, 'cairns' | 'stretches'>
type Line = readonly [Spot, Spot]

const tidy = (v: number): number => Math.round(v * 1e4) / 1e4
/** Ten degrees apart. Rounded, because the last digit of a cosine is not the same in every browser. */
const COMPASS: readonly Spot[] = Array.from({ length: 36 }, (_, i): Spot => [tidy(Math.cos((i * Math.PI) / 18)), tidy(Math.sin((i * Math.PI) / 18))])
/** Six people, 26 degrees apart, as a turn away from the middle of their half circle. */
const TURNS: readonly Spot[] = [-65, -39, -13, 13, 39, 65].map((a): Spot => [tidy(Math.cos((a * Math.PI) / 180)), tidy(Math.sin((a * Math.PI) / 180))])
const steps = (from: number, to: number, by: number): number[] => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => tidy(from + i * by))
const REACHES = steps(OWN[0], OWN[1], 0.4)
const NUDGES = steps(-0.9, 0.9, 0.3).flatMap((x) => steps(-0.9, 0.9, 0.3).map((z): Spot => [x, z]))
const DENS = steps(-30, 30, 0.5)
  .flatMap((x) => steps(-26, 22, 0.5).map((z): Spot => [x, z]))
  .sort((a, b) => apart(a, MIDDLE) - apart(b, MIDDLE))

/** From a point to a line. Asked some million times while valleys are found, hence without a list being taken apart. */
function offLine(p: Spot, line: Line): number {
  const a = line[0]
  const b = line[1]
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz)))
  const ex = p[0] - a[0] - t * dx
  const ez = p[1] - a[1] - t * dz
  return Math.sqrt(ex * ex + ez * ez)
}

/** From a point to the walls of something with four corners. */
function offWalls(p: Spot, at: Spot, wide = HOUSE.wide, deep = HOUSE.deep): number {
  const dx = Math.max(0, Math.abs(p[0] - at[0]) - wide / 2)
  const dz = Math.max(0, Math.abs(p[1] - at[1]) - deep / 2)
  return Math.sqrt(dx * dx + dz * dz)
}

/** Whether something `wide` and `deep` hides from the wall what is `y` metres above a point behind it. */
function hides(house: Spot, p: Spot, y: number, wide = HOUSE.wide, deep = HOUSE.deep): boolean {
  for (let i = 0; i <= 4; i++) {
    const at = house[1] + deep * (i / 4 - 0.5)
    if (at <= p[1]) continue
    const t = (EYE.z - at) / (EYE.z - p[1])
    if (Math.abs(p[0] * t - house[0]) < wide / 2 && EYE.y + (y - EYE.y) * t < HOUSE.high) return true
  }
  return false
}
const [HAT, RIM] = [1.75, 0.5]
const covers = (house: Spot, { stand, ring }: Pick<Home, 'stand' | 'ring'>, wide?: number, deep?: number): boolean => hides(house, stand, RIM, wide, deep) || ring.some((p) => hides(house, p, HAT, wide, deep))

const lineOf = ({ cairns }: Land, [a, b]: Stretch): Line => [cairns[a] ?? MIDDLE, cairns[b] ?? MIDDLE]
const linesNear = (land: Land, at: Spot, reach: number): Line[] => land.stretches.map((s) => lineOf(land, s)).filter((line) => offLine(at, line) < reach)

function drainOf({ cairns }: Land): readonly Line[] {
  const first = cairns.slice(1).find((c): c is Spot => c !== null) ?? MOUTH
  return [
    [first, MOUTH],
    [MOUTH, CULVERT],
  ]
}

const WALLS: readonly Spot[] = [-1, -0.5, 0, 0.5, 1].flatMap((u) => [-1, 0, 1].filter((v) => Math.abs(u) === 1 || v !== 0).map((v): Spot => [(u * HOUSE.wide) / 2, (v * HOUSE.deep) / 2]))

/** The spot with most room for a house in the triangle behind a cairn; null where it would stand in a channel. */
function houseBehind(land: Land, cairn: number): Spot | null {
  const [px, pz] = PLACES[cairn] ?? MIDDLE
  const back = [-6, 6].map((dx): Spot => {
    const place = PLACES.findIndex(([x, z]) => x === px + dx && Math.abs(z - pz + 10.4) < 0.1)
    return land.cairns[place] ?? PLACES[place] ?? [px + dx, pz - 10.4]
  })
  const corners = [land.cairns[cairn] ?? MIDDLE, ...back]
  const middle: Spot = [corners.reduce((sum, c) => sum + c[0], 0) / 3, corners.reduce((sum, c) => sum + c[1], 0) / 3]
  const near = linesNear(land, middle, 5.6)
  let best: { at: Spot; score: number } | null = null
  for (const [dx, dz] of NUDGES) {
    const at: Spot = [middle[0] + dx, middle[1] + dz]
    const aside = 0.05 * Math.sqrt(dx * dx + dz * dz)
    const room = roomForHouse(at, near, (best?.score ?? -1) + aside)
    if (room >= CLEAR && (!best || room - aside > best.score)) best = { at, score: room - aside }
  }
  return best?.at ?? null
}
/** Between a house and the nearest channel. */
const CLEAR = 0.15

/** Room between the walls of a house and the channels around it; given up where it is no more than `least`. */
function roomForHouse([x, z]: Spot, lines: readonly Line[], least: number): number {
  let room = 1
  for (const line of lines) {
    for (const [u, v] of WALLS) room = Math.min(room, offLine([x + u, z + v], line) - CHANNEL)
    if (room <= least) return room
  }
  return room
}

/** Everything a stand and its people have to keep clear of near one cairn. */
interface Near {
  others: readonly Spot[]
  lines: readonly Line[]
  houses: readonly Spot[]
  bodies: readonly Spot[]
}

/** How much more room than it needs a body has at a point, below 0 when it does not fit; given up where it is no more than `least`. */
function roomAt(p: Spot, { lines, houses, bodies }: Near, least: number): number {
  let room = Math.min(27.4 - p[1], 45.5 - Math.abs(p[0]), 57 - Math.sqrt(p[0] * p[0] + p[1] * p[1]), offWalls(p, BASINS.at, BASINS.wide, BASINS.deep) - BODY, apart(p, MOUTH) - 1.9)
  for (const line of lines) {
    if (room <= least) return room
    room = Math.min(room, offLine(p, line) - CHANNEL - BODY)
  }
  for (const h of houses) room = Math.min(room, offWalls(p, h) - BODY)
  for (const b of bodies) room = Math.min(room, apart(p, b) - 1.2)
  return room
}

/** Six people on the far side of a stand, so that from the wall one sees their faces and no back. */
function ringBehind([x, z]: Spot): Spot[] {
  const [dx, dz] = [x, z - 36]
  const long = Math.sqrt(dx * dx + dz * dz)
  const [ux, uz] = [dx / long, dz / long]
  return TURNS.map(([c, s]): Spot => [x + RING * (ux * c - uz * s), z + RING * (uz * c + ux * s)])
}

/** Finds a cairn its house and the stand with most room around it; null when there is none. */
function homeAt(land: Land, cairn: number, homes: readonly Home[], bed: Spot | null): Home | null {
  const own = land.cairns[cairn]
  const house = cairn === SILL ? null : houseBehind(land, cairn)
  if (!own || !house || homes.some((h) => covers(house, h) || [h.stand, ...h.ring].some((p) => offWalls(p, house) < BODY))) return null
  const houses = [house, ...homes.map((h) => h.house), ...(bed ? [bed] : [])]
  const near: Near = {
    others: land.cairns.filter((c, i): c is Spot => c !== null && i !== cairn && apart(c, own) < OWN[1] + OTHER + 0.7),
    lines: [...linesNear(land, own, 9.4), ...drainOf(land).filter((line) => offLine(own, line) < 9.4)],
    houses: houses.filter((h) => apart(h, own) < 12),
    bodies: homes.filter((h) => apart(h.stand, own) < 12).flatMap((h) => [h.stand, ...h.ring]),
  }
  let best: { home: Home; score: number } | null = null
  for (const reach of REACHES) {
    const cost = 0.02 * reach
    for (const [c, s] of COMPASS) {
      if (best && AMPLE - cost <= best.score) return best.home
      const stand: Spot = [own[0] + reach * c, own[1] + reach * s]
      const least: number = best ? best.score + cost : 0
      const ring = near.others.every((o) => apart(o, stand) >= OTHER) ? ringBehind(stand) : []
      const room = ring.length > 0 ? roomFor([stand, ...ring], near, least) : -1
      if (room < least || (best && room === least) || houses.some((h) => covers(h, { stand, ring }))) continue
      best = { home: { cairn, house, stand, ring }, score: room - cost }
    }
  }
  return best?.home ?? null
}
/** More room than this makes a stand no better. */
const AMPLE = 0.6

function roomFor(bodies: readonly Spot[], near: Near, least: number): number {
  let room = AMPLE
  for (const p of bodies) {
    room = Math.min(room, roomAt(p, near, least))
    if (room < least) return room
  }
  return room
}

/** The free spot nearest to the middle that is wide enough for the round house and hides nobody. */
function denIn(land: Land, homes: readonly Home[], bed: Spot | null): Spot | null {
  const bodies = homes.flatMap((h) => [h.stand, ...h.ring])
  const houses = [...homes.map((h) => h.house), ...(bed ? [bed] : [])]
  const across = 2 * ROUND.radius
  return (
    DENS.find(
      (at) =>
        bodies.every((p) => apart(at, p) >= ROUND.radius + 0.8) &&
        houses.every((h) => offWalls(at, h) >= ROUND.radius + 0.4) &&
        land.cairns.every((c) => !c || apart(at, c) >= 4) &&
        land.stretches.every((s) => offLine(at, lineOf(land, s)) >= ROUND.radius + CHANNEL + 0.3) &&
        !homes.some((h) => covers(at, h, across, across)),
    ) ?? null
  )
}

/** A valley as it lies in one of its views, while houses are being built in it. */
interface Site {
  view: View
  land: Land
  homes: Home[]
  bed: Spot | null
}

/**
 * Goes through the cairns in their order and builds wherever house, stand and six people find room in every view,
 * until there are enough houses. Null when there are not.
 */
export function settle(land: Land, order: readonly number[], count: number, cutter: number | null): number[] | null {
  const sites = VIEWS.map((view): Site => {
    const turned = turnNet(land, view)
    return { view, land: turned, homes: [], bed: cutter === null ? null : houseBehind(turned, seenFrom(cutter, view)) }
  })
  if (cutter !== null && sites.some((s) => !s.bed)) return null
  const settled: number[] = []
  for (const cairn of order) {
    if (settled.length === count) break
    if (cairn === cutter || !build(sites, cairn)) continue
    settled.push(cairn)
  }
  return settled.length === count && sites.every((s) => denIn(s.land, s.homes, s.bed)) ? settled : null
}

/** Builds in every view or in none. */
function build(sites: readonly Site[], cairn: number): boolean {
  const homes: Home[] = []
  for (const { view, land, homes: there, bed } of sites) {
    const home = homeAt(land, seenFrom(cairn, view), there, bed)
    if (!home) return false
    homes.push(home)
  }
  sites.forEach((site, i) => site.homes.push(...homes.slice(i, i + 1)))
  return true
}

/** Builds the houses a valley has; null when one of them, or the round one, does not fit where the cairns stand now. */
export function groundIn(valley: Valley): Ground | null {
  const bed = valley.cutter === null ? null : houseBehind(valley, valley.cutter)
  if (valley.cutter !== null && !bed) return null
  const homes: Home[] = []
  for (const cairn of valley.houses) {
    const home = homeAt(valley, cairn, homes, bed)
    if (!home) return null
    homes.push(home)
  }
  const den = denIn(valley, homes, bed)
  return den && { homes, bed, den }
}
