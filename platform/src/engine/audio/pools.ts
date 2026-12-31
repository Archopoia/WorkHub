import type { Rng } from '@/core/rng'
import { balance, bubble, bump, contour, ease, Filter, finish, hertz, lay, MELLOW, mix, pink, strike, swell, take, tape, wander, type Take } from './dsp'
import { groan } from './hands'
import { body, MATTER } from './matter'

/**
 * What water does at one moment: it is let go, climbs a step, runs over. All of it is made of
 * bubbles, and wherever one can hear a pitch it is one of the four notes that every region shares.
 */

const R = MELLOW
const TURN = Math.PI * 2

/** Heights a pool can stand at, and the note of each: A, B, D and E over two octaves. */
const STAIR = [64, 69, 71, 74, 76, 81, 83, 86, 88] as const
export const POOL_LEVELS = STAIR.length

/** Foam and spray at the rate of these recipes. */
function spray(rng: Rng, seconds: number, hz: number, q: number, envelope: (t: number) => number): Float32Array {
  const out = tape(R, seconds)
  const hiss = pink(rng)
  const band = new Filter('band', R, hz, q)
  for (let i = 0; i < out.length; i++) out[i] = band.run(hiss()) * envelope(i / R)
  return out
}

/** Bubbles between two sizes, as many per second as the envelope says. */
function boil(out: Float32Array, rng: Rng, most: number, density: (t: number) => number, small: number, big: number, loud: number): void {
  const seconds = out.length / R
  for (let t = -Math.log(1 - rng.next()) / most; t < seconds; t += -Math.log(1 - rng.next()) / most) {
    if (rng.next() < density(t)) bubble(out, R, t, small * (big / small) ** rng.next(), loud * rng.next() ** 1.6, rng.range(0.02, 0.14))
  }
}

/** A bubble big enough to be a note: it rings a little longer than a real one would. */
function sung(out: Float32Array, at: number, pitch: number, gain: number, bend: number): void {
  const hz = hertz(pitch)
  const fall = 0.052 * (660 / hz) ** 0.45
  const start = Math.round(at * R)
  let phase = 0
  for (let i = 0; i < fall * 7 * R && start + i < out.length; i++) {
    const t = i / R
    // It arrives at its note from below or from above, and the water closes over it.
    phase += (hz * (1 + bend * Math.exp(-t / 0.014))) / R
    out[start + i] = (out[start + i] as number) + gain * swell(t, 0.0022, fall) * (Math.sin(TURN * phase) + 0.12 * Math.sin(2 * TURN * phase))
  }
}

/**
 * The water of a pool moves one step and says where it stands now: the height is the note, as
 * the eyes can see it on the wall. Up and down are the same notes at the same loudness, so
 * the ear learns nothing about whether that was a good idea.
 */
export function poolStep({ level, up }: { level: number; up: boolean }, rng: Rng): Take {
  const out = tape(R, 0.72)
  const at = (k: number): number => STAIR[Math.min(STAIR.length - 1, Math.max(0, k))] as number
  const [from, to] = [at(up ? level - 1 : level + 1), at(level)]
  const bend = up ? -0.16 : 0.16
  sung(out, 0.01, from, 0.5, bend)
  sung(out, 0.078 + rng.range(-0.006, 0.006), to, 1, bend)
  sung(out, 0.2 + rng.range(-0.012, 0.016), to, 0.34, bend)
  sung(out, 0.31 + rng.range(-0.02, 0.03), to + 12, 0.14, bend)
  lay(out, R, 0, spray(rng, 0.72, 520, 0.7, (t) => 0.7 * bump(t, 0.09, t < 0.09 ? 0.04 : 0.11) + 0.3 * bump(t, 0.36, 0.09)), 0.62)
  boil(out, rng, 90, (t) => bump(t, 0.14, 0.09), 0.0011, 0.0034, 0.14)
  return take(R, balance(finish(out, R, 1, 0.003, 0.2, 80), R, 0.2))
}

/** A jar's worth of water in one go: a thick string that climbs a little while it lasts. */
export function outpour(_: object, rng: Rng): Take {
  const seconds = 1.6
  const out = tape(R, seconds)
  const run = contour([[0, 0], [0.06, 1], [0.85, 0.85], [1.35, 0.2], [seconds, 0]])
  boil(out, rng, 420, run, 0.0013, 0.0068, 0.42)
  lay(out, R, 0, spray(rng, seconds, 950, 0.5, run), 0.62)
  const jar = new Filter('peak', R, 430, 2.4, 9)
  for (let i = 0; i < out.length; i++) {
    if (i % 32 === 0) jar.tune(mix(430, 900, ease(0, 1.2, i / R)), 2.4, 9)
    out[i] = jar.run(out[i] as number)
  }
  return take(R, balance(finish(out, R, 1, 0.006, 0.3, 80), R, 0.2))
}

/** Water let into a channel: it comes, runs past, and is further along. */
export function runnel(_: object, rng: Rng): Take {
  const seconds = 1.7
  const out = tape(R, seconds)
  const pass = contour([[0, 0], [0.1, 0.65], [0.42, 1], [0.95, 0.6], [seconds, 0]])
  boil(out, rng, 620, pass, 0.0009, 0.0034, 0.3)
  boil(out, rng, 46, pass, 0.004, 0.0092, 0.42)
  const hiss = pink(rng)
  const band = new Filter('band', R, 700, 0.8)
  for (let i = 0; i < out.length; i++) {
    const t = i / R
    if (i % 32 === 0) band.tune(contour([[0, 480], [0.42, 1250], [seconds, 720]])(t), 0.8)
    out[i] = (out[i] as number) + band.run(hiss()) * pass(t) * 0.75
  }
  return take(R, balance(finish(out, R, 1, 0.01, 0.4, 80), R, 0.2))
}

/** More than the pool can hold: a sheet over the brim, and the stones below it. */
export function overflow(_: object, rng: Rng): Take {
  const seconds = 1.8
  const out = tape(R, seconds)
  const sheet = contour([[0, 0], [0.05, 0.8], [0.24, 1], [0.8, 0.6], [seconds, 0]])
  lay(out, R, 0, spray(rng, seconds, 1900, 0.45, sheet), 0.85)
  lay(out, R, 0, spray(rng, seconds, 330, 0.6, (t) => swell(t - 0.16, 0.02, 0.28)), 1.5)
  boil(out, rng, 700, (t) => (t < 0.14 ? 0.3 * sheet(t) : sheet(t)), 0.0009, 0.0042, 0.3)
  boil(out, rng, 40, (t) => (t < 0.18 ? 0 : sheet(t)), 0.0045, 0.0125, 0.45)
  return take(R, balance(finish(out, R, 1, 0.004, 0.5, 70), R, 0.2))
}

/** A sluice is open: weight first, then foam, for two seconds and a half. */
export function surge(_: object, rng: Rng): Take {
  const seconds = 3
  const out = tape(R, seconds)
  const mass = contour([[0, 0], [0.12, 0.9], [0.5, 1], [1.7, 0.55], [seconds, 0]])
  const heave = wander(rng, R, 3.4)
  const deep = spray(rng, seconds, 190, 0.5, mass)
  for (let i = 0; i < deep.length; i++) deep[i] = (deep[i] as number) * (0.85 + 0.3 * heave())
  lay(out, R, 0, deep, 2)
  lay(out, R, 0, spray(rng, seconds, 1400, 0.4, (t) => mass(t) * ease(0.02, 0.3, t)), 0.85)
  boil(out, rng, 900, mass, 0.0009, 0.004, 0.24)
  boil(out, rng, 80, mass, 0.0045, 0.0155, 0.5)
  strike(out, R, 0.01, [{ hz: 66, ring: 0.24, gain: 1 }], 0.01, 0.6)
  return take(R, balance(finish(out, R, 1, 0.006, 0.9, 45), R, 0.2))
}

/** A dipper on its long arm goes down, fills and comes up; a dry one only knocks at the bottom. Neither is louder than the other. */
export function dipper({ dry }: { dry: boolean }, rng: Rng): Take {
  const seconds = dry ? 0.85 : 1.25
  const out = tape(R, seconds)
  lay(out, R, 0.004, groan(rng, 0.34, (t) => mix(30, 62, t / 0.34), (t) => bump(t, 0.1, 0.05) + 0.6 * bump(t, 0.24, 0.05), rng.range(225, 265), 0.04, R), 0.6)
  if (dry) {
    const at = 0.3 + rng.range(-0.015, 0.02)
    strike(out, R, at, body(MATTER.wood, rng.range(255, 290), rng, 0.05, 1.5), 0.0009, 0.8)
    strike(out, R, at, [{ hz: 128, ring: 0.12, gain: 1 }], 0.003, 0.3)
    strike(out, R, at + rng.range(0.1, 0.125), body(MATTER.wood, rng.range(265, 300), rng, 0.05, 1.2), 0.0009, 0.28)
    return take(R, balance(finish(out, R, 1, 0.004, 0.2, 60), R, 0.2))
  }
  bubble(out, R, 0.2, 0.0118, 0.75, 0.09)
  bubble(out, R, 0.27, 0.0082, 0.5, 0.1)
  bubble(out, R, 0.33, 0.0102, 0.36, 0.08)
  lay(out, R, 0, spray(rng, seconds, 640, 0.6, (t) => bump(t, 0.21, 0.05)), 0.7)
  const falls = contour([[0.36, 0], [0.48, 1], [0.85, 0.6], [seconds, 0]])
  boil(out, rng, 420, falls, 0.0011, 0.0052, 0.32)
  lay(out, R, 0, spray(rng, seconds, 1200, 0.5, falls), 0.4)
  return take(R, balance(finish(out, R, 1, 0.004, 0.3, 60), R, 0.2))
}

/** Something long and thirsty drinks: a pull, and three or four swallows that sink. */
export function gulps(_: object, rng: Rng): Take {
  const seconds = 1.5
  const out = tape(R, seconds)
  const pull = contour([[0, 0], [0.12, 0.5], [0.34, 1], [0.42, 0]])
  const hiss = pink(rng)
  const lips = new Filter('band', R, 600, 2.4)
  const flutter = rng.range(22, 28)
  for (let i = 0; i < 0.45 * R; i++) {
    const t = i / R
    if (i % 32 === 0) lips.tune(mix(480, 1500, ease(0, 0.4, t)), 2.4)
    out[i] = lips.run(hiss()) * pull(t) * (0.4 + 0.6 * Math.sin(TURN * flutter * t) ** 2) * 1.9
  }
  let at = 0.46
  for (let k = rng.int(3, 4); k > 0; k--) {
    let phase = 0
    const hz = rng.range(245, 285)
    const start = Math.round(at * R)
    for (let i = 0; i < 0.16 * R && start + i < out.length; i++) {
      const t = i / R
      phase += (hz * (1 - 0.42 * ease(0, 0.09, t))) / R
      out[start + i] = (out[start + i] as number) + 0.62 * Math.sin(TURN * phase) * swell(t, 0.006, 0.034)
    }
    bubble(out, R, at + 0.07, rng.range(0.0052, 0.0075), 0.3, 0.12)
    at += rng.range(0.2, 0.25)
  }
  return take(R, balance(finish(out, R, 1, 0.01, 0.2, 80), R, 0.2))
}

/** A ladle dips, comes up full and is tipped out. */
export function ladle(_: object, rng: Rng): Take {
  const seconds = 1.05
  const out = tape(R, seconds)
  bubble(out, R, 0.012, 0.0094, 0.8, 0.1)
  bubble(out, R, 0.07, 0.0068, 0.5, 0.12)
  lay(out, R, 0, spray(rng, seconds, 720, 0.7, (t) => bump(t, 0.05, 0.03)), 0.75)
  const tip = contour([[0.34, 0], [0.42, 1], [0.66, 0.7], [0.95, 0]])
  boil(out, rng, 360, tip, 0.0013, 0.0058, 0.4)
  lay(out, R, 0, spray(rng, seconds, 1100, 0.5, tip), 0.36)
  return take(R, balance(finish(out, R, 1, 0.003, 0.2, 80), R, 0.2))
}
