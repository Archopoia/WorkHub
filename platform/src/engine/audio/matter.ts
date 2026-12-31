import type { Rng } from '@/core/rng'
import type { Mode } from './dsp'

/**
 * What struck things are made of. The ear tells materials apart mostly by how long they ring
 * and how much sooner their high notes die, so that is what is written down here.
 */
interface Matter {
  /** Seconds the lowest notes take to fade by 60 dB. */
  ring: number
  /** Pitch in Hz above which the ring gets much shorter. */
  dull: number
  /** Pitches of the body relative to its lowest one. */
  ratios: readonly number[]
  /** How quickly higher notes get weaker. */
  tilt: number
}

/** What the things of the desert are made of. */
export const MATTER = {
  stone: { ring: 0.05, dull: 2400, ratios: [1, 1.71, 2.37, 3.61, 4.9, 6.8, 9.3], tilt: 0.3 },
  wood: { ring: 0.13, dull: 760, ratios: [1, 1.58, 2.41, 3.2, 4.65, 6.3, 8.9, 11.4], tilt: 0.18 },
  iron: { ring: 0.5, dull: 1900, ratios: [1, 1.48, 2.12, 2.87, 3.91, 5.23, 6.6, 8.4, 10.9], tilt: 0.04 },
  bronze: { ring: 2.4, dull: 1500, ratios: [1, 1.5, 2.01, 2.52, 3.02, 4.05, 5.4, 6.7], tilt: 0.7 },
  glass: { ring: 1.1, dull: 4200, ratios: [1, 2.32, 4.25, 6.63, 9.38], tilt: 1 },
  clay: { ring: 0.2, dull: 1100, ratios: [1, 1.83, 2.7, 3.9, 5.6, 7.7], tilt: 0.8 },
  /** Not a thing but the meeting of two hard edges: the tick that is over before anything has begun to ring. */
  edge: { ring: 0.024, dull: 5200, ratios: [1, 1.37, 1.86, 2.61, 3.5], tilt: 0.25 },
} as const satisfies Record<string, Matter>

/** The notes of one particular object: `hz` is its lowest pitch, `loose` how irregular it is. */
export function body(matter: Matter, hz: number, rng: Rng, loose = 0.035, damp = 1): Mode[] {
  return matter.ratios.map((ratio, i) => {
    const pitch = hz * ratio * (i === 0 ? 1 : 1 + rng.range(-loose, loose))
    return {
      hz: pitch,
      ring: (damp * matter.ring) / (1 + (pitch / matter.dull) ** 1.3),
      gain: ratio ** -matter.tilt * rng.range(0.6, 1.15),
    }
  })
}

/** Splits every note into two that beat against each other, as cast bells and gongs do. */
export function doubled(modes: readonly Mode[], rng: Rng, slow: number, fast: number): Mode[] {
  return modes.flatMap((m) => {
    const apart = rng.range(slow, fast) / 2
    return [
      { hz: m.hz - apart, ring: m.ring, gain: m.gain * 0.74 },
      { hz: m.hz + apart, ring: m.ring * rng.range(0.8, 1), gain: m.gain * 0.32 },
    ]
  })
}
