import type { Rng } from '@/core/rng'
import { balance, BRIGHT, bubble, bump, DARK, ease, Filter, grains, hertz, lay, MELLOW, pink, resonate, scale, seamless, strike, swell, take, tape, wander, white, type Take } from './dsp'
import { body, MATTER } from './matter'

/**
 * Raw material for everything that goes on and on. No texture has an event the ear could
 * recognise when it comes round again, and players only ever hear overlapping random slices.
 */

const TURN = Math.PI * 2

/** Loudness all textures share, so the mixing desk can treat them alike. */
const LEVEL = 0.16

function loop(samples: Float32Array, rate: number, overlap = 1): Take {
  new Filter('high', rate, 24).over(samples)
  return take(rate, balance(seamless(samples, rate, overlap), rate, LEVEL))
}

/** Even, featureless air; filters give it its shape while it plays. */
export function air({ bright }: { bright: boolean }, rng: Rng): Take {
  const rate = bright ? BRIGHT : DARK
  const out = tape(rate, bright ? 8 : 13)
  const hiss = pink(rng)
  for (let i = 0; i < out.length; i++) out[i] = hiss()
  return loop(out, rate)
}

/** Sand on the move: countless dry grains, denser and thinner by turns. The wind lifts fine ones, a hull throws up heavy ones. */
export function drift({ heavy }: { heavy: boolean }, rng: Rng): Take {
  const out = tape(BRIGHT, 8)
  const slow = wander(rng, 400, 2.4)
  let level = 0.5
  let k = 0
  grains(out, BRIGHT, rng, () => {
    if (k++ % 8 === 0) level = 0.55 + 0.45 * slow()
    return 3600 * level
  }, 3600, heavy ? { low: 700, high: 6000, short: 0.0002, long: 0.0012, gain: 1, spread: 3 } : { low: 2100, high: 8200, short: 0.00014, long: 0.0008, gain: 1, spread: 3 })
  const hiss = white(rng)
  const band = heavy ? new Filter('band', BRIGHT, 1100, 0.4) : new Filter('band', BRIGHT, 4300, 0.7)
  for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + band.run(hiss()) * 0.05
  return loop(out, BRIGHT)
}

type Flow = 'stream' | 'riffle' | 'fall' | 'pool'

/** Radii of the bubbles that sing A, B, D or E, the four notes all regions share. */
const SUNG = [52, 57, 59, 62, 64, 69, 71, 74, 76, 81, 83, 86, 88, 93, 95].map((pitch) => 3.26 / hertz(pitch))

/**
 * Running water, built bubble by bubble. Most of the bubbles that are big enough to have a pitch
 * are tuned: nobody hears a chord in it, but the water never quarrels with the music, and a
 * stream that comes back brings a little of its own.
 */
export function flow({ kind }: { kind: Flow }, rng: Rng): Take {
  const rate = MELLOW
  const seconds = kind === 'pool' ? 15 : kind === 'riffle' ? 8 : 10
  const out = tape(rate, seconds)
  const drop = (at: number, radius: number, gain: number, rise: number, tuned: number): void => {
    if (rng.next() >= tuned) {
      bubble(out, rate, at, radius, gain, rise)
      return
    }
    let nearest = SUNG[0] as number
    for (const r of SUNG) if (Math.abs(Math.log(r / radius)) < Math.abs(Math.log(nearest / radius))) nearest = r
    bubble(out, rate, at, nearest * rng.range(0.997, 1.003), gain * 0.85, rise * 0.22, 1.6)
  }
  /** Bubbles per second of radius small..big (metres), and the share of them that is tuned. */
  const boil = (perSecond: number, small: number, big: number, loud: number, clumps: (t: number) => number, tuned = 0): void => {
    let t = 0
    while (t < seconds) {
      t += -Math.log(1 - rng.next()) / perSecond
      if (rng.next() < clumps(t)) drop(t, small * (big / small) ** rng.next(), loud * rng.next() ** 2, rng.range(0.01, 0.13), tuned)
    }
  }
  const pulse = (hz: number): ((t: number) => number) => {
    const points = Array.from({ length: Math.ceil(seconds * hz) + 2 }, () => rng.next() ** 1.6)
    return (t) => {
      const x = t * hz
      const i = Math.floor(x)
      return (points[i] ?? 0) + ((points[i + 1] ?? 0) - (points[i] ?? 0)) * ease(0, 1, x - i)
    }
  }
  const hiss = pink(rng)
  if (kind === 'stream') {
    boil(560, 0.0008, 0.0021, 0.32, () => 1)
    boil(150, 0.0019, 0.0048, 0.5, pulse(5), 0.6)
    boil(46, 0.0048, 0.0105, 0.62, pulse(2.6), 0.75)
    const band = new Filter('band', rate, 1150, 0.5)
    for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + band.run(hiss()) * 0.16
  } else if (kind === 'riffle') {
    const chatter = pulse(8)
    boil(980, 0.0007, 0.0017, 0.34, (t) => 0.35 + 0.65 * chatter(t))
    boil(230, 0.0015, 0.0036, 0.5, pulse(6.5), 0.6)
    boil(22, 0.0038, 0.0078, 0.5, pulse(4), 0.75)
    const band = new Filter('band', rate, 2100, 0.5)
    for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + band.run(hiss()) * 0.17
  } else if (kind === 'fall') {
    boil(900, 0.0009, 0.0034, 0.2, () => 1)
    boil(70, 0.004, 0.013, 0.42, pulse(3), 0.5)
    const roar = new Filter('low', rate, 420)
    const mist = pink(rng)
    const spray = new Filter('band', rate, 1300, 0.35)
    const heave = wander(rng, rate, 1.7)
    for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + roar.run(hiss()) * (0.8 + 0.25 * heave()) + spray.run(mist()) * 0.72
  } else {
    let t = 0.2
    const wash = new Filter('band', rate, 420, 0.7)
    const lap = tape(rate, seconds)
    while (t < seconds - 0.4) {
      const force = rng.range(0.3, 1)
      const bubbles = rng.int(4, 11)
      for (let i = 0; i < bubbles; i++) drop(t + rng.next() ** 1.4 * 0.5, 0.0032 * 3.4 ** rng.next(), force * rng.range(0.1, 0.5), rng.range(0.03, 0.12), 0.7)
      const from = Math.round((t - 0.16) * rate)
      for (let i = 0; i < 0.9 * rate; i++) if (from + i >= 0 && from + i < lap.length) lap[from + i] = (lap[from + i] as number) + force * bump(i / rate, 0.26, i / rate < 0.26 ? 0.1 : 0.17)
      t += rng.range(0.55, 1.5)
    }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + wash.run(hiss()) * (0.1 + 0.75 * (lap[i] as number))
  }
  return loop(out, rate)
}

/** Embers: sparse ticks, sudden handfuls, now and then a log that cracks. */
export function embers(_: object, rng: Rng): Take {
  const out = tape(MELLOW, 13)
  const bursts = Array.from({ length: 26 }, () => ({ at: rng.range(0, 13), width: rng.range(0.012, 0.07), level: rng.next() }))
  grains(out, MELLOW, rng, (t) => 9 + 150 * bursts.reduce((s, b) => s + b.level * bump(t, b.at, b.width), 0), 170, { low: 700, high: 5200, short: 0.0004, long: 0.0032, gain: 1, spread: 3.4 })
  for (let k = 0; k < 4; k++) {
    const at = 1 + k * 3 + rng.range(-0.5, 1)
    strike(out, MELLOW, at, body(MATTER.wood, rng.range(300, 420), rng, 0.08, 0.5), 0.0007, rng.range(0.5, 1))
  }
  const hiss = pink(rng)
  const draught = new Filter('band', MELLOW, 230, 0.5)
  const breath = wander(rng, MELLOW, 3.2)
  for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + draught.run(hiss()) * (0.3 + 0.22 * breath())
  new Filter('high', MELLOW, 24).over(out)
  // Crackle is all peaks: scaling by body would drown the hearth, so it keeps its own level.
  return take(MELLOW, scale(seamless(out, MELLOW, 1), 0.9))
}

/** Dry leaves and reeds touching. */
export function foliage(_: object, rng: Rng): Take {
  const out = tape(BRIGHT, 10)
  const slow = wander(rng, 500, 3.5)
  let level = 0.5
  let k = 0
  grains(out, BRIGHT, rng, () => {
    if (k++ % 6 === 0) level = Math.max(0.05, 0.42 + 0.58 * slow())
    return 1500 * level
  }, 1500, { low: 1700, high: 6800, short: 0.0006, long: 0.0032, gain: 1, spread: 3.2 })
  return loop(out, BRIGHT)
}

/** Canvas shivering in moving air: gusts of flaps, no two alike, with calm between them. */
export function canvas(_: object, rng: Rng): Take {
  const rate = DARK
  const seconds = 11
  const out = tape(rate, seconds)
  const hiss = pink(rng)
  const hum = new Filter('band', rate, 300, 0.7)
  for (let i = 0; i < out.length; i++) out[i] = hum.run(hiss()) * 0.16
  let t = 0
  while (t < seconds - 0.3) {
    const gust = rng.next() ** 0.7
    const quick = rng.range(0.055, 0.12)
    for (let flaps = rng.int(2, 9); flaps > 0 && t < seconds - 0.3; flaps--) {
      const cloth = new Filter('band', rate, rng.range(190, 420), 0.8)
      const edge = new Filter('band', rate, rng.range(700, 1500), 0.7)
      const force = gust * rng.range(0.25, 1)
      const fall = rng.range(0.018, 0.045)
      const from = Math.round(t * rate)
      for (let i = 0; i < 0.24 * rate; i++) {
        const n = hiss()
        out[from + i] = (out[from + i] as number) + (cloth.run(n) + 0.45 * edge.run(n)) * swell(i / rate, 0.007, fall) * force
      }
      t += quick * rng.range(0.7, 1.7)
    }
    t += rng.range(0.05, 0.75)
  }
  return loop(out, rate)
}

/** Insects of the day or of the night, singing on notes the music uses too. */
export function insects({ night }: { night: boolean }, rng: Rng): Take {
  const rate = MELLOW
  const seconds = 14
  const left = tape(rate, seconds)
  const right = tape(rate, seconds)
  const sing = (pan: number, voice: Float32Array, gain: number): void => {
    lay(left, rate, 0, voice, gain * Math.cos((pan * Math.PI) / 2))
    lay(right, rate, 0, voice, gain * Math.sin((pan * Math.PI) / 2))
  }
  /** How present one singer is at time t: they come and go by turns, never all silent at once. */
  let singer = 0
  const presence = (): ((t: number) => number) => {
    const offset = singer++ * 2.1 + rng.range(-0.4, 0.4)
    return (t) => ease(-0.55, 0.6, Math.sin((t / (seconds - 1)) * TURN + offset))
  }
  if (night) {
    const singers: Array<[pitch: number, pan: number, period: number, pulses: number, gain: number]> = [
      [107, 0.18, 0.62, 3, 1],
      [110, 0.82, 0.83, 4, 0.8],
      [112, 0.55, 1.13, 3, 0.5],
      [105, 0.36, 0.71, 2, 0.6],
    ]
    for (const [pitch, pan, period, pulses, gain] of singers) {
      const voice = tape(rate, seconds)
      const hz = hertz(pitch)
      const here = presence()
      for (let t = rng.range(0, period); t < seconds; t += period * rng.range(0.96, 1.05)) {
        for (let p = 0; p < pulses; p++) {
          const at = t + p * 0.034
          const from = Math.round(at * rate)
          const n = Math.round(0.021 * rate)
          const force = here(t) * (0.6 + 0.4 * ((p + 1) / pulses))
          for (let i = 0; i < n && from + i < voice.length; i++) {
            const x = i / n
            const s = Math.sin(TURN * hz * (i / rate) * (1 - 0.012 * x))
            voice[from + i] = (voice[from + i] as number) + s * Math.sin(Math.PI * x) ** 1.5 * force
          }
        }
      }
      sing(pan, voice, gain)
    }
    // One tree cricket far off, an even silver thread.
    const thread = tape(rate, seconds)
    const here = presence()
    for (let i = 0; i < thread.length; i++) {
      const t = i / rate
      thread[i] = Math.sin(TURN * hertz(100) * t) * (0.5 + 0.5 * Math.sin(TURN * 31 * t)) ** 2 * here(t)
    }
    sing(0.68, thread, 0.05)
  } else {
    // Three of them rub their wings by turns, in long breaths that swell and stop.
    for (const [hz, pan, beat, gain] of [[4150, 0.2, 74, 1], [4900, 0.82, 96, 0.6], [3550, 0.5, 58, 0.45]] as const) {
      const clicks = tape(rate, seconds)
      let t = rng.range(0, 2)
      while (t < seconds) {
        const length = rng.range(0.7, 2.4)
        const from = t
        while (t < from + length && t < seconds - 0.01) {
          const x = (t - from) / length
          clicks[Math.floor(t * rate)] = ease(0, 0.35, x) * (1 - ease(0.8, 1, x)) * rng.range(0.3, 1) * (rng.chance(0.5) ? 1 : -1)
          t += rng.range(0.82, 1.2) / (beat * (0.86 + 0.2 * x))
        }
        t += rng.range(0.5, 2.2)
      }
      sing(pan, resonate(clicks, rate, [{ hz, ring: 0.007, gain: 1 }, { hz: hz * 1.24, ring: 0.005, gain: 0.6 }, { hz: hz * 0.71, ring: 0.005, gain: 0.35 }]), gain * 7)
    }
    // Hoppers in the grass: tss-tss-tss.
    const hoppers = tape(rate, seconds)
    for (let t = 0.6; t < seconds - 0.6; t += rng.range(1, 2.6)) {
      const pulses = rng.int(3, 6)
      for (let p = 0; p < pulses; p++) {
        const chirp = tape(rate, 0.05)
        grains(chirp, rate, rng, (x) => 2600 * swell(x, 0.004, 0.012), 2600, { low: 5200, high: 9800, short: 0.0002, long: 0.0007, gain: 0.4, spread: 1.4 })
        lay(hoppers, rate, t + p * 0.072, chirp)
      }
    }
    sing(0.45, hoppers, 0.5)
  }
  const both = [left, right].map((c) => seamless(c, rate, 1))
  let top = 0
  for (const c of both) for (const v of c) top = Math.max(top, Math.abs(v))
  for (const c of both) for (let i = 0; i < c.length; i++) c[i] = ((c[i] as number) * 0.5) / top
  return take(rate, ...both)
}
