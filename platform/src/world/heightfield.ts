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

/** A worn track: dunes are lower along it. */
export interface Track {
  points: ReadonlyArray<readonly [number, number]>
  width: number
}

export interface LandPlan {
  seed: number
  /** Playable radius in metres. */
  radius: number
  clearings: readonly Clearing[]
  tracks: readonly Track[]
}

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

/** 1 on the track, 0 away from it. */
export function trackMask(plan: LandPlan, x: number, z: number): number {
  let best = 0
  for (const track of plan.tracks) {
    for (let i = 1; i < track.points.length; i++) {
      const a = track.points[i - 1] as readonly [number, number]
      const b = track.points[i] as readonly [number, number]
      const reach = track.width * 5
      if (Math.min(a[0], b[0]) - reach > x || Math.max(a[0], b[0]) + reach < x) continue
      if (Math.min(a[1], b[1]) - reach > z || Math.max(a[1], b[1]) + reach < z) continue
      const d = segmentDistance(x, z, a[0], a[1], b[0], b[1])
      const m = 1 - smoothstep(track.width, reach, d)
      if (m > best) best = m
    }
  }
  return best
}

/** Untouched desert, before anybody levelled anything. */
export function wildHeight(plan: LandPlan, x: number, z: number): number {
  const { seed, radius } = plan
  const d = Math.hypot(x, z)
  const swell = fbm2(x / 780, z / 780, seed + 11, 2) * 16
  const big = duneField(x, z, seed + 20, 172, 120)
  const small = duneField(x + 300, z - 120, seed + 40, 47, 30)
  const region = smoothstep(-0.55, 0.5, noise2(x / 520, z / 520, seed + 60))
  const calm = smoothstep(40, 190, d)
  const rim = smoothstep(radius * 0.96, radius * 1.5, d)
  const amp = lerp(9, 27, region) * lerp(0.2, 1, calm) * lerp(1, 1.9, rim)
  return swell * lerp(0.35, 1, calm) + big * amp + small * lerp(0.7, 2.4, region) * (0.35 + 0.65 * (1 - big)) + rim * 26
}

/** The finished ground: wild desert eased along tracks and levelled in clearings. */
export function landHeight(plan: LandPlan, x: number, z: number, clearingHeights: readonly number[], road = trackMask(plan, x, z)): number {
  let h = wildHeight(plan, x, z)
  if (road > 0) {
    const gentle = fbm2(x / 780, z / 780, plan.seed + 11, 2) * 16 * lerp(0.35, 1, smoothstep(40, 190, Math.hypot(x, z))) + 2.2
    h = lerp(h, lerp(h, gentle, 0.78), road)
  }
  for (let i = 0; i < plan.clearings.length; i++) {
    const c = plan.clearings[i] as Clearing
    const reach = c.radius + c.falloff
    const dx = x - c.x
    const dz = z - c.z
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue
    const m = 1 - smoothstep(c.radius, reach, Math.hypot(dx, dz))
    if (m > 0) h = lerp(h, clearingHeights[i] as number, m)
  }
  return h
}

/** Heights the clearings settle at: the calm part of the natural ground plus their lift. */
export function clearingLevels(plan: LandPlan): number[] {
  return plan.clearings.map((c) => {
    let sum = 0
    let n = 0
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2
      sum += wildHeight(plan, c.x + Math.cos(ang) * c.radius * 0.7, c.z + Math.sin(ang) * c.radius * 0.7)
      n++
    }
    return sum / n + (c.lift ?? 0)
  })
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
      if (Math.min(a[1], b[1]) - width * 5 <= hi && Math.max(a[1], b[1]) + width * 5 >= lo) tracks.push({ points: [a, b], width })
    }
  }
  const clearings: Clearing[] = []
  const kept: number[] = []
  plan.clearings.forEach((c, i) => {
    const reach = c.radius + c.falloff
    if (c.z - reach > hi || c.z + reach < lo) return
    clearings.push(c)
    kept.push(levels[i] as number)
  })
  return { plan: { ...plan, tracks, clearings }, levels: kept }
}

/** Evaluates rows [from, to) of a square grid. `mask`, if given, receives where the tracks run. */
export function bakeRows(plan: LandPlan, size: number, cell: number, from: number, to: number, mask?: Float32Array, levels: readonly number[] = clearingLevels(plan)): Float32Array {
  const origin = -((size - 1) * cell) / 2
  const near = within(plan, levels, origin + from * cell, origin + (to - 1) * cell)
  const out = new Float32Array((to - from) * size)
  for (let j = from; j < to; j++) {
    const z = origin + j * cell
    for (let i = 0; i < size; i++) {
      const x = origin + i * cell
      const at = (j - from) * size + i
      const road = trackMask(near.plan, x, z)
      if (mask) mask[at] = road
      out[at] = landHeight(near.plan, x, z, near.levels, road)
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
