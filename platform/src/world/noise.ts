/** Small, allocation-free value/gradient noise used to sculpt the desert. */

function hash2(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

const GRAD = new Float64Array(32)
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2 + 0.13
  GRAD[i * 2] = Math.cos(a)
  GRAD[i * 2 + 1] = Math.sin(a)
}

function corner(ix: number, iz: number, fx: number, fz: number, seed: number): number {
  const g = (hash2(ix, iz, seed) & 15) * 2
  return (GRAD[g] as number) * fx + (GRAD[g + 1] as number) * fz
}

/** Gradient noise, roughly in [-1, 1], C2 continuous. */
export function noise2(x: number, z: number, seed: number): number {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
  const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
  const a = corner(ix, iz, fx, fz, seed)
  const b = corner(ix + 1, iz, fx - 1, fz, seed)
  const c = corner(ix, iz + 1, fx, fz - 1, seed)
  const d = corner(ix + 1, iz + 1, fx - 1, fz - 1, seed)
  return (a + u * (b - a) + v * (c + u * (d - c) - (a + u * (b - a)))) * 1.55
}

/** Hash noise per cell in [0, 1). */
export function cell2(ix: number, iz: number, seed: number): number {
  return hash2(ix, iz, seed) / 4294967296
}

/** Fractal sum of gradient noise, roughly in [-1, 1]. */
export function fbm2(x: number, z: number, seed: number, octaves: number, gain = 0.5, lacunarity = 2.03): number {
  let amp = 1
  let sum = 0
  let norm = 0
  let px = x
  let pz = z
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(px, pz, seed + i * 101)
    norm += amp
    amp *= gain
    px = px * lacunarity + 17.3
    pz = pz * lacunarity - 9.1
  }
  return sum / norm
}

export function smoothstep(lo: number, hi: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x
}
