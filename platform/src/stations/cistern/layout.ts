/**
 * Where everything in the garden lies, for the stage and for the pilot. The road arrives from +z, the
 * garden climbs towards -z. On a terrace, z is counted from the line of its pools and +z is the front.
 */

export type Spot = readonly [x: number, z: number]

/** Half width of a terrace, and how far its floor reaches in front of the pools and behind them. */
export const HALF = 19.2
export const FRONT = 11.5
export const BACK = 10.6
/** Every terrace stands that much above the one before it. */
export const RISE = 2.1
/** From one line of pools to the next, and where the first one lies. */
const DEPTH = 22
const FIRST = 38
/** Raked sand begins this far behind the line of the pools. */
export const SAND = 4.9
/** Stairs between the terraces: middle, width, and how far they come forward. */
export const STAIRS = { x: 16, width: 3, gap: 3.2, run: 4.32 } as const
/** The broad stairs from the road. */
export const PORCH = { width: 5, gap: 5.2 } as const
/** Bars of the gates: where they rest when shut, metres per notch, how high they are carried, how high they lie, and how far behind them one stands. */
export const BAR = { z: 6.2, notch: 1.35, high: 0.96, low: 0.53, stand: 0.52 } as const
/** Two kerbs carry the bar of a gate and have a cradle for every notch: how far from the middle, how high, how far they reach beyond the last cradle. */
export const KERB = { x: 0.68, high: 0.4, beyond: 0.34 } as const
/** Yoke of the pump: where it hangs and how far it is pulled. */
export const YOKE = { z: 6.35, pull: 1.45, high: 1.04, stand: 0.52 } as const
/** Pulley posts right in front of the coping. */
export const PULLEY = { z: 4.98, high: 2.72 } as const
/** Frogs in the wall behind the sand, and the coils beside them. */
export const FROG_Z = -10.2
export const COIL = { beside: 1.62, z: -8.75 } as const
/** The beam that bars a gate stands on the paws of its frog: how far they are from the middle of the mouth, how far out from the wall, how high the beam lies across, how far from its axle one takes it, and how far before it one stands. */
export const BEAM = { side: 0.95, z: FROG_Z + 0.8, high: 0.92, hand: 0.6, stand: 0.42 } as const
/** On the far coping of every pool: the post for ropes in the middle, at its sides the young tree, the jar, or the coil that leads to other pools. */
export const RIM_Z = -4.44
export const TREE = 2.75
export const JAR = -2.75
export const RUNNER = 2.75
/** Where pipes come over the coping, from the middle of the pool: one place for each gate, and one for the pipe between two pools. */
export const NECKS: Readonly<Record<number, readonly number[]>> = { 2: [-1.35, 1.35], 3: [-1.95, -1.35, 1.35] }
export const SIPHON = 1.95
/** Trenches run from the grates to the coping; the one between two pools lies right behind them. */
export const TRENCH = { from: -8.3, to: -4.95, between: -5.55 } as const
/** Where tree and jar wait, near the diggers. */
export const HOMES = { tree: 11.9, jar: 10.6, z: -8.3 } as const
/** Where the heron and the tower stand on the next terrace, and the shade of the diggers below them. */
export const HERON = { x: 14.4, z: 8.7, size: 1.6 } as const
export const TOWER = { x: 17.2, z: 9.2, size: 1.3 } as const
export const SHADE = { x: 15.4, z: -10.4 } as const
/** Raised beds along both sides of a terrace reach from here to here. */
export const BEDS = [-3.9, 7.6] as const
/** Pools are this wide, from the middle to the coping. */
const POOL = 4.1

/** Measures of one terrace. */
export interface Lay {
  /** 0 is the practice terrace. */
  readonly k: number
  /** Its line of pools, and the height of its floor above the land. */
  readonly z: number
  readonly top: number
  /** Middle of every pool, of every gate's lane and of every pump's lane. */
  readonly pools: readonly number[]
  readonly gates: readonly number[]
  readonly pumps: readonly number[]
  /** Where one can walk between and beside the pools. */
  readonly lanes: readonly number[]
  /** Side on which stairs lead up; heron, tower and diggers are on the other. */
  readonly up: 1 | -1
}

export function layOf(k: number, pools: number, gates: number): Lay {
  return {
    k,
    z: FIRST - DEPTH * k,
    top: RISE * (k + 1),
    pools: pools === 3 ? [-11.2, 0, 11.2] : [-6.2, 6.2],
    gates: gates === 3 ? [-7.2, 0, 7.2] : [-3.6, 3.6],
    pumps: gates === 3 ? [-3.6, 3.6] : [0],
    lanes: pools === 3 ? [-16.55, -5.6, 5.6, 16.55] : [-12.2, 0, 12.2],
    up: k % 2 === 0 ? 1 : -1,
  }
}

/** Front edge of the next terrace, counted from the pools of the one below it. */
export const WALL_Z = FRONT - DEPTH

/** Where the next terrace pours over into this one: between the frogs of the gates. */
export function poursInto(lay: Lay): readonly number[] {
  return lay.gates.length === 3 ? [-3.6, 3.6] : [-7.2, 0, 7.2]
}

/** The deck on top with the great sluice: its middle, how far it reaches, and where frog and rope are, counted from that middle. */
export const CROWN = { z: FIRST - DEPTH * 3 + WALL_Z - 8, top: RISE * 5, front: 8, back: 6, frog: -3.4, rope: 3.7 } as const
/** The post beside the great frog that leads its rope up to the brow. */
export const MASTHEAD = { z: -1.5, high: 3.7 } as const

/** Way on foot between two points of a terrace, around its pools. */
export function around(lay: Lay, from: Spot, to: Spot): Spot[] {
  const side = (z: number): number => (z > POOL ? 1 : z < -POOL ? -1 : 0)
  const [a, b] = [side(from[1]), side(to[1])]
  if (a === b || a === 0 || b === 0) return [to]
  const detour = (lane: number): number => Math.abs(lane - from[0]) + Math.abs(lane - to[0])
  const lane = lay.lanes.reduce((best, x) => (detour(x) < detour(best) ? x : best))
  return [[lane, a * 5.5], [lane, b * 5.5], to]
}

/** Up the stairs that begin on a terrace: foot, last step, and a pace onto the next floor. Counted from its own line of pools. */
export function upstairs(lay: Lay): Spot[] {
  const x = STAIRS.x * lay.up
  return [[x, -5.2], [x, WALL_Z + 0.2], [x, WALL_Z - 2]]
}

/** Names the hands know things by, on the k-th terrace. */
export const ID = {
  gate: (k: number, j: number) => `t${k}.gate${j}`,
  pump: (k: number, i: number) => `t${k}.pump${i}`,
  beam: (k: number, j: number) => `t${k}.beam${j}`,
  coil: (k: number, j: number) => `t${k}.coil${j}`,
  post: (k: number, o: number) => `t${k}.post${o}`,
  runner: (k: number, o: number) => `t${k}.runner${o}`,
  item: (k: number, what: 'tree' | 'jar') => `t${k}.${what}`,
  home: (k: number, what: 'tree' | 'jar') => `t${k}.${what}.home`,
  spot: (k: number, what: 'tree' | 'jar', o: number) => `t${k}.${what}${o}`,
  foreman: 'cistern.foreman',
  great: 'cistern.great',
} as const
