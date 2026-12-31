import type { Rng } from '@/core/rng'
import { balance, bump, DARK, ease, Filter, finish, follow, hertz, hum, lay, limit, MELLOW, mix, pink, readWave, resonate, strike, swell, take, tape, wander, wave, type Mode, type Take } from './dsp'
import { body, MATTER } from './matter'
import { dull } from './signals'

/**
 * The orchestra. Every note is baked on its own, at its own pitch, length and force, so no
 * two are copies. All leave here equally loud; the score decides the rest.
 */
export type Instrument = 'pluck' | 'glass' | 'flute' | 'drum' | 'bar' | 'organ' | 'choir' | 'viol'

/** One note, as any instrument understands it. */
export interface Tone {
  instrument: Instrument
  /** MIDI note number. */
  pitch: number
  /** Seconds until the player lets go; the ring comes on top. */
  length: number
  /** 0..1, changes colour as well as loudness. */
  force: number
}

/** Seconds a note goes on after the player has let go of it; short notes are damped sooner. */
export const TAIL: Record<Instrument, (length: number) => number> = {
  pluck: (length) => mix(0.3, 1.25, ease(0.2, 0.6, length)),
  glass: (length) => Math.min(1.7, 0.6 + length * 0.6),
  flute: () => 0.34,
  drum: () => 0,
  bar: () => 1.9,
  organ: () => 0.42,
  choir: (length) => Math.min(1.5, 0.5 + length * 0.5),
  viol: () => 0.75,
}

const TURN = Math.PI * 2
/** Slow things (pressure, vibrato) are worked out once per this many samples. */
const BLOCK = 32

/** Gut string plucked with the thumb: a wave running round a loop that slowly eats its high notes. */
function string(hz: number, seconds: number, ring: number, force: number, rng: Rng): Float32Array {
  const rate = MELLOW
  const out = tape(rate, seconds)
  const period = rate / hz
  const soak = mix(0.4, 0.2, force)
  const size = Math.floor(period - soak - 0.2)
  const rest = period - soak - size
  const turnIn = (1 - rest) / (1 + rest)
  const keep = 0.001 ** (1 / (hz * ring))
  const spot = rng.range(0.2, 0.27)
  const line = new Float32Array(size)
  for (let i = 0; i < size; i++) line[i] = (i < spot * size ? 1 - spot : -spot) + rng.range(-0.09, 0.09)
  // The thumb is soft: it rounds the corner it leaves in the string.
  const soft = Math.max(1, Math.round(rate / mix(2300, 5200, force)))
  for (let pass = 0; pass < 2; pass++) {
    const copy = line.slice()
    for (let i = 0; i < size; i++) {
      let sum = 0
      for (let k = 0; k < soft; k++) sum += copy[(i + k) % size] as number
      line[i] = sum / soft
    }
  }
  let at = 0
  // The loop has no beginning: whatever comes before its first point is its last one.
  let before = line[size - 1] as number
  let x1 = before
  let y1 = before
  for (let i = 0; i < out.length; i++) {
    const now = line[at] as number
    out[i] = now
    const x = keep * ((1 - soak) * now + soak * before)
    before = now
    const y = turnIn * (x - y1) + x1
    x1 = x
    y1 = y
    line[at] = y
    at = at + 1 === size ? 0 : at + 1
  }
  return out
}

const LUTE: readonly Mode[] = [
  { hz: 104, ring: 0.2, gain: 0.8 },
  { hz: 196, ring: 0.17, gain: 1 },
  { hz: 287, ring: 0.13, gain: 0.8 },
  { hz: 432, ring: 0.1, gain: 0.7 },
  { hz: 710, ring: 0.07, gain: 0.5 },
  { hz: 1180, ring: 0.05, gain: 0.3 },
]

/** Several players on one note, each with a slightly different idea of it. */
interface Players {
  many: number
  /** Spread in cents. */
  apart: number
  /** Swings per second and depth in cents. */
  waver: readonly [number, number]
  /** Seconds before the waver sets in. */
  after: number
  /** Latest entry in seconds. */
  late: number
}

function ensemble(out: Float32Array, rate: number, hz: number, table: Float32Array, envelope: (t: number) => number, p: Players, rng: Rng): void {
  for (let k = 0; k < p.many; k++) {
    const cents = p.many === 1 ? 0 : ((k / (p.many - 1)) * 2 - 1) * p.apart + rng.range(-1.5, 1.5)
    const swing = p.waver[0] * rng.range(0.9, 1.1)
    const depth = p.waver[1] * rng.range(0.75, 1.2)
    const start = rng.next() * TURN
    const late = k === 0 ? 0 : rng.range(0, p.late)
    const drift = wander(rng, rate / BLOCK, 0.9)
    const share = 1 / p.many ** 0.6
    let phase = rng.next()
    let from = 0
    for (let i = 0; i < out.length; i += BLOCK) {
      const t = i / rate - late
      const to = t <= 0 ? 0 : envelope(t) * share
      const step = (hz * 2 ** ((cents + 2.2 * drift() + depth * ease(p.after, p.after + 0.7, t) * Math.sin(TURN * swing * t + start)) / 1200)) / rate
      const n = Math.min(BLOCK, out.length - i)
      for (let j = 0; j < n; j++) {
        phase += step
        phase -= Math.floor(phase)
        out[i + j] = (out[i + j] as number) + readWave(table, phase) * (from + ((to - from) * j) / BLOCK)
      }
      from = to
    }
  }
}

/** Fades that arrive and leave on curves, never on corners. */
function breathing(rise: number, length: number, fall: number, hold = 1): (t: number) => number {
  return (t) => ease(0, rise, t) * mix(1, hold, ease(rise, length, t)) * (1 - ease(length, length + fall, t))
}

const PLAY: Record<Instrument, (tone: Tone, hz: number, rng: Rng) => Take> = {
  pluck({ length, force }, hz, rng) {
    const ring = limit(5.6 * (110 / hz) ** 0.55, 1.3, 7)
    // A grace note is damped by the finger that plays the next one.
    const seconds = Math.min(ring * 0.95, length + TAIL.pluck(length))
    const out = string(hz * 1.0004, seconds, ring, force, rng)
    lay(out, MELLOW, 0, string(hz * 0.9995, seconds, ring * 0.7, force * 0.8, rng), 0.7)
    const box = resonate(out, MELLOW, LUTE)
    for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) * 0.8 + (box[i] as number) * 2.6
    lay(out, MELLOW, 0, dull(rng, MELLOW, 0.06, 1900, (t) => swell(t, 0.0015, 0.007)), 0.05 + 0.1 * force)
    follow(out, MELLOW, (t) => 1 - ease(Math.min(length + 0.1, seconds * 0.6), seconds, t))
    return take(MELLOW, finish(out, MELLOW, 1, 0.0035, 0.2))
  },
  glass({ length, force }, hz, rng) {
    const rate = MELLOW
    const fall = TAIL.glass(length)
    const out = tape(rate, length + fall + 0.1)
    const rise = limit(0.42 * (520 / hz) ** 0.3, 0.2, 0.7) * mix(1.3, 0.8, force)
    // A second glass hums along a hair sharper, just enough to make the first one shimmer.
    for (const [ratio, gain] of [[1, 1], [2, 0.13], [3, 0.055], [4.02, 0.03]] as const) {
      if (hz * ratio > rate * 0.42) continue
      hum(out, rate, hz * ratio * 0.9995, gain, rng.next())
      hum(out, rate, hz * ratio * 1.0011, gain * 0.28, rng.next())
    }
    const rub = pink(rng)
    const skin = new Filter('band', rate, hz * 1.5, 1.2)
    for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + skin.run(rub()) * 0.09
    const turn = rng.range(3.4, 4.4)
    const envelope = breathing(rise, Math.max(rise, length), fall, 0.82)
    follow(out, rate, (t) => envelope(t) * (1 + 0.1 * Math.sin(TURN * turn * t)))
    return take(rate, finish(out, rate, 1, 0.01, 0.3))
  },
  flute({ length, force }, hz, rng) {
    const rate = MELLOW
    const out = tape(rate, length + 0.5)
    const breath = pink(rng)
    const pipe = [1, 2, 3].map((h) => new Filter('band', rate, hz * h, 9))
    const lips = new Filter('band', rate, limit(hz * 5, 1800, 5200), 0.6)
    const sway = rng.range(4.3, 5)
    const drift = wander(rng, rate / BLOCK, 1.6)
    const fall = TAIL.flute(length)
    const pressure = breathing(0.09, Math.max(0.12, length), fall, 0.9)
    let phase = 0
    let p = 0
    let chiff = 0
    for (let i = 0; i < out.length; i += BLOCK) {
      const t = (i + BLOCK) / rate
      const waver = ease(0.45, 1.3, t) * Math.sin(TURN * sway * t)
      const nextP = pressure(t) * (1 + 0.1 * waver) * mix(0.75, 1, force)
      const nextChiff = bump(t, 0.035, 0.022)
      const bend = -0.75 * Math.exp(-t / 0.034) + 0.15 * waver + 0.05 * drift() - 0.45 * ease(length, length + fall, t)
      const step = (hz * 2 ** (bend / 12)) / rate
      const n = Math.min(BLOCK, out.length - i)
      for (let j = 0; j < n; j++) {
        phase += step
        const a = TURN * phase
        const x = j / BLOCK
        const q = p + (nextP - p) * x
        const c = chiff + (nextChiff - chiff) * x
        const air = breath()
        let wind = lips.run(air) * 0.2
        for (const f of pipe) wind += f.run(air) * 0.8
        out[i + j] = q * (Math.sin(a) + 0.42 * q * Math.sin(2 * a + 0.4) + 0.24 * q * q * Math.sin(3 * a + 1.1) + 0.07 * q * q * Math.sin(4 * a)) + wind * (0.36 * q + 0.55 * c) + 0.22 * c * Math.sin(3 * a)
      }
      p = nextP
      chiff = nextChiff
    }
    return take(rate, finish(out, rate, 1, 0.004, 0.12))
  },
  drum({ force }, hz, rng) {
    const rate = DARK
    const deep = hz < 110
    const out = tape(rate, deep ? 1.3 : 0.5)
    const ring = deep ? 0.19 : 0.06
    let phase = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / rate
      phase += (hz * (1 + (0.1 + 0.16 * force) * Math.exp(-t / 0.04))) / rate
      out[i] = Math.sin(TURN * phase) * swell(t, 0.0035, ring)
    }
    const skin = [1.594, 2.136, 2.296, 2.653, 2.918, 3.6, 4.3, 5.2].map((r, i) => ({ hz: hz * r * rng.range(0.985, 1.015), ring: (deep ? 0.62 : 0.17) / (1 + i * 0.3), gain: 0.62 / (1 + i * 0.22) }))
    strike(out, rate, 0.001, skin, mix(0.0034, 0.0009, force), 1.1)
    lay(out, rate, 0, dull(rng, rate, 0.14, deep ? 950 : 3200, (t) => swell(t, 0.001, deep ? 0.013 : 0.007)), deep ? 0.75 : 0.95)
    return take(rate, finish(out, rate, 1, 0.003, 0.25))
  },
  bar({ length, force }, hz, rng) {
    const ring = limit(5.2 * (440 / hz) ** 0.5, 1.8, 7)
    const out = tape(MELLOW, Math.min(ring * 0.9, length + TAIL.bar(length)))
    // Two bars a few beats apart, as in a village orchestra: the metal seems to breathe.
    const beat = rng.range(2.4, 3.2)
    for (const [off, gain] of [[0, 1], [beat, 0.42]] as const) {
      strike(out, MELLOW, off ? 0.004 : 0.001, [
        { hz: hz + off, ring, gain: 1 },
        { hz: (hz + off) * 2.756, ring: ring * 0.36, gain: 0.5 },
        { hz: (hz + off) * 5.404, ring: ring * 0.13, gain: 0.32 },
        { hz: (hz + off) * 8.933, ring: ring * 0.06, gain: 0.18 },
      ], mix(0.0017, 0.0007, force), gain)
    }
    strike(out, MELLOW, 0.001, body(MATTER.wood, 205, rng, 0.05, 0.6), 0.0018, 0.14)
    return take(MELLOW, finish(out, MELLOW, 1, 0.002, 1.2))
  },
  organ({ length, force }, hz, rng) {
    const rate = MELLOW
    const out = tape(rate, length + 0.6)
    const reed = wave((h) => h ** -0.95 * (1 + 0.9 * bump(h * hz, 560, 220) + 0.5 * bump(h * hz, 1300, 420)) * Math.exp((-h * hz) / mix(1300, 2300, force)), Math.min(30, Math.floor(6000 / hz)), rng)
    const bellows = wander(rng, 1000, 0.6)
    let push = 0
    const envelope = breathing(0.16, Math.max(0.2, length), TAIL.organ(length))
    ensemble(out, rate, hz, reed, envelope, { many: 3, apart: 4.5, waver: [5, 0], after: 9, late: 0.03 }, rng)
    ensemble(out, rate, hz * 2, reed, (t) => 0.22 * envelope(t), { many: 1, apart: 0, waver: [5, 0], after: 9, late: 0 }, rng)
    const wind = pink(rng)
    const slot = new Filter('band', rate, 1700, 0.7)
    for (let i = 0; i < out.length; i++) {
      if (i % 32 === 0) push = 1 + 0.09 * bellows()
      out[i] = ((out[i] as number) + slot.run(wind()) * 0.03 * envelope(i / rate)) * push
    }
    return take(rate, finish(out, rate, 1, 0.01, 0.15))
  },
  choir({ length, force }, hz, rng) {
    const rate = DARK
    const fall = TAIL.choir(length)
    const out = tape(rate, length + fall + 0.2)
    const open = rng.range(0, 1)
    const mouth = (f: number): number => 0.08 + bump(f, mix(330, 470, open), 120) + 0.62 * bump(f, mix(760, 960, open), 170) + 0.16 * bump(f, 2500, 330)
    const folds = wave((h) => h ** -0.75 * mouth(h * hz), Math.min(24, Math.floor(3400 / hz)), rng)
    const rise = mix(1.1, 0.65, force)
    const envelope = breathing(Math.min(rise, length * 0.6), Math.max(rise, length), fall, 0.9)
    ensemble(out, rate, hz, folds, envelope, { many: 7, apart: 11, waver: [5, 13], after: 0.5, late: 0.16 }, rng)
    const sigh = pink(rng)
    const throat = new Filter('band', rate, 820, 0.8)
    for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + throat.run(sigh()) * 0.09 * envelope(i / rate)
    new Filter('low', rate, 2300).over(out)
    return take(rate, finish(out, rate, 1, 0.02, 0.4))
  },
  viol({ length, force }, hz, rng) {
    const rate = DARK
    const out = tape(rate, length + 0.9)
    const chest = (f: number): number => 0.5 + 0.9 * bump(f, 220, 70) + 0.8 * bump(f, 430, 110) + 0.5 * bump(f, 900, 240)
    const bowed = wave((h) => chest(h * hz) / h, Math.min(36, Math.floor(4200 / hz)), rng)
    const envelope = breathing(mix(0.5, 0.2, force), Math.max(0.5, length), TAIL.viol(length), 0.9)
    ensemble(out, rate, hz, bowed, envelope, { many: 4, apart: 6, waver: [5.2, 7], after: 0.6, late: 0.05 }, rng)
    const rosin = pink(rng)
    const hair = new Filter('band', rate, 2100, 0.8)
    for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + hair.run(rosin()) * 0.07 * envelope(i / rate)
    new Filter('low', rate, mix(1100, 1900, force)).over(out)
    return take(rate, finish(out, rate, 1, 0.01, 0.3))
  },
}

/** Plays one note. */
export function note(tone: Tone, rng: Rng): Take {
  const t = PLAY[tone.instrument](tone, hertz(tone.pitch), rng)
  for (const c of t.channels) balance(c, t.rate, 0.2)
  return t
}

/**
 * The stillness under concentrated work: open fifths that neither begin nor end. Every
 * partial closes a whole number of turns in the loop, so it repeats without a seam; nothing
 * in it moves by more than a breath, and it is the same for everybody.
 */
export function stillness({ pitch }: { pitch: number }, rng: Rng): Take {
  const rate = DARK
  const seconds = 12
  const ears = [0, 1].map(() => tape(rate, seconds))
  const whole = (hz: number): number => Math.round(hz * seconds) / seconds
  // Root, fifth, octave, twelfth, two octaves, and faint colours above; no two share a pitch.
  const partials = [[1, 0.8], [1.5, 0.6], [2, 0.62], [3, 0.34], [4, 0.2], [4.5, 0.07], [5, 0.05], [6, 0.08], [8, 0.035], [9, 0.018]] as const
  partials.forEach(([ratio, gain], k) => {
    const hz = whole(hertz(pitch) * ratio)
    const slow = (1 + (k % 3)) / seconds
    const phase = rng.next()
    const turn = rng.next()
    ears.forEach((ear, side) => {
      const apart = side * (0.04 + 0.022 * k)
      hum(ear, rate, hz, gain, phase + apart)
      // Two faint neighbours let each tone breathe by a few hundredths.
      hum(ear, rate, hz + slow, gain * 0.05, phase + apart + turn)
      hum(ear, rate, hz - slow, gain * 0.05, phase + apart - turn)
    })
  })
  for (const ear of ears) balance(ear, rate, 0.2)
  return take(rate, ...ears)
}
