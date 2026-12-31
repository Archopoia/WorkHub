import { clamp, fbm2, lerp, noise2, smoothstep } from './noise'

/** A place where dunes yield so people can build, gather or walk. */
export interface Clearing {
  x: number
  z: number
  /** Fully level inside this radius. */
  radius: number
  /** Metres over which the ground returns to dunes. */
  falloff: number
  /** Raise (or sink) relative to the natural height of its centre. */
  lift?: number
}

/** A dry river bed: sunk a little below level banks, whatever dunes it has to cut through. */
export interface Track {
  points: ReadonlyArray<readonly [number, number]>
  /** Half the width of its floor, metres. */
  width: number
}

/** Cross-section of a river bed, metres. */
export const BED = {
  /** How far the floor lies below the banks. */
  deep: 0.95,
  /** Width of the slope from the floor up to the bank. */
  slope: 2,
  /** Level ground on both sides, for walking and riding beside the water. */
  bank: 9,
} as const

/** Metres from the edge of the floor to where the mask of the beds, which says how close one is to them, has fallen from 1 to 0. */
const SHORE = 3.4

/** How steeply sand rises from level ground, as a gradient. A little less than dry sand can hold. */
const REPOSE = 0.5

export interface LandPlan {
  seed: number
  /** Playable radius in metres. */
  radius: number
  clearings: readonly Clearing[]
  tracks: readonly Track[]
}

/** Height of the long waves of the ground, metres, and how much it falls for every metre away from the hub. */
const SWELL = 10
const FALL = 0.012
const WIND_X = 0.86
const WIND_Z = 0.51

/** Transverse dune: long climb, sharp crest, short slip face. */
function duneProfile(t: number): number {
  const crest = 0.74
  if (t < crest) {
    const u = t / crest
    return u * u * (2.2 - 1.2 * u)
  }
  const u = (t - crest) / (1 - crest)
  const f = 1 - u
  return f * f * (1.55 - 0.55 * f)
}

function duneField(x: number, z: number, seed: number, wavelength: number, warp: number): number {
  const wx = noise2(x / (wavelength * 2.6), z / (wavelength * 2.6), seed + 1) * warp
  const wz = noise2(x / (wavelength * 2.6) + 40, z / (wavelength * 2.6), seed + 2) * warp
  const px = x + wx
  const pz = z + wz
  const s = (px * WIND_X + pz * WIND_Z) / wavelength
  const c = (pz * WIND_X - px * WIND_Z) / wavelength
  const cell = Math.floor(s)
  const t = s - cell
  const strength = smoothstep(-0.75, 0.45, noise2(c * 0.55 + cell * 5.17, cell * 3.31 + 0.5, seed + 3))
  return duneProfile(t) * strength
}

function segmentDistance(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax
  const dz = bz - az
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t))
}

/** Beyond this distance from its bank a bed leaves the highest dune alone, metres. */
const TOUCHES = 62

/** Metres from the edge of the floor of the nearest river bed; 0 on the floor, TOUCHES when none is near. */
export function bedDistance(plan: LandPlan, x: number, z: number): number {
  let best = TOUCHES
  for (const { points, width } of plan.tracks) {
    const reach = width + best
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1] as readonly [number, number]
      const b = points[i] as readonly [number, number]
      if (Math.min(a[0], b[0]) - reach > x || Math.max(a[0], b[0]) + reach < x) continue
      if (Math.min(a[1], b[1]) - reach > z || Math.max(a[1], b[1]) + reach < z) continue
      const d = segmentDistance(x, z, a[0], a[1], b[0], b[1]) - width
      if (d < best) best = d
    }
  }
  return Math.max(0, best)
}

/**
 * The ground under the dunes. It falls away gently from the hub in every direction, because water
 * has to find its way out along any of the eight; dunes only ever lie on top of it.
 */
export function calmHeight({ seed, radius }: LandPlan, x: number, z: number): number {
  const d = Math.hypot(x, z)
  const swell = fbm2(x / 780, z / 780, seed + 11, 2) * SWELL
  return swell * lerp(0.3, 1, smoothstep(40, 190, d)) - d * FALL + smoothstep(radius * 0.96, radius * 1.5, d) * 26
}

/** Height of the dunes nobody has touched yet, above the calm ground. */
function duneHeight({ seed, radius }: LandPlan, x: number, z: number): number {
  const d = Math.hypot(x, z)
  const big = duneField(x, z, seed + 20, 172, 120)
  const small = duneField(x + 300, z - 120, seed + 40, 47, 30)
  const region = smoothstep(-0.55, 0.5, noise2(x / 520, z / 520, seed + 60))
  const amp = lerp(9, 27, region) * lerp(0.2, 1, smoothstep(40, 190, d)) * lerp(1, 1.9, smoothstep(radius * 0.96, radius * 1.5, d))
  return big * amp + small * lerp(0.7, 2.4, region) * (0.35 + 0.65 * (1 - big))
}

/** The desert before anybody levelled anything. */
export function wildHeight(plan: LandPlan, x: number, z: number): number {
  return calmHeight(plan, x, z) + duneHeight(plan, x, z)
}

/** The lower of two heights, with the crease between them rounded off. Nothing is taken from ground at 0. */
function lower(a: number, b: number): number {
  if (b === Infinity) return a
  const k = Math.min(1.6, b)
  const h = k > 0 ? Math.max(0, k - Math.abs(a - b)) / k : 0
  return Math.max(0, Math.min(a, b) - (h * h * k) / 4)
}

/** The finished ground: dunes that yield to every clearing and every river bed. `bed` is the distance from the nearest one. */
export function landHeight(plan: LandPlan, x: number, z: number, levels: readonly number[], bed = bedDistance(plan, x, z)): number {
  let ground = calmHeight(plan, x, z)
  /** How high the sand may lie here, and how much of it is left at the edge of a clearing. */
  let most = bed < TOUCHES ? Math.max(0, bed - BED.slope - BED.bank) * REPOSE : Infinity
  let left = 1
  for (let i = 0; i < plan.clearings.length; i++) {
    const { x: cx, z: cz, radius, falloff } = plan.clearings[i] as Clearing
    const reach = radius + Math.max(falloff, TOUCHES)
    const dx = x - cx
    const dz = z - cz
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue
    const out = Math.max(0, Math.hypot(dx, dz) - radius)
    const m = 1 - smoothstep(0, falloff, out)
    ground = lerp(ground, levels[i] as number, m)
    left *= 1 - m
    most = Math.min(most, out * REPOSE)
  }
  if (bed < BED.slope) ground -= BED.deep * (1 - smoothstep(0, BED.slope, bed))
  return most > 0 ? ground + lower(duneHeight(plan, x, z) * left, most) : ground
}

/** Between neighbouring places the ground never climbs more than this, as a gradient: water has to get from one to the other. */
const EASY = 0.03

/** Heights the clearings settle at: the calm ground under them plus their lift, evened out between neighbours. */
export function clearingLevels(plan: LandPlan): number[] {
  const { clearings } = plan
  const levels = clearings.map((c) => {
    let sum = 0
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2
      sum += calmHeight(plan, c.x + Math.cos(ang) * c.radius * 0.7, c.z + Math.sin(ang) * c.radius * 0.7)
    }
    return sum / 8
  })
  for (let pass = 0; pass < 40; pass++) {
    clearings.forEach((a, i) => {
      for (let j = 0; j < i; j++) {
        const b = clearings[j] as Clearing
        const gap = Math.hypot(a.x - b.x, a.z - b.z) - a.radius - b.radius
        if (gap > 120) continue
        const climb = (levels[i] as number) - (levels[j] as number)
        const much = Math.abs(climb) - Math.max(0, gap) * EASY
        if (much <= 0) continue
        levels[i] = (levels[i] as number) - (Math.sign(climb) * much) / 2
        levels[j] = (levels[j] as number) + (Math.sign(climb) * much) / 2
      }
    })
  }
  return levels.map((level, i) => level + (clearings[i]?.lift ?? 0))
}

export interface BakedLand {
  /** Samples per side. */
  size: number
  /** Metres between samples. */
  cell: number
  /** World coordinate of sample 0 on both axes. */
  origin: number
  heights: Float32Array
}

/** What of a plan can touch a band of ground. Most of it cannot, and asking every cell about it takes most of the time. */
function within(plan: LandPlan, levels: readonly number[], lo: number, hi: number): { plan: LandPlan; levels: number[] } {
  const tracks: Track[] = []
  for (const { points, width } of plan.tracks) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1] as readonly [number, number]
      const b = points[i] as readonly [number, number]
      if (Math.min(a[1], b[1]) - width - TOUCHES <= hi && Math.max(a[1], b[1]) + width + TOUCHES >= lo) tracks.push({ points: [a, b], width })
    }
  }
  const clearings: Clearing[] = []
  const kept: number[] = []
  plan.clearings.forEach((c, i) => {
    const reach = c.radius + Math.max(c.falloff, TOUCHES)
    if (c.z - reach > hi || c.z + reach < lo) return
    clearings.push(c)
    kept.push(levels[i] as number)
  })
  return { plan: { ...plan, tracks, clearings }, levels: kept }
}

/** Evaluates rows [from, to) of a square grid. `mask`, if given, receives where the river beds run: 1 on the floor, 0 up on the bank. */
export function bakeRows(plan: LandPlan, size: number, cell: number, from: number, to: number, mask?: Float32Array, levels: readonly number[] = clearingLevels(plan)): Float32Array {
  const origin = -((size - 1) * cell) / 2
  const near = within(plan, levels, origin + from * cell, origin + (to - 1) * cell)
  const out = new Float32Array((to - from) * size)
  for (let j = from; j < to; j++) {
    const z = origin + j * cell
    for (let i = 0; i < size; i++) {
      const x = origin + i * cell
      const at = (j - from) * size + i
      const bed = bedDistance(near.plan, x, z)
      if (mask) mask[at] = 1 - smoothstep(0, SHORE, bed)
      out[at] = landHeight(near.plan, x, z, near.levels, bed)
    }
  }
  return out
}

/** Bilinear height with clamping at the border. */
export function sampleBaked(land: BakedLand, x: number, z: number): number {
  const max = land.size - 1.001
  const fx = clamp((x - land.origin) / land.cell, 0, max)
  const fz = clamp((z - land.origin) / land.cell, 0, max)
  const ix = fx | 0
  const iz = fz | 0
  const tx = fx - ix
  const tz = fz - iz
  const k = iz * land.size + ix
  const h = land.heights
  const a = h[k] as number
  const b = h[k + 1] as number
  const c = h[k + land.size] as number
  const d = h[k + land.size + 1] as number
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz
}
