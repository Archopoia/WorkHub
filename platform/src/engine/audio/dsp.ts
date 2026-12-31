import type { Rng } from '@/core/rng'

/**
 * Sample maths shared by all recipes. Pure: numbers in, samples out, no browser needed,
 * so sounds can be baked in a worker and examined from a script.
 */

/** A finished piece of sound, one array of samples per channel. */
export interface Take {
  rate: number
  channels: Float32Array[]
}

/** Baking rates: bright for things with sparkle, mellow for music, dark for long low sounds. */
export const BRIGHT = 48000
export const MELLOW = 32000
export const DARK = 24000

const TAU = Math.PI * 2

/** An empty stretch of samples. */
export function tape(rate: number, seconds: number): Float32Array {
  return new Float32Array(Math.max(1, Math.round(rate * seconds)))
}

/** Wraps one or two finished channels. */
export function take(rate: number, ...channels: Float32Array[]): Take {
  return { rate, channels }
}

/** Frequency of a MIDI note number, fractions allowed. */
export function hertz(pitch: number): number {
  return 440 * 2 ** ((pitch - 69) / 12)
}

/** The point `t` of the way from a to b. */
export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Keeps x between two bounds. What is not a number becomes the lower one: a single NaN would silence the desk for good. */
export function limit(x: number, lo: number, hi: number): number {
  return x > lo ? (x < hi ? x : hi) : lo
}

/** Smooth 0..1 step between two values of x. */
export function ease(lo: number, hi: number, x: number): number {
  const t = limit((x - lo) / (hi - lo), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Bell-shaped bump around `centre`; `width` is its standard deviation. */
export function bump(t: number, centre: number, width: number): number {
  const d = (t - centre) / width
  return Math.exp(-0.5 * d * d)
}

/** Quick rise, slow fall, peak near 1; both are time constants in seconds. */
export function swell(t: number, rise: number, fall: number): number {
  return t <= 0 ? 0 : (1 - Math.exp(-t / rise)) * Math.exp(-t / fall)
}

/** Smooth curve through [time, value] points, for contours of pitch, colour and loudness. */
export function contour(points: ReadonlyArray<readonly [number, number]>): (t: number) => number {
  let k = 0
  return (t) => {
    const last = points.length - 1
    if (k > 0 && t < (points[k] as readonly [number, number])[0]) k = 0
    while (k < last && t >= (points[k + 1] as readonly [number, number])[0]) k++
    const [t0, v0] = points[k] as readonly [number, number]
    if (k === last || t <= t0) return v0
    const [t1, v1] = points[k + 1] as readonly [number, number]
    return mix(v0, v1, ease(t0, t1, t))
  }
}

type FilterShape = 'low' | 'high' | 'band' | 'peak' | 'lowShelf' | 'highShelf'

/** Second-order filter that can be retuned while it runs. */
export class Filter {
  private b0 = 1
  private b1 = 0
  private b2 = 0
  private a1 = 0
  private a2 = 0
  private z1 = 0
  private z2 = 0

  constructor(
    private readonly shape: FilterShape,
    private readonly rate: number,
    hz: number,
    q = Math.SQRT1_2,
    gain = 0,
  ) {
    this.tune(hz, q, gain)
  }

  tune(hz: number, q = Math.SQRT1_2, gain = 0): this {
    const w = (TAU * limit(hz, 5, this.rate * 0.48)) / this.rate
    const c = Math.cos(w)
    const alpha = Math.sin(w) / (2 * q)
    const a = 10 ** (gain / 40)
    const root = 2 * Math.sqrt(a) * alpha
    let a0 = 1 + alpha
    this.a1 = -2 * c
    this.a2 = 1 - alpha
    if (this.shape === 'low') {
      this.b1 = 1 - c
      this.b0 = this.b2 = this.b1 / 2
    } else if (this.shape === 'high') {
      this.b1 = -(1 + c)
      this.b0 = this.b2 = -this.b1 / 2
    } else if (this.shape === 'band') {
      this.b0 = alpha
      this.b1 = 0
      this.b2 = -alpha
    } else if (this.shape === 'peak') {
      this.b0 = 1 + alpha * a
      this.b1 = this.a1
      this.b2 = 1 - alpha * a
      a0 = 1 + alpha / a
      this.a2 = 1 - alpha / a
    } else {
      const s = this.shape === 'lowShelf' ? 1 : -1
      this.b0 = a * (a + 1 - s * (a - 1) * c + root)
      this.b1 = s * 2 * a * (a - 1 - s * (a + 1) * c)
      this.b2 = a * (a + 1 - s * (a - 1) * c - root)
      a0 = a + 1 + s * (a - 1) * c + root
      this.a1 = -s * 2 * (a - 1 + s * (a + 1) * c)
      this.a2 = a + 1 + s * (a - 1) * c - root
    }
    this.b0 /= a0
    this.b1 /= a0
    this.b2 /= a0
    this.a1 /= a0
    this.a2 /= a0
    return this
  }

  run(x: number): number {
    const y = this.b0 * x + this.z1
    this.z1 = this.b1 * x - this.a1 * y + this.z2
    this.z2 = this.b2 * x - this.a2 * y
    return y
  }

  /** Filters a whole stretch in place. */
  over(samples: Float32Array): Float32Array {
    for (let i = 0; i < samples.length; i++) samples[i] = this.run(samples[i] as number)
    return samples
  }
}

/** White noise, one sample per call. */
export function white(rng: Rng): () => number {
  return () => rng.next() * 2 - 1
}

/** Pink noise (equal energy per octave), one sample per call, roughly within -1..1. */
export function pink(rng: Rng): () => number {
  let a = 0
  let b = 0
  let c = 0
  return () => {
    const w = rng.next() * 2 - 1
    a = 0.99765 * a + w * 0.099046
    b = 0.963 * b + w * 0.2965164
    c = 0.57 * c + w * 1.0526913
    return (a + b + c + w * 0.1848) * 0.32
  }
}

/** Slow random drift between -1 and 1 that turns over about `hz` times a second. */
export function wander(rng: Rng, rate: number, hz: number): () => number {
  const step = hz / rate
  let phase = 1
  let from = 0
  let to = rng.range(-1, 1)
  return () => {
    phase += step
    if (phase >= 1) {
      phase -= Math.floor(phase)
      from = to
      to = rng.range(-1, 1)
    }
    return from + (to - from) * phase * phase * (3 - 2 * phase)
  }
}

/** One way in which a body rings: pitch, seconds to fade by 60 dB, loudness. */
export interface Mode {
  hz: number
  ring: number
  gain: number
}

/**
 * Strikes a body. `contact` is how long the touch lasts in seconds: felt and flesh are long
 * and round, metal on metal is short and bright.
 */
export function strike(out: Float32Array, rate: number, at: number, modes: readonly Mode[], contact: number, gain = 1): void {
  const start = Math.max(0, Math.round(at * rate))
  const soft = Math.max(1, Math.round(contact * rate))
  for (const m of modes) {
    if (m.hz > rate * 0.45) continue
    const w = (TAU * m.hz) / rate
    const r = 0.001 ** (1 / (m.ring * rate))
    const c = 2 * r * Math.cos(w)
    const d = r * r
    const muffled = m.hz * contact * 1.7
    let before = 0
    let now = (gain * m.gain * r * Math.sin(w)) / (1 + muffled * muffled)
    const n = Math.min(out.length - start, Math.ceil(m.ring * rate * 1.6))
    for (let i = 1; i < n; i++) {
      const k = start + i
      out[k] = (out[k] as number) + (i < soft ? now * (0.5 - 0.5 * Math.cos((Math.PI * i) / soft)) : now)
      const next = c * now - d * before
      before = now
      now = next
    }
  }
}

/** Lets an excitation (creaks, breath, noise) shake a body and returns what the body sings. */
export function resonate(input: Float32Array, rate: number, modes: readonly Mode[]): Float32Array {
  const out = new Float32Array(input.length)
  for (const m of modes) {
    if (m.hz > rate * 0.45) continue
    const w = (TAU * m.hz) / rate
    const r = 0.001 ** (1 / (m.ring * rate))
    const c = 2 * r * Math.cos(w)
    const d = r * r
    const g = m.gain * (1 - r) * 2 * Math.sin(w)
    let y1 = 0
    let y2 = 0
    for (let i = 0; i < input.length; i++) {
      const y = g * (input[i] as number) + c * y1 - d * y2
      y2 = y1
      y1 = y
      out[i] = (out[i] as number) + y
    }
  }
  return out
}

/** What the grains of a crowd are like. */
interface GrainStyle {
  low: number
  high: number
  /** Shortest and longest fade of one grain, seconds (time constants). */
  short: number
  long: number
  gain: number
  /** 1 = even, higher = few loud grains among many quiet ones. */
  spread: number
}

/**
 * A crowd of tiny grains (sand, crackle, crumpling): each is a short ping of random pitch.
 * `density` is grains per second at time t, `most` its highest value.
 */
export function grains(out: Float32Array, rate: number, rng: Rng, density: (t: number) => number, most: number, g: GrainStyle): void {
  const seconds = out.length / rate
  let t = 0
  for (;;) {
    t += -Math.log(1 - rng.next()) / most
    if (t >= seconds) return
    const chance = density(t) / most
    if (rng.next() > chance) continue
    const hz = g.low * (g.high / g.low) ** rng.next()
    const fall = mix(g.short, g.long, rng.next())
    const level = g.gain * rng.next() ** g.spread * (rng.chance(0.5) ? 1 : -1)
    const start = Math.floor(t * rate)
    const n = Math.min(out.length - start, Math.ceil(fall * 6 * rate))
    const w = (TAU * hz) / rate
    const r = Math.exp(-1 / (fall * rate))
    const c = 2 * r * Math.cos(w)
    const d = r * r
    let before = 0
    let now = level * r * Math.sin(w)
    for (let i = 1; i < n; i++) {
      const k = start + i
      out[k] = (out[k] as number) + now
      const next = c * now - d * before
      before = now
      now = next
    }
  }
}

/**
 * One air bubble under water, the atom of every liquid sound: a sine that starts at the
 * pitch given by its radius (metres) and bends upwards as it fades. `hold` makes it ring longer
 * than nature would.
 */
export function bubble(out: Float32Array, rate: number, at: number, radius: number, gain: number, rise: number, hold = 1): void {
  const hz = 3.26 / radius
  if (hz > rate * 0.4) return
  const fade = (0.13 / radius + 0.0072 * radius ** -1.5) / hold
  const bend = rise * fade
  const start = Math.floor(at * rate)
  const n = Math.min(out.length - start, Math.ceil((6.5 / fade) * rate))
  const soft = Math.min(n, Math.ceil(0.0012 * rate))
  const r = Math.exp(-fade / rate)
  let phase = 0
  let level = gain
  for (let i = 0; i < n; i++) {
    const k = start + i
    if (k >= 0) out[k] = (out[k] as number) + Math.sin(phase) * level * (i < soft ? i / soft : 1)
    phase += ((TAU * hz) / rate) * (1 + (bend * i) / rate)
    level *= r
  }
}

/** Adds `other` to `out`, starting at a time in seconds. */
export function lay(out: Float32Array, rate: number, at: number, other: Float32Array, gain = 1): void {
  const start = Math.round(at * rate)
  const n = Math.min(out.length - start, other.length)
  for (let i = Math.max(0, -start); i < n; i++) out[start + i] = (out[start + i] as number) + (other[i] as number) * gain
}

/** Shapes a stretch with an envelope of time in seconds. */
export function shape(samples: Float32Array, rate: number, envelope: (t: number) => number): Float32Array {
  for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] as number) * envelope(i / rate)
  return samples
}

/** Rounds off peaks like tape or a tired speaker cone. */
export function warm(samples: Float32Array, drive: number): Float32Array {
  const back = 1 / Math.tanh(drive)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.tanh((samples[i] as number) * drive) * back
  return samples
}

/** Takes away rumble and offset, fades both ends to silence and scales the loudest sample to `peak`. */
export function finish(samples: Float32Array, rate: number, peak = 1, fadeIn = 0.001, fadeOut = 0.02, floor = 24): Float32Array {
  new Filter('high', rate, floor).over(samples)
  const a = Math.min(samples.length, Math.max(1, Math.round(fadeIn * rate)))
  const b = Math.min(samples.length, Math.max(1, Math.round(fadeOut * rate)))
  for (let i = 0; i < a; i++) samples[i] = (samples[i] as number) * (0.5 - 0.5 * Math.cos((Math.PI * i) / a))
  for (let i = 0; i < b; i++) {
    const k = samples.length - 1 - i
    samples[k] = (samples[k] as number) * (0.5 - 0.5 * Math.cos((Math.PI * i) / b))
  }
  return scale(samples, peak)
}

/** Scales the loudest sample to `peak`. */
export function scale(samples: Float32Array, peak: number): Float32Array {
  let top = 0
  for (let i = 0; i < samples.length; i++) top = Math.max(top, Math.abs(samples[i] as number))
  if (top > 0) for (let i = 0; i < samples.length; i++) samples[i] = ((samples[i] as number) * peak) / top
  return samples
}

/** Scales by perceived body instead of peaks: the loudest 60 ms get this root mean square. */
export function balance(samples: Float32Array, rate: number, level: number): Float32Array {
  const window = Math.max(1, Math.round(rate * 0.06))
  let sum = 0
  let top = 0
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i] as number
    sum += x * x
    if (i >= window) sum -= (samples[i - window] as number) ** 2
    top = Math.max(top, sum)
  }
  const rms = Math.sqrt(top / window)
  if (rms > 0) for (let i = 0; i < samples.length; i++) samples[i] = ((samples[i] as number) * level) / rms
  return samples
}

/** Makes a stretch that can repeat without a seam: the last `overlap` seconds are folded into the start. */
export function seamless(samples: Float32Array, rate: number, overlap: number): Float32Array {
  const n = Math.round(overlap * rate)
  const out = samples.slice(0, samples.length - n)
  for (let i = 0; i < n; i++) {
    const t = i / n
    out[i] = (out[i] as number) * Math.sqrt(t) + (samples[out.length + i] as number) * Math.sqrt(1 - t)
  }
  return out
}

/**
 * One period of a tone built from harmonics; `strength(h)` is the loudness of harmonic h.
 * With `rng` the harmonics start scattered (smooth, for ensembles); without, together (reedy, for lips and reeds).
 */
export function wave(strength: (harmonic: number) => number, most: number, rng: Rng | null, size = 2048): Float32Array {
  const out = new Float32Array(size + 1)
  for (let h = 1; h <= most; h++) {
    const a = strength(h)
    if (Math.abs(a) < 1e-5) continue
    const start = rng ? rng.next() : 0
    for (let i = 0; i < size; i++) out[i] = (out[i] as number) + a * Math.sin(TAU * ((h * i) / size + start))
  }
  out[size] = out[0] as number
  return out
}

/** Adds one steady sine; `start` is its phase in turns. Far cheaper than calling Math.sin per sample. */
export function hum(out: Float32Array, rate: number, hz: number, gain: number, start: number): void {
  const w = (TAU * hz) / rate
  const c = 2 * Math.cos(w)
  let before = gain * Math.sin(TAU * start - w)
  let now = gain * Math.sin(TAU * start)
  for (let i = 0; i < out.length; i++) {
    out[i] = (out[i] as number) + now
    const next = c * now - before
    before = now
    now = next
  }
}

/** Multiplies a stretch by an envelope that is worked out once per millisecond and drawn as straight lines between. */
export function follow(samples: Float32Array, rate: number, envelope: (t: number) => number): Float32Array {
  const block = Math.max(1, Math.round(rate / 1000))
  let from = envelope(0)
  for (let i = 0; i < samples.length; i += block) {
    const to = envelope((i + block) / rate)
    const n = Math.min(block, samples.length - i)
    for (let k = 0; k < n; k++) samples[i + k] = (samples[i + k] as number) * (from + ((to - from) * k) / block)
    from = to
  }
  return samples
}

/** Reads a wave at a phase of 0..1. */
export function readWave(table: Float32Array, phase: number): number {
  const x = phase * (table.length - 1)
  const i = x | 0
  const a = table[i] as number
  return a + ((table[i + 1] as number) - a) * (x - i)
}
