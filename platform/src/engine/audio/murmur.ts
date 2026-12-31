import { createRng, type Rng } from '@/core/rng'
import { balance, bump, contour, DARK, Filter, finish, hertz, mix, readWave, take, tape, wander, wave, white, type Take } from './dsp'

/**
 * People talking in the next room: melody, rhythm and a different throat for everyone,
 * but no words. Built like a real voice (vocal folds, then a mouth that changes shape),
 * then heard through a wall.
 */
export const MOODS = ['calm', 'warm', 'asking', 'worried', 'stern', 'sad', 'urgent'] as const
export type Mood = (typeof MOODS)[number]

/** Something said: who, how long in syllables, in what mood; the seed makes the sentence repeatable. */
export interface Speech {
  speaker: string
  syllables: number
  mood: Mood
  seed: number
}

interface Manner {
  /** Semitones above or below the speaker's own pitch. */
  lift: number
  /** Semitones the melody covers. */
  span: number
  pace: number
  force: number
  breath: number
  /** Semitones reached by the last syllable. */
  end: number
}

const MANNERS: Record<Mood, Manner> = {
  calm: { lift: 0, span: 3.2, pace: 1, force: 0.8, breath: 1, end: -3.6 },
  warm: { lift: 0.4, span: 4.4, pace: 0.9, force: 0.78, breath: 1.3, end: -2.4 },
  asking: { lift: 0.8, span: 4, pace: 1.05, force: 0.82, breath: 1, end: 4.6 },
  worried: { lift: 2, span: 2.6, pace: 1.18, force: 0.74, breath: 1.5, end: 1.2 },
  stern: { lift: -1.4, span: 2.2, pace: 0.92, force: 1, breath: 0.7, end: -5 },
  sad: { lift: -1, span: 2.4, pace: 0.76, force: 0.6, breath: 1.7, end: -4.4 },
  urgent: { lift: 2.6, span: 5, pace: 1.3, force: 1, breath: 0.9, end: -1.5 },
}

/** What makes one voice different from another; it follows from the name alone. */
interface Throat {
  hz: number
  /** Length of the mouth: above 1 is small and bright. */
  size: number
  breath: number
  rough: number
  pace: number
  /** Loudness lost per harmonic: soft voices lose more. */
  tilt: number
  vowels: readonly Vowel[]
  onsets: readonly number[]
}

type Vowel = readonly [number, number, number]

/** First three resonances of the mouth, in Hz for a middle-sized speaker. */
const VOWELS: readonly Vowel[] = [[700, 1120, 2440], [520, 1780, 2480], [310, 2180, 2900], [560, 860, 2410], [330, 860, 2240], [490, 1420, 2450], [420, 800, 2400], [390, 1980, 2560]]

/** How syllables begin: resonances at the start, how much voice is left, how much air, how long. */
const ONSETS: ReadonlyArray<{ mouth: Vowel; voice: number; air: number; length: number }> = [
  { mouth: [270, 1180, 2300], voice: 0.42, air: 0, length: 0.06 }, // m, n
  { mouth: [350, 1250, 2650], voice: 0.62, air: 0, length: 0.045 }, // l
  { mouth: [300, 720, 2200], voice: 0.6, air: 0, length: 0.055 }, // w
  { mouth: [280, 2080, 2800], voice: 0.6, air: 0, length: 0.05 }, // y
  { mouth: [250, 1500, 2500], voice: 0.1, air: 0.05, length: 0.045 }, // d, b, g
  { mouth: [420, 1500, 2550], voice: 0.05, air: 0.5, length: 0.06 }, // h, s heard from afar
  { mouth: [340, 1320, 1700], voice: 0.55, air: 0, length: 0.04 }, // r
]

function throatOf(speaker: string): Throat {
  const rng = createRng(`throat:${speaker}`)
  const register = rng.next()
  return {
    hz: 92 * (228 / 92) ** register,
    size: mix(0.87, 1.17, register) * rng.range(0.965, 1.035),
    breath: rng.range(0.05, 0.2),
    rough: rng.range(0.1, 0.34),
    pace: rng.range(4, 5.1),
    tilt: rng.range(1.15, 1.6),
    vowels: rng.shuffle(VOWELS).slice(0, 5),
    onsets: ONSETS.map(() => rng.next() ** 2 + 0.08),
  }
}

interface Beat {
  at: number
  length: number
  accent: number
  /** The breath group ends here. */
  rest: number
  vowel: Vowel
  onset: number
}

/** When each syllable falls. Cheap enough to ask before anything is baked. */
export function rhythm({ speaker, syllables, mood, seed }: Speech): { seconds: number; beats: Beat[] } {
  const throat = throatOf(speaker)
  const manner = MANNERS[mood]
  const rng = createRng(`${speaker}:${mood}:${seed}`)
  const count = Math.max(1, Math.min(60, Math.round(syllables)))
  const beats: Beat[] = []
  let at = 0.03
  let left = rng.int(5, 9)
  let toAccent = rng.int(0, 2)
  for (let i = 0; i < count; i++) {
    const last = i === count - 1
    const pause = !last && --left <= 0 && count - i > 2
    const accent = toAccent-- <= 0 ? 1 : 0
    if (accent) toAccent = rng.int(1, 3)
    const length = (rng.range(0.8, 1.16) * (1 + 0.22 * accent) * (last ? 1.55 : pause ? 1.3 : 1)) / (throat.pace * manner.pace)
    const rest = pause ? rng.range(0.2, 0.42) / manner.pace : 0
    beats.push({ at, length, accent, rest, vowel: rng.pick(throat.vowels), onset: rng.weighted(throat.onsets) })
    at += length + rest
    if (pause) left = rng.int(5, 9)
  }
  return { seconds: at + 0.25, beats }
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

/** Speaks a whole balloon. */
export function murmur(speech: Speech, rng: Rng): Take {
  const rate = DARK
  const throat = throatOf(speech.speaker)
  const manner = MANNERS[speech.mood]
  const { seconds, beats } = rhythm(speech)
  const out = tape(rate, seconds)
  const f1: Array<[number, number]> = []
  const f2: Array<[number, number]> = []
  const f3: Array<[number, number]> = []
  const voice: Array<[number, number]> = [[0, 0]]
  const air: Array<[number, number]> = [[0, 0]]
  const melody: Array<[number, number]> = []
  const total = beats.length
  beats.forEach((b, i) => {
    const onset = ONSETS[b.onset] as (typeof ONSETS)[number]
    const spread = rng.range(0.94, 1.06)
    const open = b.at + onset.length
    const hold = b.at + b.length * 0.62
    const shut = b.at + b.length
    const loud = (0.62 + 0.38 * b.accent) * rng.range(0.85, 1) * (i === total - 1 ? 0.8 : 1)
    const shapes = [f1, f2, f3]
    shapes.forEach((f, k) => {
      f.push([b.at + onset.length * 0.45, onset.mouth[k] as number], [Math.min(hold, open + 0.05), (b.vowel[k] as number) * (k === 1 ? spread : 1)], [hold, (b.vowel[k] as number) * (k === 1 ? spread : 1)])
    })
    voice.push([b.at + onset.length * 0.3, onset.voice * loud], [b.at + onset.length * 0.8, onset.voice * loud], [open + 0.03, loud], [hold, loud * 0.86])
    if (b.rest > 0 || i === total - 1) voice.push([shut + 0.03, 0], [shut + b.rest, 0])
    air.push([b.at, 0], [b.at + onset.length * 0.5, onset.air], [open + 0.02, 0])
    // The tune sinks over each breath, leaps on accents, and ends the way the mood ends.
    const x = i / Math.max(1, total - 1)
    const lean = manner.lift + manner.span * (0.45 - 0.8 * x) + b.accent * rng.range(0.35, 0.75) * manner.span + rng.range(-0.5, 0.5)
    melody.push([b.at + b.length * 0.25, lean], [b.at + b.length * 0.7, lean - 0.5 + rng.range(-0.4, 0.4)])
    if (i === total - 1) melody.push([shut, manner.lift + manner.end])
    else if (b.rest > 0) melody.push([shut, lean - 1.6])
  })
  const [m1, m2, m3, level, breathing, tune] = [contour(f1), contour(f2), contour(f3), contour(voice), contour(air), contour(melody)]
  const folds = wave((h) => h ** -throat.tilt, Math.min(40, Math.floor(9000 / (throat.hz * 1.6))), null)
  const hiss = white(rng)
  const shake = wander(rng, rate, 7)
  const drift = wander(rng, rate, 1.3)
  const mouth = [new Cavity(), new Cavity(), new Cavity(), new Cavity()] as const
  mouth[3].tune(rate, 3500 * throat.size, 260)
  let phase = 0
  let hz = throat.hz
  let v = 0
  let a = 0
  for (let i = 0; i < out.length; i++) {
    if (i % 48 === 0) {
      const t = i / rate
      hz = throat.hz * 2 ** ((tune(t) + 0.16 * drift() + throat.rough * shake()) / 12)
      v = level(t) * manner.force
      a = breathing(t) + v * throat.breath * manner.breath
      mouth[0].tune(rate, m1(t) * throat.size, 85 + 60 * (1 - v))
      mouth[1].tune(rate, m2(t) * throat.size, 120)
      mouth[2].tune(rate, m3(t) * throat.size, 190)
    }
    phase += hz / rate
    phase -= Math.floor(phase)
    let x = readWave(folds, phase) * v + hiss() * a * (0.35 + 0.65 * bump(phase, 0.45, 0.2))
    for (const m of mouth) x = m.run(x)
    out[i] = x
  }
  // The wall between here and there.
  new Filter('high', rate, 115).over(out)
  new Filter('low', rate, 1500, 0.62).over(out)
  new Filter('low', rate, 2600, 0.6).over(out)
  new Filter('peak', rate, 290, 0.9, 3).over(out)
  finish(out, rate, 1, 0.01, 0.12, 80)
  return take(rate, balance(out, rate, 0.2))
}

/** Middle pitch of a speaker, as a MIDI note, for choosing who stands next to whom. */
export function pitchOf(speaker: string): number {
  return 69 + 12 * Math.log2(throatOf(speaker).hz / hertz(69))
}
