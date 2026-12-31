/** A belief about many hidden quantities at once: a mean and a covariance. */
export interface Belief {
  readonly size: number
  readonly mean: Float64Array
  /** Row-major, symmetric. */
  readonly cov: Float64Array
}

export function makeBelief(size: number): Belief {
  return { size, mean: new Float64Array(size), cov: new Float64Array(size * size) }
}

export function copyBelief(b: Belief): Belief {
  return { size: b.size, mean: b.mean.slice(), cov: b.cov.slice() }
}

/** A direction in the hidden space: which quantities matter, and how much. */
export type Direction = ReadonlyArray<readonly [index: number, weight: number]>

/** Mean and variance of a weighted sum of the hidden quantities. */
export function project(b: Belief, along: Direction): { mean: number; variance: number } {
  let mean = 0
  let variance = 0
  for (const [i, wi] of along) {
    mean += wi * (b.mean[i] as number)
    for (const [j, wj] of along) variance += wi * wj * (b.cov[i * b.size + j] as number)
  }
  return { mean, variance: Math.max(variance, 0) }
}

export interface Moments {
  mean: number
  variance: number
  /** Log of the probability the belief gave to what was seen. */
  logEvidence: number
}

const GRID = 193
const REACH = 6

/** Mean and variance of a normal(mean, variance) variable after seeing a likelihood, by quadrature. */
export function posteriorMoments(mean: number, variance: number, logLikelihood: (u: number) => number): Moments {
  const sd = Math.sqrt(variance)
  let lo = mean - REACH * sd
  let hi = mean + REACH * sd
  let out: Moments = { mean, variance, logEvidence: 0 }
  // A second pass zooms in on where the mass is, so sharp evidence stays accurate.
  for (let pass = 0; pass < 2; pass++) {
    const step = (hi - lo) / (GRID - 1)
    const logs = new Float64Array(GRID)
    let top = Number.NEGATIVE_INFINITY
    for (let i = 0; i < GRID; i++) {
      const u = lo + i * step
      const z = (u - mean) / sd
      const l = logLikelihood(u) - 0.5 * z * z
      logs[i] = l
      if (l > top) top = l
    }
    let s0 = 0
    let s1 = 0
    let s2 = 0
    for (let i = 0; i < GRID; i++) {
      const w = Math.exp((logs[i] as number) - top) * (i === 0 || i === GRID - 1 ? 0.5 : 1)
      const u = lo + i * step
      s0 += w
      s1 += w * u
      s2 += w * u * u
    }
    const m = s1 / s0
    out = { mean: m, variance: Math.max(s2 / s0 - m * m, 1e-9), logEvidence: top + Math.log((s0 * step) / (sd * Math.sqrt(2 * Math.PI))) }
    const reach = REACH * Math.sqrt(out.variance)
    lo = m - reach
    hi = m + reach
  }
  return out
}

/**
 * Updates the belief with evidence about one weighted sum of the hidden quantities.
 * Only that sum is touched by the evidence; everything correlated with it follows.
 */
export function learn(b: Belief, along: Direction, logLikelihood: (u: number) => number): Moments {
  const { mean, variance } = project(b, along)
  if (variance < 1e-12) return { mean, variance, logEvidence: logLikelihood(mean) }
  const after = posteriorMoments(mean, variance, logLikelihood)
  const n = b.size
  const gain = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let c = 0
    for (const [j, w] of along) c += w * (b.cov[i * n + j] as number)
    gain[i] = c / variance
  }
  const shift = after.mean - mean
  const shrink = variance - after.variance
  for (let i = 0; i < n; i++) {
    const gi = gain[i] as number
    b.mean[i] = (b.mean[i] as number) + gi * shift
    for (let j = 0; j < n; j++) b.cov[i * n + j] = (b.cov[i * n + j] as number) - gi * (gain[j] as number) * shrink
  }
  return after
}

/** Forgets one quantity and starts it afresh, independent of everything else. */
export function renew(b: Belief, index: number, mean: number, variance: number): void {
  const n = b.size
  for (let j = 0; j < n; j++) {
    b.cov[index * n + j] = 0
    b.cov[j * n + index] = 0
  }
  b.mean[index] = mean
  b.cov[index * n + index] = variance
}

/** Standard normal distribution function (Zelen and Severo; error below 1e-7). */
export function phi(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const tail = 0.3989422804014327 * Math.exp(-0.5 * z * z) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return z >= 0 ? 1 - tail : tail
}

export function logistic(x: number): number {
  return x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x))
}

/** Lower-triangular factor of a covariance; throws when the matrix is not a covariance. */
export function cholesky(a: Float64Array, n: number): Float64Array {
  const l = new Float64Array(n * n)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = a[i * n + j] as number
      for (let k = 0; k < j; k++) s -= (l[i * n + k] as number) * (l[j * n + k] as number)
      if (i === j) {
        if (s <= 0) throw new Error(`not positive definite at ${i}`)
        l[i * n + i] = Math.sqrt(s)
      } else {
        l[i * n + j] = s / (l[j * n + j] as number)
      }
    }
  }
  return l
}
