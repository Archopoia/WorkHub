import type { Rng } from '@/core/rng'
import { bump, ease, Filter, take, tape, white, type Take } from './dsp'

/**
 * Spaces, drawn as impulse responses. A convolver only accepts its context's own rate,
 * so these are baked for the machine at hand.
 */
export type Room = 'open' | 'chamber' | 'cistern' | 'hall'

interface Shape {
  seconds: number
  /** Seconds to fade by 60 dB for lows, mids and highs. */
  fade: readonly [number, number, number]
  /** How much of the highs the walls give back at all, and where they stop. */
  bright: number
  top: number
  /** Seconds until the tail is at its fullest. */
  build: number
  /** Separate early echoes: [delay s, loudness, side -1..1]. */
  walls: ReadonlyArray<readonly [number, number, number]>
  /** Loudness of the echoes against the tail. */
  near: number
}

const SHAPES: Record<Exclude<Room, 'open'>, Shape> = {
  chamber: {
    seconds: 1.2,
    fade: [1.4, 1.15, 0.6],
    bright: 0.3,
    top: 5200,
    build: 0.012,
    walls: [[0.007, 1, -0.4], [0.0113, 0.8, 0.5], [0.0171, 0.7, -0.7], [0.0233, 0.6, 0.2], [0.0318, 0.45, 0.8]],
    near: 1.5,
  },
  cistern: {
    seconds: 4.2,
    fade: [6.6, 4.9, 1.9],
    bright: 0.24,
    top: 4200,
    build: 0.055,
    walls: [[0.019, 1, -0.5], [0.031, 0.9, 0.6], [0.0525, 0.85, 0.1], [0.074, 0.6, -0.8], [0.105, 0.55, 0.4], [0.158, 0.36, -0.2], [0.211, 0.22, 0.3]],
    near: 2.4,
  },
  hall: { seconds: 3.2, fade: [4.4, 4, 2.1], bright: 0.34, top: 5600, build: 0.075, walls: [], near: 0 },
}

/** Fading noise in three bands: stone drinks the highs first. */
function tail(rate: number, s: Shape, rng: Rng): Float32Array {
  const out = tape(rate, s.seconds)
  const hiss = white(rng)
  const low = new Filter('low', rate, 330)
  const high = new Filter('high', rate, 2600)
  const top = new Filter('low', rate, s.top)
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const n = top.run(hiss())
    const l = low.run(n)
    const h = high.run(n)
    const m = n - l - h
    const rise = 1 - Math.exp(-t / s.build)
    out[i] = rise * (l * 10 ** ((-3 * t) / s.fade[0]) + m * 10 ** ((-3 * t) / s.fade[1]) + h * s.bright * 10 ** ((-3 * t) / s.fade[2])) * (1 - ease(s.seconds * 0.55, s.seconds, t))
  }
  return out
}

/** A short burst of soft noise, how a rough wall answers. */
function echo(out: Float32Array, rate: number, rng: Rng, at: number, width: number, hz: number, gain: number): void {
  const low = new Filter('low', rate, hz)
  const hiss = white(rng)
  const from = Math.round((at - width * 2) * rate)
  const n = Math.round(width * 5 * rate)
  const scaleUp = gain * Math.sqrt(1 / (width * rate)) * Math.sqrt(rate / (2 * hz))
  for (let i = 0; i < n; i++) {
    const v = low.run(hiss()) * bump(i / rate, width * 2, width) * scaleUp
    if (from + i > 0 && from + i < out.length) out[from + i] = (out[from + i] as number) + v
  }
}

/** Scales a channel so that a steady sound of the middle register comes back as loud as it went in. */
function unit(samples: Float32Array, rate: number): Float32Array {
  const [from, to] = [200, 3000]
  const low = new Filter('low', rate, to)
  const high = new Filter('high', rate, from)
  let energy = 0
  for (const v of samples) energy += low.run(high.run(v)) ** 2
  const k = energy > 0 ? Math.sqrt((to - from) / (rate / 2) / energy) : 0
  for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] as number) * k
  return samples
}

/** The answer of a space to a clap, for both ears. */
export function room({ kind, rate }: { kind: Room; rate: number }, rng: Rng): Take {
  if (kind === 'open') {
    // Far cliffs: a few smeared, dull returns and nothing in between.
    const cliffs = [[0.013, 0.004, 2600, 0.5], [0.17, 0.022, 1700, 0.7], [0.29, 0.034, 1500, 1], [0.46, 0.05, 1150, 0.8], [0.71, 0.07, 900, 0.62], [1.06, 0.1, 700, 0.42]] as const
    const ears = [-1, 1].map((ear) => {
      const out = tape(rate, 1.6)
      cliffs.forEach(([at, width, hz, gain], i) => echo(out, rate, rng, at * (1 + ear * 0.028 * (i % 2 ? 1 : -1)), width, hz, gain * (i % 2 === (ear > 0 ? 0 : 1) ? 1 : 0.55)))
      return unit(out, rate)
    })
    return take(rate, ...ears)
  }
  const s = SHAPES[kind]
  const ears = [-1, 1].map((ear) => {
    const out = unit(tail(rate, s, rng), rate)
    for (const [at, gain, side] of s.walls) echo(out, rate, rng, at * (1 + ear * side * 0.02), 0.0011, 5200, s.near * 0.16 * gain * (1 + ear * side * 0.6))
    return unit(out, rate)
  })
  return take(rate, ...ears)
}
