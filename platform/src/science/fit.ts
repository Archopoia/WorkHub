import { logistic } from './gaussian'
import type { Calibration, CalibrationSource } from './calibration'
import type { Observable } from './evidence'

/** One piece of evidence together with the standing that produced it. */
export interface Sample {
  level: number
  /** True (or estimated) standing on everything the observable depends on. */
  u: number
  hits: number
  of: number
}

/**
 * Fits slope and difficulties of one observable by penalised maximum likelihood.
 * The slope is shared by all levels; difficulties lean gently on the assumed ones,
 * so that a level seen by few people does not run away.
 */
export function fitObservable(o: Observable, samples: readonly Sample[], source: CalibrationSource, n: number): Calibration {
  const levels = o.start.difficulty.length
  let slope = o.start.slope
  const difficulty = o.start.difficulty.slice()
  const byLevel = Array.from({ length: levels }, (_, i) => samples.filter((s) => Math.min(levels, Math.max(1, Math.round(s.level))) === i + 1))
  const p = (u: number, b: number): number => o.guess + (1 - o.guess) * logistic(slope * (u - b))
  for (let round = 0; round < 60; round++) {
    let gs = 0
    let hs = 0
    byLevel.forEach((list, i) => {
      let g = 0
      let h = 0
      const b = difficulty[i] as number
      for (const { u, hits, of } of list) {
        const q = Math.min(Math.max(p(u, b), 1e-6), 1 - 1e-6)
        const l = logistic(slope * (u - b))
        const d = ((1 - o.guess) * l * (1 - l)) / (q * (1 - q))
        const r = (hits - of * q) * d
        const w = of * d * d * q * (1 - q)
        g -= r * slope
        h += w * slope * slope
        gs += r * (u - b)
        hs += w * (u - b) * (u - b)
      }
      // Prior on the difficulty: the assumed value, give or take one.
      g -= b - (o.start.difficulty[i] as number)
      h += 1
      difficulty[i] = b + Math.min(0.5, Math.max(-0.5, g / h))
    })
    gs -= (slope - o.start.slope) / 0.5
    hs += 1 / 0.5
    slope = Math.min(4, Math.max(0.15, slope + Math.min(0.3, Math.max(-0.3, gs / hs))))
  }
  return { observable: o.id, source, n, slope: Math.round(slope * 1000) / 1000, difficulty: difficulty.map((d) => Math.round(d * 1000) / 1000) }
}
