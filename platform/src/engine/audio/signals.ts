import type { Rng } from '@/core/rng'
import { BRIGHT, contour, Filter, finish, hertz, lay, pink, strike, swell, take, tape, wander, type Take } from './dsp'
import { body, MATTER } from './matter'
import { breeze } from './steps'

/** The whistle that calls the flock, and the small wooden answers of the pages. */

/** Two fingers in the mouth, as one calls a herd: a quick leap up, a breath, then a long note that is let fall. */
export function whistleCall(_: object, rng: Rng): Take {
  const rate = BRIGHT
  const out = tape(rate, 1.15)
  const pitch = contour([[0, 84], [0.12, 95], [0.23, 95], [0.27, 89], [0.38, 98], [0.62, 98], [1, 86]])
  const breath = contour([[0, 0], [0.035, 0.75], [0.2, 0.9], [0.255, 0.06], [0.33, 0.9], [0.6, 1], [0.9, 0.34], [1.04, 0]])
  const hiss = pink(rng)
  const lips = new Filter('band', rate, 2000, 4)
  const spit = new Filter('band', rate, 4600, 0.7)
  const unsteady = wander(rng, rate, 11)
  const off = rng.range(-0.25, 0.25)
  const pace = rng.range(0.94, 1.06)
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = (i / rate) * pace
    const p = breath(t)
    const hz = hertz(pitch(t) + off + 0.14 * unsteady())
    if (i % 32 === 0) lips.tune(hz, 4)
    phase += hz / rate
    const x = phase * Math.PI * 2
    const n = hiss()
    out[i] = p * (0.7 * Math.sin(x) + 0.055 * p * Math.sin(2 * x) + 0.02 * Math.sin(3 * x) + 0.9 * lips.run(n) + 0.3 * spit.run(n))
  }
  return take(rate, finish(out, rate, 1, 0.004, 0.05))
}

/** Muffled noise at any rate, for mallets and skins. */
export function dull(rng: Rng, rate: number, seconds: number, hz: number, envelope: (t: number) => number): Float32Array {
  const out = tape(rate, seconds)
  const hiss = pink(rng)
  const low = new Filter('low', rate, hz)
  for (let i = 0; i < out.length; i++) out[i] = low.run(hiss()) * envelope(i / rate) * 3
  return out
}

/** A thumb-piano tongue on its little box: what buttons are made of. */
function tongue(out: Float32Array, rng: Rng, at: number, pitch: number, force: number, felt: number): void {
  const hz = hertz(pitch)
  strike(out, BRIGHT, at, [
    { hz, ring: 0.75, gain: 1 },
    { hz: hz * 1.003, ring: 0.5, gain: 0.3 },
    { hz: hz * 2.02, ring: 0.3, gain: 0.1 },
    { hz: hz * 5.43, ring: 0.11, gain: 0.24 },
  ], felt, force)
  strike(out, BRIGHT, at, body(MATTER.wood, 236, rng, 0.05, 0.5), 0.0011, 0.34 * force)
  // The nail that lets go of it.
  lay(out, BRIGHT, at - 0.002, breeze(rng, 0.03, 2300, 0.7, (t) => swell(t - 0.002, 0.0006, 0.0035), 6000), 0.5 * force)
}

type Touch = 'focus' | 'confirm' | 'back'

/** Pages answer like a small wooden instrument: a fingertip, a rising fifth, a falling one. */
export function touch({ kind }: { kind: Touch }, rng: Rng): Take {
  const out = tape(BRIGHT, kind === 'focus' ? 0.16 : 0.95)
  if (kind === 'focus') {
    strike(out, BRIGHT, 0.006, body(MATTER.wood, rng.range(318, 336), rng, 0.04, 0.5), 0.0018, 1)
    lay(out, BRIGHT, 0, breeze(rng, 0.1, 1300, 0.8, (t) => swell(t - 0.005, 0.0012, 0.006), 4500), 0.5)
  } else if (kind === 'confirm') {
    tongue(out, rng, 0.006, 69, 0.72, 0.0018)
    tongue(out, rng, 0.088, 76, 1, 0.0016)
  } else {
    tongue(out, rng, 0.006, 64, 0.85, 0.0022)
    tongue(out, rng, 0.082, 57, 1, 0.0024)
  }
  return take(BRIGHT, finish(out, BRIGHT, 1, 0.002, 0.08))
}
