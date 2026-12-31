import type { Rng } from '@/core/rng'
import { BRIGHT, bump, contour, DARK, ease, Filter, finish, grains, hertz, lay, MELLOW, mix, pink, readWave, strike, swell, take, tape, wander, warm, wave, type Mode, type Take } from './dsp'
import { body, doubled, MATTER } from './matter'
import { breeze } from './steps'

/**
 * Signals people send across a landscape. Tuned ones use only A, B, D and E, the four notes
 * that every region's scale contains, so a signal never quarrels with the music.
 */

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

/** A horn's pressure decides its colour: soft is round, loud is brassy. Both share one phase. */
function brass(hz: number): { soft: Float32Array; loud: Float32Array } {
  const most = Math.min(26, Math.floor(4200 / hz))
  const throat = (h: number): number => 1 + 1.5 * bump(h * hz, 520, 210) + 1.6 * bump(h * hz, 1150, 380)
  return {
    soft: wave((h) => throat(h) * h ** -2.1, most, null),
    loud: wave((h) => throat(h) * h ** -0.7 * Math.exp((-h * hz) / 2100), most, null),
  }
}

interface Blow {
  at: number
  length: number
  hz: number
  /** 0..1 */
  force: number
}

/** Lips on a horn: each note is scooped up to its pitch, brightens, wavers and falls away. */
function blow(out: Float32Array, rate: number, rng: Rng, notes: readonly Blow[], late: number, tune: number): void {
  const lips = pink(rng)
  const breath = new Filter('band', rate, 900, 0.7)
  for (const n of notes) {
    const { soft, loud } = brass(n.hz)
    let phase = 0
    const from = Math.round((n.at + late) * rate)
    const count = Math.round((n.length + 0.28) * rate)
    for (let i = 0; i < count && from + i < out.length; i++) {
      const t = i / rate
      const p = ease(0, 0.055, t) * (0.72 + 0.28 * ease(0.05, 0.5, t)) * (1 - ease(n.length - 0.06, n.length + 0.26, t)) * n.force
      const waver = ease(0.45, 1.1, t) * Math.sin(t * 6.283 * 4.6 + late * 90)
      const bend = -0.9 * Math.exp(-t / 0.028) + 0.13 * waver - 0.7 * ease(n.length, n.length + 0.3, t)
      phase += (n.hz * 2 ** ((bend + tune) / 12)) / rate
      phase -= Math.floor(phase)
      const bright = p ** 1.4 * (1 + 0.08 * waver)
      const tone = readWave(soft, phase) * (1 - bright) + readWave(loud, phase) * bright * 0.6
      const air = breath.run(lips()) * (0.1 * p + 0.34 * bump(t, 0.02, 0.014) * n.force)
      out[from + i] = (out[from + i] as number) + tone * p + air
    }
  }
}

/** The watch horn: the first two notes of the world's melody, a call that opens upwards. */
export function hornCall(_: object, rng: Rng): Take {
  const rate = MELLOW
  const out = tape(rate, 2.7)
  const call: Blow[] = [
    { at: 0.008, length: 0.27, hz: hertz(50), force: 0.8 },
    { at: 0.33, length: 1.55, hz: hertz(57), force: 1 },
  ]
  blow(out, rate, rng, call, 0, 0)
  blow(out, rate, rng, call, 0.014, 0.07)
  new Filter('low', rate, 3400).over(out)
  return take(rate, finish(warm(out, 0.5), rate, 1, 0.004, 0.25))
}

/** A great flat gong: the blow is dark, then the metal wakes up and shimmers. */
export function gongStroke(_: object, rng: Rng): Take {
  const rate = DARK
  const out = tape(rate, 10)
  const swelling: Mode[] = []
  let hz = 57
  while (hz < 3600) {
    const gain = (hz / 57) ** -0.26 * rng.range(0.2, 1)
    const ring = 11 / (1 + (hz / 520) ** 0.95)
    swelling.push({ hz, ring, gain })
    // The same note taken away again with a shorter ring makes it rise from nothing.
    swelling.push({ hz, ring: Math.min(ring * 0.6, 0.05 + 2.1 * (hz / 1500) ** 0.8), gain: -gain })
    hz += 24 * rng.range(0.55, 1.6) * (1 + hz / 2600)
  }
  strike(out, rate, 0.004, swelling, 0.0001, 0.2)
  strike(out, rate, 0.004, doubled([{ hz: 73.4, ring: 9, gain: 0.8 }, { hz: 110.4, ring: 7, gain: 1 }, { hz: 164.4, ring: 5, gain: 0.9 }, { hz: 219.1, ring: 4, gain: 0.6 }], rng, 0.4, 1.4), 0.002, 0.5)
  lay(out, rate, 0, dull(rng, rate, 0.4, 170, (t) => swell(t - 0.004, 0.004, 0.05)), 0.9)
  return take(rate, finish(out, rate, 1, 0.003, 3))
}

/** Muffled noise at any rate, for mallets and skins. */
export function dull(rng: Rng, rate: number, seconds: number, hz: number, envelope: (t: number) => number): Float32Array {
  const out = tape(rate, seconds)
  const hiss = pink(rng)
  const low = new Filter('low', rate, hz)
  for (let i = 0; i < out.length; i++) out[i] = low.run(hiss()) * envelope(i / rate) * 3
  return out
}

const LADDER = [57, 59, 62, 64, 69, 71, 74, 76] as const

/** A bowl-shaped bell, clear and round. `step` walks up the shared notes A B D E, 0 to 7 and beyond. */
export function bowl({ step }: { step: number }, rng: Rng): Take {
  const octave = Math.floor(step / LADDER.length)
  const hz = hertz((LADDER[step - octave * LADDER.length] as number) + octave * 24)
  const rate = MELLOW
  const ring = 7 * (220 / hz) ** 0.4
  const out = tape(rate, Math.min(7, ring + 0.5))
  const modes: Mode[] = [
    { hz: hz / 2, ring: ring * 0.5, gain: 0.22 },
    { hz, ring, gain: 1 },
    { hz: hz * 2.71, ring: ring * 0.7, gain: 0.78 },
    { hz: hz * 5.15, ring: ring * 0.4, gain: 0.46 },
    { hz: hz * 8.2, ring: ring * 0.2, gain: 0.24 },
    { hz: hz * 11.8, ring: ring * 0.11, gain: 0.14 },
  ]
  strike(out, rate, 0.004, doubled(modes, rng, 0.5, 1.6), 0.0006, 0.8)
  strike(out, rate, 0.004, body(MATTER.wood, 190, rng, 0.05, 0.5), 0.0012, 0.2)
  return take(rate, finish(out, rate, 1, 0.002, 1.6))
}

/**
 * Six alarms that share nothing: material, register, rhythm and direction all differ, so that
 * a hum in one's head is enough to tell them apart. Only their loudness is the same.
 */
const ALARMS: ReadonlyArray<(rng: Rng) => Take> = [
  // Wooden clapper: knock-knock-knock, knock-knock-knock.
  (rng) => {
    const out = tape(BRIGHT, 1.7)
    for (let k = 0; k < 6; k++) {
      const at = 0.01 + k * 0.118 + (k > 2 ? 0.34 : 0)
      strike(out, BRIGHT, at, body(MATTER.wood, k % 3 === 2 ? 440 : 494, rng, 0.02, 0.9), 0.0006, 0.9)
      strike(out, BRIGHT, at, body(MATTER.wood, 205, rng, 0.03, 0.7), 0.0011, 0.5)
      lay(out, BRIGHT, at - 0.002, breeze(rng, 0.03, 1900, 0.8, (t) => swell(t - 0.002, 0.0005, 0.004), 6000), 0.4)
    }
    return take(BRIGHT, finish(warm(finish(out, BRIGHT, 1, 0.002, 0.3), 2.2), BRIGHT))
  },
  // Pressure whistle: two breathy pipes that climb.
  (rng) => {
    const rate = BRIGHT
    const out = tape(rate, 1.75)
    const hiss = pink(rng)
    const chiff = new Filter('band', rate, 1000, 6)
    const steam = new Filter('band', rate, 3400, 0.8)
    for (const at of [0.01, 0.82]) {
      let phase = 0
      for (let i = 0; i < 0.78 * rate; i++) {
        const t = i / rate
        const p = ease(0, 0.05, t) * (1 - ease(0.5, 0.74, t))
        const hz = hertz(mix(74, 81, ease(0.02, 0.44, t))) * (1 + 0.006 * Math.sin(t * 6.283 * 17))
        phase += hz / rate
        if (i % 32 === 0) chiff.tune(hz, 6)
        const n = hiss()
        const x = phase * Math.PI * 2
        out[Math.round(at * rate) + i] = p * (0.62 * Math.sin(x) + 0.16 * Math.sin(2 * x) + 0.09 * Math.sin(3 * x) + 1.5 * chiff.run(n) * 1.1 + 0.5 * steam.run(n))
      }
    }
    return take(rate, finish(out, rate, 1, 0.004, 0.1))
  },
  // Hand bell shaken hard.
  (rng) => {
    const out = tape(BRIGHT, 2.1)
    let at = 0.01
    for (let k = 0; k < 15; k++) {
      const hz = hertz(k % 2 ? 83 : 86)
      strike(out, BRIGHT, at, doubled([{ hz, ring: 0.55, gain: 1 }, { hz: hz * 2.4, ring: 0.32, gain: 0.5 }, { hz: hz * 4.1, ring: 0.16, gain: 0.25 }], rng, 3, 9), 0.0005, 0.5 * (k % 2 ? 0.75 : 1) * (k > 11 ? 0.7 : 1))
      at += 0.092 * rng.range(0.94, 1.06)
    }
    return take(BRIGHT, finish(out, BRIGHT, 1, 0.002, 0.5))
  },
  // Bass reed: two short blasts and a long one that has sunk.
  (rng) => {
    const rate = MELLOW
    const out = tape(rate, 1.85)
    const notes = [{ at: 0.01, pitch: 50, length: 0.13 }, { at: 0.31, pitch: 50, length: 0.13 }, { at: 0.61, pitch: 45, length: 0.98 }]
    for (const n of notes) {
      const hz = hertz(n.pitch)
      const reed = wave((h) => h ** -0.7 * (1 + 2.6 * bump(h * hz, 640, 210) + 1.4 * bump(h * hz, 1250, 300)) * Math.exp((-h * hz) / 1700), Math.floor(4200 / hz), null)
      for (const cents of [-22, 19]) {
        let phase = rng.next()
        for (let i = 0; i < (n.length + 0.2) * rate; i++) {
          const t = i / rate
          phase += (hz * 2 ** ((cents / 100 - 0.5 * Math.exp(-t / 0.05)) / 12)) / rate
          phase -= Math.floor(phase)
          const k = Math.round(n.at * rate) + i
          if (k < out.length) out[k] = (out[k] as number) + readWave(reed, phase) * ease(0, 0.035, t) * (1 - ease(n.length - 0.05, n.length + 0.12, t)) * (0.82 + 0.18 * Math.sin(t * 6.283 * 24))
        }
      }
    }
    return take(rate, finish(warm(out, 0.4), rate, 1, 0.004, 0.1))
  },
  // Wooden rattle swung in three bursts.
  (rng) => {
    const out = tape(BRIGHT, 1.65)
    for (let b = 0; b < 3; b++) {
      const pace = contour([[0, 20], [0.12, 34], [0.3, 27]])
      let t = 0
      while (t < 0.3) {
        const at = 0.01 + b * 0.49 + t
        const force = Math.sin(Math.PI * Math.min(1, (t + 0.04) / 0.34))
        strike(out, BRIGHT, at, body(MATTER.wood, rng.range(610, 760), rng, 0.08, 0.36), 0.0004, 0.55 * force)
        strike(out, BRIGHT, at, body(MATTER.iron, rng.range(1500, 1800), rng, 0.08, 0.03), 0.0003, 0.2 * force)
        lay(out, BRIGHT, at - 0.001, breeze(rng, 0.02, 2900, 0.8, (x) => swell(x - 0.001, 0.0004, 0.003), 7000), 0.4 * force)
        t += rng.range(0.9, 1.1) / pace(t)
      }
    }
    return take(BRIGHT, finish(warm(finish(out, BRIGHT, 1, 0.002, 0.15), 2.6), BRIGHT))
  },
  // Glass: five slow drops down a wide stair.
  (rng) => {
    const out = tape(BRIGHT, 2.2)
    for (const [k, pitch] of [100, 95, 93, 88, 86].entries()) {
      const hz = hertz(pitch)
      const at = 0.01 + k * 0.22
      strike(out, BRIGHT, at, doubled([{ hz, ring: 1.3, gain: 1 }, { hz: hz * 2.32, ring: 0.4, gain: 0.32 }, { hz: hz * 4.25, ring: 0.14, gain: 0.14 }], rng, 1, 3), 0.0007, 0.6)
      grains(out, BRIGHT, rng, (t) => 700 * bump(t, at + 0.004, 0.003), 700, { low: 3000, high: 8000, short: 0.0005, long: 0.002, gain: 0.08, spread: 1.5 })
    }
    return take(BRIGHT, finish(out, BRIGHT, 1, 0.002, 0.6))
  },
]

/** One of six signals that nobody can mistake for another. */
export function alarmCall({ kind }: { kind: number }, rng: Rng): Take {
  return (ALARMS[((Math.round(kind) % ALARMS.length) + ALARMS.length) % ALARMS.length] as (rng: Rng) => Take)(rng)
}

/** A thumb-piano tongue on its little box: the material of the interface. */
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

/** The interface answers like a small wooden instrument: a fingertip, a rising fifth, a falling one. */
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
