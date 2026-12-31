/**
 * Deterministic randomness.
 *
 * Every generated thing in WorkHub (terrain, parallel test forms, synthetic players)
 * comes from a seeded stream, so that any session can be replayed and re-scored.
 */

/** Mixes a string into an unsigned 32-bit seed (FNV-1a followed by an avalanche step). */
export function hashString(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

export interface Rng {
  /** Uniform in [0, 1). */
  next(): number
  /** Uniform in [min, max). */
  range(min: number, max: number): number
  /** Uniform integer in [min, max], both ends included. */
  int(min: number, max: number): number
  /** Standard normal (Marsaglia polar method), optionally scaled. */
  normal(mean?: number, sd?: number): number
  /** True with probability p. */
  chance(p: number): boolean
  pick<T>(items: readonly T[]): T
  /** Index drawn proportionally to non-negative weights. */
  weighted(weights: readonly number[]): number
  shuffle<T>(items: readonly T[]): T[]
  /** Independent child stream; adding draws to one child never disturbs another. */
  fork(label: string | number): Rng
}

/** sfc32: small, fast, passes PractRand; state is derived from the seed with splitmix32. */
export function createRng(seed: number | string): Rng {
  const root = typeof seed === 'string' ? hashString(seed) : seed >>> 0
  let s = root
  const split = (): number => {
    s = (s + 0x9e3779b9) | 0
    let t = s ^ (s >>> 16)
    t = Math.imul(t, 0x21f0aaad)
    t ^= t >>> 15
    t = Math.imul(t, 0x735a2d97)
    return (t ^ (t >>> 15)) >>> 0
  }
  let a = split()
  let b = split()
  let c = split()
  let d = 1
  let spare: number | null = null

  const next = (): number => {
    a |= 0
    b |= 0
    c |= 0
    d |= 0
    const t = (((a + b) | 0) + d) | 0
    d = (d + 1) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    c = (c + t) | 0
    return (t >>> 0) / 4294967296
  }
  for (let i = 0; i < 12; i++) next()

  const rng: Rng = {
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    normal: (mean = 0, sd = 1) => {
      if (spare !== null) {
        const v = spare
        spare = null
        return mean + sd * v
      }
      let u = 0
      let v = 0
      let q = 0
      do {
        u = next() * 2 - 1
        v = next() * 2 - 1
        q = u * u + v * v
      } while (q >= 1 || q === 0)
      const f = Math.sqrt((-2 * Math.log(q)) / q)
      spare = v * f
      return mean + sd * u * f
    },
    chance: (p) => next() < p,
    pick: <T>(items: readonly T[]): T => {
      if (items.length === 0) throw new Error('rng.pick: empty list')
      return items[Math.floor(next() * items.length)] as T
    },
    weighted: (weights) => {
      let total = 0
      for (const w of weights) total += w
      if (!(total > 0)) throw new Error('rng.weighted: weights must sum to more than zero')
      let r = next() * total
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i] as number
        if (r < 0) return i
      }
      return weights.length - 1
    },
    shuffle: <T>(items: readonly T[]): T[] => {
      const out = items.slice()
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        const tmp = out[i] as T
        out[i] = out[j] as T
        out[j] = tmp
      }
      return out
    },
    fork: (label) => createRng(hashString(`${root}:${label}`)),
  }
  return rng
}
