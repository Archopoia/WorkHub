import type { Rng } from '@/core/rng'
import { balance, BRIGHT, bubble, bump, ease, Filter, finish, grains, lay, pink, shape, strike, swell, take, tape, warm, white, type Take } from './dsp'
import { body, MATTER } from './matter'

/** Grounds that sound different under a foot. */
export const SURFACES = ['sand', 'stone', 'wood', 'grass', 'water', 'metal'] as const
export type Surface = (typeof SURFACES)[number]

const R = BRIGHT

/** Moments at which heel and ball of the foot come down. */
interface Tread {
  heel: number
  ball: number
  /** How hard, 0..1. */
  force: number
  seconds: number
}

/** The traveller is small and quick: four steps a second at a walk. The foot is flat long before the other one lands, or the two would make a gallop. */
function tread(run: boolean, rng: Rng): Tread {
  return run
    ? { heel: 0.014, ball: rng.range(0.044, 0.056), force: rng.range(0.85, 1), seconds: 0.36 }
    : { heel: 0.016, ball: rng.range(0.07, 0.086), force: rng.range(0.55, 0.72), seconds: 0.4 }
}

/** The weight of a body arriving: felt more than heard. */
function weight(out: Float32Array, rng: Rng, at: number, hz: number, gain: number): void {
  strike(out, R, at, [{ hz: hz * rng.range(0.93, 1.07), ring: 0.13, gain: 1 }, { hz: hz * rng.range(1.7, 1.95), ring: 0.07, gain: 0.4 }], 0.013, gain)
}

/** Noise through a band, shaped by an envelope; the breath of cloth, dust and spray. */
export function breeze(rng: Rng, seconds: number, hz: number, q: number, envelope: (t: number) => number, top = 9000): Float32Array {
  const out = tape(R, seconds)
  const hiss = pink(rng)
  for (let i = 0; i < out.length; i++) out[i] = hiss()
  new Filter('band', R, hz, q).over(out)
  new Filter('low', R, top).over(out)
  return shape(out, R, envelope)
}

const FOOTFALL: Record<Surface, (out: Float32Array, t: Tread, rng: Rng) => void> = {
  sand(out, { heel, ball, force }, rng) {
    weight(out, rng, heel, 66, 0.55 * force)
    const roll = (t: number): number => bump(t, heel + 0.012, 0.012) + 0.85 * bump(t, ball + 0.012, 0.026) + 0.16 * bump(t, ball + 0.085, 0.045)
    grains(out, R, rng, (t) => 5200 * roll(t), 5600, { low: 620, high: 4600, short: 0.0004, long: 0.0017, gain: 0.34 * force, spread: 2.6 })
    lay(out, R, 0, breeze(rng, out.length / R, 1250, 0.55, roll, 5200), 0.95 * force)
  },
  stone(out, { heel, ball, force }, rng) {
    weight(out, rng, heel, 92, 0.4 * force)
    strike(out, R, heel, body(MATTER.stone, rng.range(330, 420), rng, 0.08), 0.0005, 0.62 * force)
    strike(out, R, ball, body(MATTER.stone, rng.range(270, 340), rng, 0.08), 0.0011, 0.42 * force)
    const scuff = (t: number): number => 0.5 * swell(t - heel, 0.001, 0.009) + 0.34 * swell(t - ball, 0.003, 0.026)
    lay(out, R, 0, breeze(rng, out.length / R, 2300, 0.8, scuff, 7000), 1.05 * force)
    grains(out, R, rng, (t) => 420 * (bump(t, heel + 0.03, 0.02) + bump(t, ball + 0.02, 0.03)), 500, { low: 1800, high: 6500, short: 0.0004, long: 0.0016, gain: 0.12, spread: 2 })
  },
  wood(out, { heel, ball, force }, rng) {
    const plank = rng.range(112, 142)
    weight(out, rng, heel, 78, 0.3 * force)
    strike(out, R, heel, body(MATTER.wood, plank, rng, 0.06), 0.0009, 0.56 * force)
    strike(out, R, ball, body(MATTER.wood, plank * 1.12, rng, 0.06), 0.0016, 0.42 * force)
    // The board answers low, the heel itself knocks: without the knock it would be a thump on a mattress.
    strike(out, R, heel, body(MATTER.wood, plank * rng.range(3.3, 3.8), rng, 0.06, 0.8), 0.0003, 0.95 * force)
    strike(out, R, ball, body(MATTER.wood, plank * rng.range(3.9, 4.4), rng, 0.06, 0.6), 0.0007, 0.5 * force)
    const scuff = (t: number): number => 0.5 * swell(t - heel, 0.0008, 0.006) + 0.34 * swell(t - ball, 0.003, 0.018)
    lay(out, R, 0, breeze(rng, out.length / R, 2100, 0.7, scuff, 6000), 0.62 * force)
  },
  grass(out, { heel, ball, force }, rng) {
    weight(out, rng, heel, 74, 0.45 * force)
    // Blades bend one after another, so the swish is made of short brushes, each with its own colour.
    for (let i = 0; i < 6; i++) {
      const at = (i < 2 ? heel + 0.008 + i * 0.024 : ball - 0.012 + (i - 2) * 0.034) + rng.range(-0.005, 0.009)
      const wide = rng.range(0.004, 0.011)
      lay(out, R, at - 0.03, breeze(rng, 0.12, 1700 * 2.6 ** rng.next(), 1.1, (t) => bump(t, 0.03, t < 0.03 ? wide * 0.6 : wide * 1.5), 8200), rng.range(0.45, 1.25) * force)
    }
    lay(out, R, 0, breeze(rng, out.length / R, 520, 0.8, (t) => bump(t, heel + 0.01, 0.01) + 0.7 * bump(t, ball + 0.01, 0.02), 1800), 0.7 * force)
    grains(out, R, rng, (t) => 420 * (bump(t, heel + 0.02, 0.02) + bump(t, ball + 0.04, 0.045)), 460, { low: 1400, high: 5600, short: 0.0008, long: 0.0045, gain: 0.3 * force, spread: 2.6 })
  },
  water(out, { heel, ball, force }, rng) {
    weight(out, rng, heel, 82, 0.3 * force)
    const slap = (t: number): number => swell(t - heel, 0.004, 0.028) + 0.55 * swell(t - ball, 0.012, 0.06)
    lay(out, R, 0, breeze(rng, out.length / R, 900, 0.6, slap, 4200), 0.95 * force)
    for (let i = 0; i < 46; i++) bubble(out, R, heel + 0.012 + rng.next() ** 1.6 * 0.24, 0.0009 * 6.5 ** rng.next(), rng.range(0.03, 0.17) * force, rng.range(0.02, 0.12))
    bubble(out, R, ball + 0.02, rng.range(0.006, 0.0085), 0.3 * force, 0.11)
  },
  metal(out, { heel, ball, force }, rng) {
    const plate = rng.range(176, 208)
    weight(out, rng, heel, 88, 0.4 * force)
    strike(out, R, heel, body(MATTER.iron, plate, rng, 0.05, 0.55), 0.00032, 0.5 * force)
    strike(out, R, heel + rng.range(0.017, 0.028), body(MATTER.iron, plate * 1.03, rng, 0.05, 0.4), 0.00025, 0.16 * force)
    strike(out, R, ball, body(MATTER.iron, plate * 0.97, rng, 0.05, 0.4), 0.0008, 0.34 * force)
    strike(out, R, heel, body(MATTER.edge, rng.range(2100, 2600), rng, 0.08), 0.00012, 0.24 * force)
    const scuff = (t: number): number => 0.4 * swell(t - heel, 0.001, 0.006) + 0.25 * swell(t - ball, 0.003, 0.02)
    lay(out, R, 0, breeze(rng, out.length / R, 2700, 0.8, scuff, 7000), 0.7 * force)
  },
}

/** One footfall: heel, then ball of the foot, never twice the same. */
export function footfall({ surface, run }: { surface: Surface; run: boolean }, rng: Rng): Take {
  const t = tread(run, rng)
  const out = tape(R, t.seconds)
  FOOTFALL[surface](out, t, rng)
  // Levelled by body, not by peak: one take louder than the others would make the walker limp.
  return take(R, balance(warm(finish(out, R, 1, 0.002, 0.06), 1.3), R, run ? 0.24 : 0.16))
}

/** The dull thud of a landing, without the ground's own voice. */
export function thud(_: object, rng: Rng): Take {
  const out = tape(R, 0.5)
  // Knees give way: the pitch sinks as the weight settles.
  let phase = 0
  const hz = rng.range(50, 58)
  for (let i = 0; i < out.length; i++) {
    const t = i / R
    phase += (hz * (1 + 0.7 * Math.exp(-t / 0.03))) / R
    out[i] = 0.7 * Math.sin(phase * Math.PI * 2) * swell(t, 0.004, 0.055)
  }
  lay(out, R, 0, breeze(rng, 0.5, 190, 0.6, (t) => swell(t, 0.003, 0.05), 1100), 3.4)
  strike(out, R, 0.002, body(MATTER.clay, 128, rng, 0.08, 0.6), 0.004, 0.5)
  grains(out, R, rng, (t) => 1500 * bump(t, 0.07, 0.05), 1500, { low: 700, high: 3600, short: 0.0004, long: 0.0016, gain: 0.09, spread: 2 })
  // How hard one lands is told by loudness, so the takes themselves must be alike.
  return take(R, balance(warm(finish(out, R, 1, 0.002, 0.1), 1.3), R, 0.24))
}

/** Cloth caught by the air: a few soft flaps. */
export function flap({ flaps, seconds, hz }: { flaps: number; seconds: number; hz: number }, rng: Rng): Take {
  const beats = Array.from({ length: flaps }, (_, i) => ({ at: 0.02 + ((i + rng.range(0, 0.35)) / flaps) * seconds * 0.72, width: rng.range(0.008, 0.02), level: rng.range(0.5, 1) * (1 - (0.5 * i) / flaps) }))
  const beat = (t: number): number => beats.reduce((s, b) => s + b.level * bump(t, b.at, t < b.at ? b.width * 0.55 : b.width * 1.5), 0)
  const out = breeze(rng, seconds, hz, 0.7, beat, 4200)
  lay(out, R, 0, breeze(rng, seconds, hz * 0.28, 0.9, beat, 1200), 0.9)
  lay(out, R, 0, breeze(rng, seconds, hz * 2.2, 0.5, (t) => ease(0, seconds * 0.3, t) * (1 - ease(seconds * 0.4, seconds, t)), 6000), 0.14)
  return take(R, finish(out, R, 1, 0.006, seconds * 0.3))
}

/** The glider opens: a snap, a wide breath of air, a shiver of canvas. */
export function unfold(_: object, rng: Rng): Take {
  const seconds = 1.1
  const out = breeze(rng, seconds, 330, 0.6, (t) => 1.2 * swell(t - 0.015, 0.01, 0.05) + 0.16 * swell(t - 0.05, 0.05, 0.2), 2200)
  weight(out, rng, 0.02, 86, 0.4)
  const shiver = rng.range(6, 7.5)
  const drift = white(rng)
  let jitter = 0
  lay(out, R, 0, breeze(rng, seconds, 1100, 0.6, (t) => {
    jitter += (drift() - jitter) * 0.002
    return swell(t - 0.06, 0.03, 0.26) * (0.08 + 0.92 * Math.sin(t * shiver * 6.283 + jitter * 30) ** 4)
  }, 4800), 1.1)
  grains(out, R, rng, (t) => 260 * bump(t, 0.035, 0.018), 260, { low: 500, high: 2400, short: 0.0008, long: 0.004, gain: 0.3, spread: 1.4 })
  return take(R, finish(out, R, 1, 0.004, 0.35))
}
