import { cholesky } from '../gaussian'

/**
 * The small mathematics behind the checks: tails of the usual distributions and least squares.
 * Every function is tested against values worked out in Python.
 */

/** Width of the range that holds the truth 95 times out of 100, in standard errors. */
export const Z95 = 1.959963984540054

/** Everything added up. */
export function sum(values: ArrayLike<number>): number {
  let s = 0
  for (let i = 0; i < values.length; i++) s += values[i] as number
  return s
}

/** The ordinary average. */
export function mean(values: ArrayLike<number>): number {
  return sum(values) / values.length
}

/** Variance as an estimate for everybody the values were drawn from. */
export function variance(values: readonly number[]): number {
  const m = mean(values)
  return values.reduce((s, v) => s + (v - m) ** 2, 0) / (values.length - 1)
}

/** The value below which a share of sorted values lies. */
export function shareBelow(sorted: readonly number[], share: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? Number.NaN
}

/** Pearson's correlation: how closely two rows of values go together, from -1 to 1. */
export function correlation(x: ArrayLike<number>, y: ArrayLike<number>): number {
  const mx = mean(x)
  const my = mean(y)
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < x.length; i++) {
    const dx = (x[i] as number) - mx
    const dy = (y[i] as number) - my
    sxy += dx * dy
    sxx += dx * dx
    syy += dy * dy
  }
  return sxy / Math.sqrt(sxx * syy)
}

/**
 * One sum over people divided by another, with its standard error. A person often gives several
 * values that hang together, so people are what is counted, never values. `pull` is how far each
 * person moves the ratio; differences between two ratios over the same people come from it.
 */
export function ratio(parts: ReadonlyArray<readonly [top: number, bottom: number]>): { value: number; error: number; pull: number[] } {
  const all = sum(parts.map((p) => p[1]))
  const value = sum(parts.map((p) => p[0])) / all
  const pull = parts.map(([top, bottom]) => (top - value * bottom) / all)
  return { value, error: Math.sqrt((sum(pull.map((p) => p * p)) * parts.length) / (parts.length - 1)), pull }
}

const poly = (r: number, c: readonly number[]): number => c.reduceRight((s, v) => s * r + v, 0)

/** Standard normal quantile (Wichura, algorithm AS 241). */
export function quantile(p: number): number {
  const q = p - 0.5
  if (Math.abs(q) <= 0.425) {
    const r = 0.180625 - q * q
    return (
      (q * poly(r, [3.3871328727963665, 133.14166789178438, 1971.5909503065514, 13731.693765509461, 45921.95393154987, 67265.7709270087, 33430.57558358813, 2509.0809287301227])) /
      poly(r, [1, 42.3133307016009, 687.1870074920579, 5394.196021424751, 21213.794301586597, 39307.89580009271, 28729.085735721943, 5226.495278852854])
    )
  }
  const tail = Math.sqrt(-Math.log(q < 0 ? p : 1 - p))
  const v =
    tail <= 5
      ? poly(tail - 1.6, [1.4234371107496835, 4.630337846156546, 5.769497221460691, 3.6478483247632045, 1.2704582524523684, 0.2417807251774506, 0.022723844989269184, 0.0007745450142783414]) /
        poly(tail - 1.6, [1, 2.053191626637759, 1.6763848301838038, 0.6897673349851, 0.14810397642748008, 0.015198666563616457, 0.0005475938084995345, 1.0507500716444169e-9])
      : poly(tail - 5, [6.657904643501103, 5.463784911164114, 1.7848265399172913, 0.29656057182850487, 0.026532189526576124, 0.0012426609473880784, 0.0000271155556874348, 2.0103343992922881e-7]) /
        poly(tail - 5, [1, 0.599832206555888, 0.1369298809227358, 0.014875361290850615, 0.0007868691311456133, 0.000018463183175100548, 1.4215117583164459e-7, 2.0442631033899397e-15])
  return q < 0 ? -v : v
}

/** Logarithm of the gamma function, which every tail below is built on. */
export function logGamma(x: number): number {
  // Pushed up first, because Stirling's series is exact enough only from about 12 on.
  if (x < 12) return logGamma(x + 1) - Math.log(x)
  const q = 1 / (x * x)
  return (x - 0.5) * Math.log(x) - x + 0.5 * Math.log(2 * Math.PI) + (1 / x) * (1 / 12 - q * (1 / 360 - q * (1 / 1260 - q * (1 / 1680 - q / 1188))))
}

/** Regularised incomplete beta function, by Lentz's continued fraction. */
export function betaPart(a: number, b: number, x: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  if (x > (a + 1) / (a + b + 2)) return 1 - betaPart(b, a, 1 - x)
  const front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x))
  let c = 1
  let d = 1 / (1 - ((a + b) * x) / (a + 1))
  let h = d
  for (let m = 1; m < 500; m++) {
    for (const n of [(m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m)), (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1))]) {
      d = 1 / (1 + n * d)
      c = 1 + n / c
      h *= d * c
    }
    if (Math.abs(d * c - 1) < 1e-15) break
  }
  return (front * h) / a
}

/** Chance that a chi-square with `df` degrees of freedom exceeds x. */
export function chiSquareTail(x: number, df: number): number {
  if (x <= 0) return 1
  const a = df / 2
  const half = x / 2
  const front = Math.exp(a * Math.log(half) - half - logGamma(a))
  if (half < a + 1) {
    let term = 1 / a
    let total = term
    for (let n = 1; n < 2000 && Math.abs(term) > Math.abs(total) * 1e-16; n++) {
      term *= half / (a + n)
      total += term
    }
    return 1 - total * front
  }
  let b = half + 1 - a
  let c = Number.POSITIVE_INFINITY
  let d = 1 / b
  let h = d
  for (let i = 1; i < 2000; i++) {
    const n = -i * (i - a)
    b += 2
    d = 1 / (n * d + b)
    c = b + n / c
    h *= d * c
    if (Math.abs(d * c - 1) < 1e-15) break
  }
  return front * h
}

/** Quantile of the F distribution, by halving. */
export function fQuantile(p: number, d1: number, d2: number): number {
  const below = (x: number): number => betaPart(d1 / 2, d2 / 2, (d1 * x) / (d1 * x + d2))
  let low = 0
  let high = 1
  while (below(high) < p) high *= 2
  for (let i = 0; i < 100; i++) {
    const middle = (low + high) / 2
    if (below(middle) < p) low = middle
    else high = middle
  }
  return (low + high) / 2
}

/** Chance of a value at least this far from zero, on either side, if there were nothing to find. */
export function bothTails(z: number): number {
  return chiSquareTail(z * z, 1)
}

/**
 * Benjamini and Hochberg: p values adjusted for having asked many questions at once. Keeping those
 * below .05 means that about one finding in twenty is false, however many were asked.
 */
export function adjusted(p: readonly number[]): number[] {
  const order = p.map((_, i) => i).sort((a, b) => (p[a] as number) - (p[b] as number))
  const out = new Array<number>(p.length)
  let least = 1
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k] as number
    least = Math.min(least, ((p[i] as number) * p.length) / (k + 1))
    out[i] = least
  }
  return out
}

/** Solves A x = b when the lower factor of A is known (cholesky in gaussian.ts makes it). */
export function solveWith(l: Float64Array, b: readonly number[]): number[] {
  const n = b.length
  const x = b.slice()
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < i; k++) x[i] = (x[i] as number) - (l[i * n + k] as number) * (x[k] as number)
    x[i] = (x[i] as number) / (l[i * n + i] as number)
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let k = i + 1; k < n; k++) x[i] = (x[i] as number) - (l[k * n + i] as number) * (x[k] as number)
    x[i] = (x[i] as number) / (l[i * n + i] as number)
  }
  return x
}

/** Solves A x = b for a symmetric, positive definite A, given row by row. */
export function solve(a: Float64Array, b: readonly number[]): number[] {
  return solveWith(cholesky(a, b.length), b)
}

/** Ordinary least squares with standard errors. Each row starts with a 1 where a constant is wanted. */
export function leastSquares(rows: ReadonlyArray<readonly number[]>, y: readonly number[]): { b: number[]; se: number[] } {
  const k = (rows[0] as readonly number[]).length
  const xx = new Float64Array(k * k)
  const xy = new Array<number>(k).fill(0)
  rows.forEach((row, r) => {
    for (let i = 0; i < k; i++) {
      xy[i] = (xy[i] as number) + (row[i] as number) * (y[r] as number)
      for (let j = 0; j < k; j++) xx[i * k + j] = (xx[i * k + j] as number) + (row[i] as number) * (row[j] as number)
    }
  })
  const b = solve(xx, xy)
  const left = rows.reduce((s, row, r) => s + ((y[r] as number) - row.reduce((t, v, i) => t + v * (b[i] as number), 0)) ** 2, 0) / (rows.length - k)
  const se = b.map((_, i) => Math.sqrt(left * (solve(xx, b.map((_, j) => (i === j ? 1 : 0)))[i] as number)))
  return { b, se }
}
