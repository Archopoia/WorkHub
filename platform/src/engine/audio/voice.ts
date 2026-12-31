import type { Rng } from '@/core/rng'
import { bump, readWave, tape, white } from './dsp'

/** Samples between two looks at how a voice moves on. */
const BLOCK = 48

/** What a living thing does to make a sound; every function is asked for a time in seconds. */
interface Utterance {
  seconds: number
  /** One swing of the vocal folds. */
  folds: Float32Array
  hz(t: number): number
  /** Loudness of the folds. */
  voice(t: number): number
  /** Loudness of the breath that passes between them. */
  air(t: number): number
  /** The mouth: pitch and width of each of its resonances in Hz, always the same number of them. */
  mouth(t: number): ReadonlyArray<readonly [hz: number, width: number]>
}

/** Resonance with unit gain at rest, so a chain of them forms a mouth. */
class Cavity {
  private a = 1
  private b = 0
  private c = 0
  private y1 = 0
  private y2 = 0

  tune(rate: number, hz: number, width: number): void {
    const r = Math.exp((-Math.PI * width) / rate)
    this.c = -r * r
    this.b = 2 * r * Math.cos((2 * Math.PI * hz) / rate)
    this.a = 1 - this.b - this.c
  }

  run(x: number): number {
    const y = this.a * x + this.b * this.y1 + this.c * this.y2
    this.y2 = this.y1
    this.y1 = y
    return y
  }
}

/** Folds and breath sent through a mouth: every throat of the desert, of people, goats and geese alike. */
export function utter(rng: Rng, rate: number, { seconds, folds, hz, voice, air, mouth }: Utterance): Float32Array {
  const out = tape(rate, seconds)
  const hiss = white(rng)
  const cavities: Cavity[] = []
  let phase = 0
  let pitch = 0
  let v = 0
  let a = 0
  for (let i = 0; i < out.length; i++) {
    if (i % BLOCK === 0) {
      const t = i / rate
      pitch = hz(t)
      v = voice(t)
      a = air(t)
      mouth(t).forEach(([at, width], k) => (cavities[k] ??= new Cavity()).tune(rate, at, width))
    }
    phase += pitch / rate
    phase -= Math.floor(phase)
    let x = readWave(folds, phase) * v + hiss() * a * (0.35 + 0.65 * bump(phase, 0.45, 0.2))
    for (const c of cavities) x = c.run(x)
    out[i] = x
  }
  return out
}
