import type { Rng } from '@/core/rng'

/** The valley as a net: where cairns stand, which channels run between them, and how many stretches lie between two of them. */

/** Metres on the ground: to the right, and back towards the wall from which one looks into the valley. */
export type Spot = readonly [x: number, z: number]
/** A channel between two cairns, dry and good to walk in. */
export type Stretch = readonly [number, number]

export interface Valley {
  /** One entry for every place of the net; null where nothing stands. */
  cairns: readonly (Spot | null)[]
  stretches: readonly Stretch[]
  /** Cairns with a house behind them, in the order in which the houses found their ground. */
  houses: readonly number[]
  /** What each of these houses looks like: numbers of `HOUSES` in story.ts. */
  looks: readonly number[]
  /** Cairn with the reed bed, in the second set of rules. */
  cutter: number | null
}

const ROWS: readonly number[] = [18, 24, 42, 36, 42, 36]
const [WIDE, DEEP] = [12, 10.4]

/** Every place a cairn can take: the start at the foot of the wall, then six rows of a net of equal triangles, each from the left. */
export const PLACES: readonly Spot[] = [
  [0, 36],
  ...ROWS.flatMap((half, row) => {
    const first = row % 2 === 0 ? WIDE / 2 : 0
    const count = Math.floor((half - first) / WIDE) + 1
    const right = Array.from({ length: count }, (_, i) => first + i * WIDE)
    const left = right.filter((x) => x > 0).map((x) => -x).reverse()
    return [...left, ...right].map((x): Spot => [x, cm(25.6 - DEEP * row)])
  }),
]
export const START = 0
const placeAt = (x: number, z: number): number => PLACES.findIndex((p) => p[0] === x && p[1] === z)
/** The two cairns at the foot of the stairs, and the one right under the gate. */
export const FEET: readonly number[] = [placeAt(-6, 25.6), placeAt(6, 25.6)]
export const SILL = placeAt(0, -26.4)
const ALWAYS: ReadonlySet<number> = new Set([START, ...FEET, SILL])
/** For every place the one on the other side of the valley. */
export const MIRROR: readonly number[] = PLACES.map(([x, z]) => placeAt(x === 0 ? 0 : -x, z))

const NEXT_TO: readonly Stretch[] = PLACES.flatMap((a, i) => PLACES.flatMap((b, j): Stretch[] => (j > i && apart(a, b) < WIDE + 0.3 ? [[i, j]] : [])))

/** So many places stay empty, so many of the channels between the others are left, and so far a cairn stands off its place. */
const [GAPS, KEPT, OFF] = [0.12, 0.74, 1.2]

export function apart(a: Spot, b: Spot): number {
  const x = a[0] - b[0]
  const z = a[1] - b[1]
  return Math.sqrt(x * x + z * z)
}

function cm(metres: number): number {
  return Math.round(metres * 100) / 100
}

/** Draws cairns and channels; null when the gaps cut somebody off. No sine or cosine is used: they differ in the last digit from browser to browser. */
export function drawNet(rng: Rng): Pick<Valley, 'cairns' | 'stretches'> | null {
  const cairns = PLACES.map((place, i): Spot | null => (ALWAYS.has(i) ? place : rng.chance(GAPS) ? null : aside(place, rng)))
  const count = cairns.filter(Boolean).length
  let stretches = rng.shuffle(NEXT_TO.filter(([a, b]) => cairns[a] && cairns[b]))
  if (!whole(stretches, count)) return null
  const want = Math.round(stretches.length * KEPT)
  for (let i = stretches.length - 1; i >= 0 && stretches.length > want; i--) {
    if (stretches[i]?.[0] === START) continue
    const fewer = stretches.filter((_, k) => k !== i)
    if (whole(fewer, count)) stretches = fewer
  }
  return { cairns, stretches }
}

/**
 * One of the eight ways in which a valley that has been found can lie: the other way round or not, and every cairn
 * moved on about its place in the net by so many quarter turns. Neither changes how many stretches lie between two of them.
 */
export interface View {
  mirrored: boolean
  quarters: number
}
export const VIEWS: readonly View[] = [false, true].flatMap((mirrored) => [0, 1, 2, 3].map((quarters): View => ({ mirrored, quarters })))
export const seenFrom = (cairn: number, { mirrored }: View): number => (mirrored ? (MIRROR[cairn] ?? cairn) : cairn)

export function turnNet({ cairns, stretches }: Pick<Valley, 'cairns' | 'stretches'>, view: View): Pick<Valley, 'cairns' | 'stretches'> {
  const turned = PLACES.map((place, i): Spot | null => {
    const from = seenFrom(i, view)
    const [cairn, was] = [cairns[from], PLACES[from]]
    if (!cairn || !was) return null
    let [dx, dz] = [(cairn[0] - was[0]) * (view.mirrored ? -1 : 1), cairn[1] - was[1]]
    for (let q = 0; q < view.quarters; q++) [dx, dz] = [-dz, dx]
    return [cm(place[0] + dx), cm(place[1] + dz)]
  })
  return { cairns: turned, stretches: stretches.map(([a, b]): Stretch => [seenFrom(a, view), seenFrom(b, view)]) }
}

function aside([x, z]: Spot, rng: Rng): Spot {
  for (;;) {
    const [dx, dz] = [cm(rng.range(-OFF, OFF)), cm(rng.range(-OFF, OFF))]
    if (dx * dx + dz * dz <= OFF * OFF) return [cm(x + dx), cm(z + dz)]
  }
}

function whole(stretches: readonly Stretch[], count: number): boolean {
  const near = nextTo(stretches)
  const seen = new Set([START])
  for (const at of seen) for (const next of near[at] ?? []) seen.add(next)
  return seen.size === count
}

function nextTo(stretches: readonly Stretch[]): number[][] {
  const near = PLACES.map((): number[] => [])
  for (const [a, b] of stretches) {
    near[a]?.push(b)
    near[b]?.push(a)
  }
  return near
}

/** What walking needs to know of a valley. */
export interface Net {
  near: readonly (readonly number[])[]
  /** Stretches from one cairn to every other, counted when somebody first asks for them. */
  far: (Uint8Array | undefined)[]
}
const NOWHERE = 99
const open = new WeakMap<Valley['stretches'], Net>()

/** The net with every channel open; kept, because everything asks for it. */
export function netOf({ stretches }: Pick<Valley, 'stretches'>): Net {
  const net = open.get(stretches) ?? { near: nextTo(stretches), far: [] }
  open.set(stretches, net)
  return net
}

/** The same with a house across one of the channels. */
export const netWithout = ({ stretches }: Pick<Valley, 'stretches'>, shut: number): Net => ({ near: nextTo(stretches.filter((_, i) => i !== shut)), far: [] })

export function stretchesBetween(net: Net, from: number, to: number): number {
  const row = (net.far[from] ??= countedFrom(net.near, from))
  return row[to] ?? NOWHERE
}

function countedFrom(near: Net['near'], from: number): Uint8Array {
  const far = new Uint8Array(PLACES.length).fill(NOWHERE)
  const queue = [from]
  far[from] = 0
  for (const at of queue) {
    for (const next of near[at] ?? []) {
      if (far[next] !== NOWHERE) continue
      far[next] = (far[at] ?? 0) + 1
      queue.push(next)
    }
  }
  return far
}

/** The cairns of one shortest way, the first left out; the same one whenever it is asked for. */
export function wayTo(net: Net, from: number, to: number): number[] {
  const way: number[] = []
  for (let at = from; at !== to; ) {
    const next = (net.near[at] ?? []).find((n) => stretchesBetween(net, n, to) === stretchesBetween(net, at, to) - 1)
    if (next === undefined) return way
    way.push(next)
    at = next
  }
  return way
}

export const stretchBetween = ({ stretches }: Pick<Valley, 'stretches'>, a: number, b: number): number => stretches.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a))
