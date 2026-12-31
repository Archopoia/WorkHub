import { createRng, type Rng } from '@/core/rng'
import { ARMS, armId, LAND, SPOTS, way, type Spot } from '@/world/land'
import { noise2 } from '@/world/noise'
import { Ground } from './ball'
import { HUB_THINGS } from './draw/hub'
import type { PlantKind } from './draw/plants'
import { traceDunes } from './dunes'
import { directionOf, HUB, LANDMARKS, openness } from './map'

/** Points of the ground by their numbers. */
export type Trail = readonly number[]

/** A dune as `traceDunes` found it, with its points on the ball. */
export interface DuneLines {
  crest: Trail
  foot: Trail
  /** Start, belly and end of each stroke, and which piece of the crest it hangs from. */
  slides: ReadonlyArray<readonly [number, number, number, number]>
  swells: Trail[]
  direction: number
}

/** A stretch of the river. Its points carry a level: how many open jobs run along there. */
export interface Strand {
  id: string
  from: string
  to: string
  direction: number
  /** Number of its first point in the row of levels. */
  first: number
  bed: Trail
  /** Points `BANK` metres to both sides, a little more or less, so that nothing grows with a ruler. */
  left: Trail
  right: Trail
  /** The middle of the bed in even steps of `STITCH` metres. */
  thread: Trail
  /** Whether water runs from the first point to the last. It always runs down to the hub. */
  falls: boolean
}

/** A spot with a ring around it, `BANK` metres wide. */
export interface Round {
  spot: Spot
  direction: number
  at: number
  ring: Trail
  /** The points of the river that end here, by their place in the row of levels. */
  mouths: number[]
}

/** Something that grows once the river next to it carries enough. */
interface Sprout {
  at: number
  kind: PlantKind
  direction: number
  shape: number
  /** The point of the river it drinks from, and the level at which it is there. */
  level: number
  needs: number
  size: number
}

/** A flat patch of another colour. */
interface Patch {
  direction: number
  edge: Trail
  /** 0 for the wide one, 1 for the smaller one inside. */
  inner: number
}

/** Everything of the land that never changes, as points on the ball. */
export interface Scene {
  ground: Ground
  dunes: DuneLines[]
  strands: Strand[]
  rounds: Round[]
  sprouts: Sprout[]
  patches: Patch[]
  /** Short ripples and pebbles in the open. */
  ripples: Trail[]
  pebbles: Trail
  landmarks: Trail
  /** Where the towers and the gate of the hub stand. */
  towers: Trail
  /** The round square at the hub: rim, eight petals in two halves each, and the basin in the middle. */
  plaza: { rim: Trail; petals: ReadonlyArray<readonly [light: Trail, dark: Trail]>; inner: Trail; basin: Trail; middle: number }
  /** The points of all stretches of the river, in the order of a row of levels. */
  beds: Trail
  /** How many numbers a row of levels has. */
  levels: number
}

/** Metres from the middle of the river at which the points of its banks are kept. Whatever is narrower or wider is measured with them. */
export const BANK = 50

/** Metres from one point of a thread to the next: as long as one stroke of the broken line in a dry bed. */
const STITCH = 7.75

/** The furthest dune, metres. With the hub pushed as far away as it goes, the rim of the ball lies just beyond. */
const EDGE = 1450

/** Metres of green on each side of a river that carries so many jobs. The first one makes the great difference. */
export function greenAt(level: number): number {
  return level <= 0 ? 0 : 20 * level ** 0.32 * Math.min(1, level)
}

/** The least number of jobs that turns the ground green so many metres from the river. */
export function levelFor(metres: number): number {
  return metres <= 20 ? metres / 20 : (metres / 20) ** (1 / 0.32)
}

/** Works out the whole land. Takes about a tenth of a second, so it is done once and kept. */
export function buildScene(): Scene {
  const rng = createRng('the land from above')
  const ground = new Ground()
  const open = openness(EDGE)
  const point = ([x, z, up = 0]: readonly [number, number, number?]): number => ground.add(x, z, up)
  const dunes = traceDunes(LAND, EDGE, open).map(({ crest, foot, slides, swells }): DuneLines => {
    const middle = crest[crest.length >> 1] ?? [0, 0, 0]
    return { crest: crest.map(point), foot: foot.map(point), slides: slides.map(([a, b, c, on]) => [point(a), point(b), point(c), on]), swells: swells.map((s) => s.map(point)), direction: directionOf(middle[0], middle[1]) }
  })
  const downhill = new Map(SPOTS.map(({ id }) => [id, id === 'hub' ? 0 : way('hub', id).length]))
  let levels = 0
  const mouths = new Map<string, number[]>(SPOTS.map((s) => [s.id, []]))
  const strands = ARMS.map((arm): Strand => {
    const first = levels
    levels += arm.points.length
    mouths.get(arm.from)?.push(first)
    mouths.get(arm.to)?.push(levels - 1)
    const sides = arm.points.map(([x, z], i) => {
      const [ax, az] = arm.points[i - 1] ?? [x, z]
      const [bx, bz] = arm.points[i + 1] ?? [x, z]
      const long = Math.hypot(bx - ax, bz - az) || 1
      const [nx, nz] = [(-(bz - az) / long) * BANK, ((bx - ax) / long) * BANK]
      const [l, r] = [1 + 0.42 * noise2(x / 31, z / 31, 5), 1 + 0.42 * noise2(x / 31, z / 31, 17)]
      return [point([x - nx * l, z - nz * l]), point([x + nx * r, z + nz * r])] as const
    })
    const [mx, mz] = arm.points[arm.points.length >> 1] ?? [0, 0]
    return {
      id: armId(arm), from: arm.from, to: arm.to, direction: directionOf(mx, mz), first,
      bed: arm.points.map(point), left: sides.map((s) => s[0]), right: sides.map((s) => s[1]),
      thread: evenly(arm.points).map(point), falls: (downhill.get(arm.from) ?? 0) > (downhill.get(arm.to) ?? 0),
    }
  })
  const circle = (x: number, z: number, radius: number, steps: number, rough = 0, seed = 0): Trail =>
    Array.from({ length: steps }, (_, i) => {
      const a = (i / steps) * Math.PI * 2
      const r = radius * (1 + rough * noise2(Math.sin(a) * 1.3 + seed, Math.cos(a) * 1.3 + seed, 23))
      return point([x + Math.sin(a) * r, z - Math.cos(a) * r])
    })
  const rounds = SPOTS.map((spot): Round => ({ spot, direction: directionOf(spot.x, spot.z), at: point([spot.x, spot.z]), ring: circle(spot.x, spot.z, BANK, spot.kind === 'fork' ? 7 : 12, 0.3, spot.x), mouths: mouths.get(spot.id) ?? [] }))
  const petal = (i: number, side: 1 | -1): Trail => {
    const a = (i * Math.PI) / 4
    const at = (r: number, turn: number): number => point([Math.sin(a + turn) * r, -Math.cos(a + turn) * r])
    return [at(19, 0), at(36, side * 0.3), at(50, side * 0.27), at(66, 0)]
  }
  return {
    ground,
    dunes,
    strands,
    rounds,
    sprouts: sprouts(rng.fork('plants'), point),
    patches: patches(point),
    ...litter(rng.fork('litter'), open, point),
    landmarks: LANDMARKS.map((l) => point([l.x, l.z])),
    towers: HUB_THINGS.map(({ bearing, far }) => point([Math.sin((bearing * Math.PI) / 180) * far, -Math.cos((bearing * Math.PI) / 180) * far])),
    plaza: { rim: circle(0, 0, HUB.reach, 40), petals: Array.from({ length: 8 }, (_, i) => [petal(i, -1), petal(i, 1)] as const), inner: circle(0, 0, 70, 40), basin: circle(0, 0, 13, 16), middle: point([0, 0]) },
    beds: strands.flatMap((s) => s.bed),
    levels,
  }
}

/** Points in even steps on the line that swings through others, as `Paper.swing` draws it. */
function evenly(points: ReadonlyArray<readonly [number, number]>): Array<readonly [number, number]> {
  const last = points.length - 1
  const at = (k: number): readonly [number, number] => points[k] ?? [0, 0]
  const middle = (k: number): readonly [number, number] => [(at(k)[0] + at(k + 1)[0]) / 2, (at(k)[1] + at(k + 1)[1]) / 2]
  const dense: Array<readonly [number, number]> = [at(0)]
  for (let k = 1; k < last; k++) {
    const [[ax, az], [bx, bz], [cx, cz]] = [k === 1 ? at(0) : middle(k - 1), at(k), middle(k)]
    for (let i = 1; i <= 8; i++) {
      const [t, u] = [i / 8, 1 - i / 8]
      dense.push([u * u * ax + 2 * u * t * bx + t * t * cx, u * u * az + 2 * u * t * bz + t * t * cz])
    }
  }
  dense.push(at(last))
  const out: Array<readonly [number, number]> = [at(0)]
  let left = STITCH
  for (const [k, [bx, bz]] of dense.entries()) {
    const [ax, az] = dense[k - 1] ?? [bx, bz]
    const long = Math.hypot(bx - ax, bz - az)
    for (; left < long; left += STITCH) out.push([ax + ((bx - ax) * left) / long, az + ((bz - az) * left) / long])
    left -= long
  }
  return out
}

/** Plants come in three shapes, each in a size of its own, so that few pictures of them have to be kept. */
const SIZES = [1.05, 1.25, 1.45]

/** Trees that stand closer together than that to any water would hide it: from above, so much of the ground disappears behind them. */
const CLEAR = 36

type Set = (foot: readonly [number, number, number?]) => number

/** What grows along the river. The further from the water, the more jobs it takes. */
function sprouts(rng: Rng, point: Set): Sprout[] {
  const out: Sprout[] = []
  const stretches = ARMS.flatMap(({ points }) => points.slice(1).map((b, i) => [points[i] ?? b, b] as const))
  const toWater = (x: number, z: number): number => Math.min(...stretches.map(([[ax, az], [bx, bz]]) => {
    const [dx, dz] = [bx - ax, bz - az]
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(x - ax - dx * t, z - az - dz * t)
  }))
  let first = 0
  for (const { points } of ARMS) {
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1] ?? [0, 0], points[i] ?? [0, 0]]
      const long = Math.hypot(bx - ax, bz - az) || 1
      for (let n = Math.floor(long / 9.5 + rng.next()); n > 0; n--) {
        const t = rng.next()
        // Most of it stands close to the water.
        const away = 6 + 56 * rng.next() ** 1.6
        const side = rng.chance(0.5) ? 1 : -1
        const [x, z] = [ax + (bx - ax) * t - ((bz - az) / long) * away * side, az + (bz - az) * t + ((bx - ax) / long) * away * side]
        const kind = kindAt(rng, away)
        const shape = rng.int(0, kind === 'grove' ? 3 : 2)
        // Where people live there is room, and nothing stands in front of the gate of the hub.
        if (SPOTS.some((s) => s.kind !== 'fork' && Math.hypot(s.x - x, s.z - z) < (s.kind === 'hub' ? 122 : s.room * (s.kind === 'spring' ? 1.1 : 0.85)))) continue
        // What is closer to another stretch would have to drink from that one.
        if (toWater(x, z) < (kind === 'grove' ? CLEAR : away * 0.8)) continue
        out.push({ at: point([x, z]), kind, direction: directionOf(x, z), shape, level: first + i - (t < 0.5 ? 1 : 0), needs: levelFor(away + 4) * rng.range(1, 1.3), size: kind === 'grove' ? 1.25 : (SIZES[shape] ?? 1.25) })
      }
    }
    first += points.length
  }
  return out
}

function kindAt(rng: Rng, away: number): PlantKind {
  const dice = rng.next()
  if (away < 13) return dice < 0.36 ? 'reeds' : dice < 0.62 ? 'bush' : dice < 0.8 ? 'blooms' : 'palm'
  if (away < 25) return dice < 0.4 ? 'palm' : dice < 0.62 ? 'umbrella' : dice < 0.76 ? 'bottle' : dice < 0.92 ? 'bush' : 'blooms'
  if (away < CLEAR) return dice < 0.6 ? 'bush' : 'blooms'
  return 'grove'
}

/** Each direction has ground of its own colour, in wide flat patches with a smaller one inside. */
function patches(point: Set): Patch[] {
  return LANDMARKS.flatMap((l, direction) => {
    const bearing = Math.atan2(l.x, -l.z)
    return [0, 1].map((inner): Patch => {
      const [middle, deep, wide] = inner ? [600, 150, 0.17] : [610, 320, 0.36]
      return {
        direction,
        inner,
        edge: Array.from({ length: 40 }, (_, i) => {
          const a = (i / 40) * Math.PI * 2
          const rough = 1 + 0.5 * noise2(Math.sin(a) * 1.1 + direction * 7, Math.cos(a) * 1.1, 41 + inner) + 0.14 * noise2(Math.sin(a) * 3.2, Math.cos(a) * 3.2 + direction * 5, 43)
          const far = middle + Math.cos(a) * deep * rough
          const turn = bearing + Math.sin(a) * wide * rough
          return point([Math.sin(turn) * far, -Math.cos(turn) * far])
        }),
      }
    })
  })
}

/** Small marks in the open: they come in drifts, and most of the desert has none. */
function litter(rng: Rng, open: (x: number, z: number) => number, point: Set): Pick<Scene, 'ripples' | 'pebbles'> {
  const ripples: Trail[] = []
  const pebbles: number[] = []
  for (let n = 0; n < 130; n++) {
    const [a, r] = [rng.range(0, Math.PI * 2), EDGE * 0.8 * Math.sqrt(rng.next())]
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r]
    if (open(x, z) < 0.5) continue
    if (n % 3 === 0) {
      for (let k = rng.int(3, 7); k > 0; k--) pebbles.push(point([x + rng.normal(0, 16), z + rng.normal(0, 9)]))
      continue
    }
    for (let k = rng.int(2, 4); k > 0; k--) {
      const [dx, dz, long] = [k * 11 + rng.range(-3, 3), rng.range(-14, 14), rng.range(9, 20)]
      const at = (along: number, bow: number): number => point([x + dx * 0.86 - (dz + along) * 0.51 + bow, z + dx * 0.51 + (dz + along) * 0.86 + bow])
      ripples.push([at(-long, 0), at(0, 5), at(long, 0)])
    }
  }
  return { ripples, pebbles }
}
