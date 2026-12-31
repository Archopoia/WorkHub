import type { Rng } from '@/core/rng'
import type { DomainId } from '@/science/taxonomy'
import { ease, limit, mix } from './dsp'
import { TAIL, type Instrument, type Tone } from './instruments'

/*
 * The score. One question of five notes (1 5 4 6 2: up a fifth, back a step, up a third,
 * down a fifth, like a dune) is asked all over the desert, in each region's own scale, gait
 * and voice. Its answer is only ever given in full when a spring wakes up.
 *
 * Every scale contains A, B, D and E. Those four notes belong to everybody: bells, strings,
 * rising pools, running water, pigments and night insects use nothing else, so nothing ever clashes.
 *
 * Pure: scene in, notes out.
 */

/** What is going on, as far as the music is concerned. In `work` it holds one chord, in `hush` there is nothing but the place itself. */
export const ACTS = ['calm', 'travel', 'work', 'hush', 'tension', 'wonder', 'rest'] as const
export type Act = (typeof ACTS)[number]

/** All that the music knows about the game. */
export interface Scene {
  /** The part of the desert one is in, named after the skills its places speak about. */
  region: DomainId
  act: Act
  /** 0 bare desert .. 1 lush. */
  life: number
}

/** One note of the score and its place in the mix. */
export interface Note extends Tone {
  /** Seconds from the start of the phrase. */
  at: number
  /** Loudness in the mix, before the bus. */
  gain: number
  pan: number
  /** Share sent to the hall. */
  room: number
}

/** A stretch of music with the silence that follows it. */
export interface Phrase {
  notes: Note[]
  /** Seconds until the next phrase may begin, silence included. */
  seconds: number
}

const QUESTION = [0, 4, 3, 5, 1] as const
/** What a friend may say to it, as steps above the chord of the moment. The last two fit everywhere. */
const REPLIES = [[4, 5, 4], [2, 1, 0], [7, 5, 4], [5, 3, 4], [7, 6, 4], [4, 7, 4], [2, 4, 0]] as const

interface Region {
  /** MIDI note the lead calls home. */
  tonic: number
  mode: readonly number[]
  /** Beats per minute and per bar. */
  tempo: number
  bar: number
  /** Beats given to the five notes of the question. */
  gait: readonly number[]
  lead: Instrument
  friend: Instrument
  bed: Instrument
  /** Chords for phrases without a tune, as steps of the scale. */
  chords: readonly number[]
  /** The chord under the question's last note, left hanging. */
  open: number
  /** One bar of the travelling figure; null is a rest. */
  figure: ReadonlyArray<number | null>
}

/** Every direction of the compass has a scale, a gait and a voice of its own. */
const REGIONS: Readonly<Record<DomainId, Region>> = {
  // North: Lydian; bowed glass under stars.
  reasoning: { tonic: 74, mode: [0, 2, 4, 6, 7, 9, 11], tempo: 52, bar: 4, gait: [3, 3, 1, 1, 6], lead: 'glass', friend: 'bar', bed: 'viol', chords: [0, 1, 4, 0], open: 1, figure: [0, null, 4, 7, null, 4, 8, null] },
  // North-east: Ionian; plucked, everything in its place.
  planning: { tonic: 57, mode: [0, 2, 4, 5, 7, 9, 11], tempo: 76, bar: 4, gait: [1, 1, 0.5, 1.5, 4], lead: 'pluck', friend: 'flute', bed: 'organ', chords: [0, 3, 5, 4], open: 4, figure: [0, 4, 7, 4, 8, 4, 7, 4] },
  // East: Dorian; village metal, interlocking.
  rigour: { tonic: 64, mode: [0, 2, 3, 5, 7, 9, 10], tempo: 63, bar: 4, gait: [2, 2, 1, 1, 4], lead: 'bar', friend: 'glass', bed: 'viol', chords: [0, 3, 6, 0], open: 6, figure: [0, 7, 4, 7, 3, 7, 4, 7] },
  // South-east: Aeolian; low strings that keep walking.
  tenacity: { tonic: 47, mode: [0, 2, 3, 5, 7, 8, 10], tempo: 56, bar: 3, gait: [2, 2, 1, 1, 4], lead: 'viol', friend: 'pluck', bed: 'choir', chords: [0, 5, 3, 4], open: 4, figure: [0, null, 4, 7, 4, null] },
  // South: the six-note scale people learn to sing with; a choir and a lute trade lines.
  cooperation: { tonic: 55, mode: [0, 2, 4, 5, 7, 9, 12], tempo: 126, bar: 6, gait: [3, 3, 2, 1, 9], lead: 'choir', friend: 'pluck', bed: 'organ', chords: [0, 3, 1, 4], open: 1, figure: [0, 4, 7, 9, 7, 4] },
  // South-west: Mixolydian; a reed organ that speaks.
  influence: { tonic: 62, mode: [0, 2, 4, 5, 7, 9, 10], tempo: 60, bar: 4, gait: [1.5, 2.5, 1, 1, 4], lead: 'organ', friend: 'viol', bed: 'choir', chords: [0, 6, 3, 0], open: 6, figure: [0, null, 4, 5, null, 4, 7, null] },
  // West: Phrygian; a flute over a bar of five.
  adaptability: { tonic: 64, mode: [0, 1, 3, 5, 7, 8, 10], tempo: 88, bar: 5, gait: [2, 3, 1, 1, 6], lead: 'flute', friend: 'pluck', bed: 'viol', chords: [0, 6, 1, 1], open: 1, figure: [0, 4, 7, 4, 0, null, 3, 7, 6, null] },
  // North-west: the overtone scale; a high flute, seven beats, odd corners.
  creativity: { tonic: 67, mode: [0, 2, 4, 6, 7, 9, 10], tempo: 96, bar: 7, gait: [2, 2, 1.5, 1.5, 7], lead: 'flute', friend: 'bar', bed: 'glass', chords: [0, 1, 4, 0], open: 1, figure: [0, 4, 8, null, 3, 7, null] },
}

/** The regions as they lie around the world, clockwise from north, an eighth of the circle each. */
export const RING = Object.keys(REGIONS) as readonly DomainId[]

/** Loudness and distance of each instrument when it leads; roles scale this down. */
const SEAT: Record<Instrument, { gain: number; room: number }> = {
  pluck: { gain: 1, room: 0.34 },
  glass: { gain: 0.62, room: 0.62 },
  flute: { gain: 0.52, room: 0.5 },
  drum: { gain: 0.9, room: 0.3 },
  bar: { gain: 0.95, room: 0.5 },
  organ: { gain: 0.56, room: 0.36 },
  choir: { gain: 0.72, room: 0.6 },
  viol: { gain: 0.7, room: 0.42 },
}

const ROLE = { lead: 1, friend: 0.62, bed: 0.4, figure: 0.42, pulse: 0.5 } as const
type Role = keyof typeof ROLE

/** Writes notes with a human hand: slightly early or late, never equally loud. */
class Page {
  readonly notes: Note[] = []

  constructor(
    private readonly rng: Rng,
    private readonly beat: number,
    /** Evens out the scenes: more players do not mean more noise. */
    private readonly level = 1,
  ) {}

  /** `at` and `length` in beats. */
  write(role: Role, instrument: Instrument, at: number, length: number, pitch: number, force: number, pan = 0): void {
    const seat = SEAT[instrument]
    const touch = limit(force * this.rng.range(0.9, 1.08), 0.05, 1)
    this.notes.push({
      instrument,
      at: Math.max(0, at * this.beat + this.rng.normal(0, role === 'figure' || role === 'pulse' ? 0.007 : 0.014)),
      length: length * this.beat,
      pitch,
      force: touch,
      gain: seat.gain * ROLE[role] * mix(0.35, 1, touch) * this.level,
      pan: limit(pan, -0.8, 0.8),
      room: seat.room,
    })
  }
}

/** Pitch of a step of the region's scale; steps run on through the octaves. */
function pitchOf(region: Region, step: number, tonic = region.tonic): number {
  const octave = Math.floor(step / 7)
  return tonic + octave * 12 + (region.mode[step - octave * 7] as number)
}

/** Brings a pitch into a range by octaves. */
function into(pitch: number, low: number): number {
  return low + ((((pitch - low) % 12) + 12) % 12)
}

/** Chooses four voices for a chord that move as little as possible from where they were. */
function lead(before: readonly number[], chord: readonly number[], low: number, high: number): number[] {
  const choices: number[] = []
  for (let p = low; p <= high; p++) if (chord.some((c) => (p - c) % 12 === 0)) choices.push(p)
  let best: number[] = []
  let least = Infinity
  const n = choices.length
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      for (let c = b + 1; c < n; c++) {
        const voices = [choices[a] as number, choices[b] as number, choices[c] as number]
        if (chord.some((x) => !voices.some((v) => (v - x) % 12 === 0))) continue
        // Close pairs low down sound muddy; big jumps sound clumsy.
        let cost = (voices[1] as number) - (voices[0] as number) < 5 && (voices[0] as number) < 55 ? 6 : 0
        voices.forEach((v, i) => {
          cost += Math.abs(v - (before[i] ?? (low + high) / 2 + (i - 1) * 6))
        })
        if (cost < least) {
          least = cost
          best = voices
        }
      }
    }
  }
  return best
}

/**
 * The notes of a chord. Usually open ones that lean on nothing, like the land itself: root and
 * fifth, with the ninth where the third is bright. The third is kept for moments that are meant to glow.
 */
function chordOf(region: Region, root: number, full: boolean): number[] {
  const base = pitchOf(region, root)
  const [third, fifth, ninth] = [2, 4, 8].map((step) => pitchOf(region, root + step) - base) as [number, number, number]
  return [base, base + fifth, base + (full ? third : third === 4 && ninth === 14 ? ninth : 12)]
}

/** How far a step above a chord's root lies from its root or fifth: -1 or 1 if it rubs, otherwise 0. */
function rub(region: Region, root: number, step: number): number {
  const base = pitchOf(region, root)
  const up = pitchOf(region, root + step) - base
  for (const firm of [0, pitchOf(region, root + 4) - base]) {
    const off = (((up - firm) % 12) + 12) % 12
    if (off === 1) return 1
    if (off === 11) return -1
  }
  return 0
}

/** A note of the running figure; one that would rub gives way to the note it rubs against. */
function runner(region: Region, root: number, step: number, low: number): number {
  const base = pitchOf(region, root)
  return into(base, low) + pitchOf(region, root + step) - base - rub(region, root, step)
}

/** Those who hold a note for as long as it is written; strings and bars die away by themselves. */
const HOLDING: ReadonlySet<Instrument> = new Set(['glass', 'flute', 'organ', 'choir', 'viol'])
/** Seconds: a note quicker than this is gone before it bites, and no held note is cut shorter than this. */
const PASSING = 0.5

/** Two notes a semitone apart bite: whoever holds the first lets go in time for the second to enter alone, as singers do. */
function makeWay(notes: Note[]): Note[] {
  for (const held of notes) {
    if (!HOLDING.has(held.instrument)) continue
    for (const next of notes) {
      const gap = next.at - held.at
      if (Math.abs(next.pitch - held.pitch) !== 1 || gap < 0.2 || next.length < PASSING || next.instrument === 'drum') continue
      // Notes are baked in quarters of a second.
      while (held.length > PASSING && held.length + 0.75 * TAIL[held.instrument](held.length) > gap) held.length = Math.max(PASSING, Math.ceil(held.length * 4 - 1) / 4)
    }
  }
  return notes
}

/** The chord that carries the last note of a line. */
function under(region: Region, step: number): number {
  const k = step % 7
  if (k === 1) return region.open
  if (k === 3) return pitchOf(region, 3) - region.tonic === 5 ? 3 : region.open
  return 0
}

/** A cushion of held notes: bass and fifth in the bare desert, whole chords where life has come. */
function cushion(page: Page, region: Region, root: number, at: number, length: number, fullness: number, force: number, before: number[], full = false): number[] {
  const bass = into(pitchOf(region, root), 38)
  page.write('bed', region.bed, at, length, bass, force, -0.12)
  const fifth = into(pitchOf(region, root + 4), bass + 5)
  if (fullness < 0.3) {
    page.write('bed', region.bed, at + 0.4, length - 0.4, fifth, force * 0.85, 0.2)
    return before
  }
  const voices = lead(before, chordOf(region, root, full), region.bed === 'glass' ? 62 : 52, region.bed === 'glass' ? 81 : 69)
  voices.forEach((v, i) => page.write('bed', region.bed, at + 0.15 * (i + 1), length - 0.2 * (i + 1), v, force * 0.8, [-0.45, 0.4, 0.1][i] as number))
  if (fullness > 0.75) page.write('bed', 'choir', at + 1, length - 1, into(pitchOf(region, root + 4), 64), force * 0.6, -0.3)
  return voices
}

/** The question or a piece of it. Returns the beats it took. */
function ask(page: Page, region: Region, rng: Rng, instrument: Instrument, at: number, steps: readonly number[], gait: readonly number[], force: number, options: { role?: Role; octave?: number; pan?: number } = {}): number {
  let beat = at
  steps.forEach((step, i) => {
    const length = gait[i] as number
    const pitch = pitchOf(region, step) + (options.octave ?? 0) * 12
    const swell = force * (0.86 + 0.14 * Math.sin((Math.PI * (i + 0.7)) / steps.length))
    // Breath and fingers like to slide into long notes, if there is a moment left before them.
    const slide = (0.11 * region.tempo) / 60
    if (length >= 2 && beat > slide && (instrument === 'flute' || instrument === 'pluck') && rng.chance(0.34)) {
      page.write(options.role ?? 'lead', instrument, beat - slide, slide * 0.9, pitchOf(region, step + (rng.chance(0.6) ? 1 : -1)) + (options.octave ?? 0) * 12, swell * 0.55, options.pan)
    }
    page.write(options.role ?? 'lead', instrument, beat, length * (i === steps.length - 1 ? 0.9 : 1.02), pitch, swell, options.pan)
    beat += length
  })
  return beat - at
}

type Line = { steps: readonly number[]; gait: readonly number[] }

/** Ways of asking, from the smallest to the whole. */
function variations(region: Region): Line[] {
  const g = region.gait as readonly [number, number, number, number, number]
  return [
    { steps: QUESTION.slice(0, 2), gait: [g[0], g[4]] },
    { steps: QUESTION, gait: g },
    { steps: QUESTION.slice(2), gait: [g[2], g[3], g[4]] },
    { steps: [4, 7, 6, 8, 4], gait: g },
    { steps: QUESTION.slice(0, 3), gait: [g[0], g[1], g[4]] },
    { steps: [0, 4, 3, 5, 7], gait: g },
  ]
}

function calm(region: Region, life: number, index: number, rng: Rng): Phrase {
  const beat = 60 / region.tempo
  const page = new Page(rng, beat, mix(1, 0.72, ease(0.3, 1, life)))
  const speaks = life > 0.28 || index % 2 === 1
  const pause = mix(19, 8, life) * rng.range(0.8, 1.25)
  if (!speaks) {
    // Only the ground itself hums, and stops again.
    const length = Math.max(region.bar * 2, 9 / beat)
    cushion(page, region, region.chords[(index / 2) % region.chords.length] as number, 0, length, 0, 0.5, [])
    return { notes: page.notes, seconds: (length + 1) * beat + pause }
  }
  const lines = variations(region)
  const turn = Math.floor(index / (life > 0.28 ? 1 : 2))
  const line = lines[life < 0.3 ? [0, 1, 4, 2][turn % 4]! : life < 0.62 ? [1, 2, 3, 0, 1, 4][turn % 6]! : [1, 5, 3, 2, 1, 5][turn % 6]!] as Line
  const start = life > 0.28 ? region.bar / 2 : 0
  const taken = ask(page, region, rng, region.lead, start, line.steps, line.gait, mix(0.52, 0.66, life))
  const last = line.gait[line.gait.length - 1] as number
  const length = start + taken
  const close = under(region, line.steps[line.steps.length - 1] as number)
  if (life > 0.28) {
    const half = Math.max(region.bar, length - last)
    const voices = cushion(page, region, 0, 0, half - 0.5 / beat, life, 0.48, [])
    cushion(page, region, close, half, length - half + region.bar * 0.5, life, 0.46, voices)
  }
  if (life > 0.36 && rng.chance(0.5 + life * 0.5)) {
    // The friend answers while the last note hangs in the air, and comes to rest inside its chord.
    const reply = rng.pick(REPLIES.filter((r) => r.every((step) => rub(region, close, step) === 0))).map((step) => close + step)
    const high = pitchOf(region, reply[2] as number)
    const pace = Math.max(0.5, last / 6)
    ask(page, region, rng, region.friend, length - last + pace * 1.5, reply, [pace, pace, last - pace * 2], 0.5, { role: 'friend', octave: (into(high, 67) - high) / 12, pan: 0.42 })
  }
  if (life > 0.55) {
    const step = region.bar / region.figure.length
    for (let k = 0; k * step < length; k++) {
      const degree = region.figure[k % region.figure.length]
      if (degree === null || degree === undefined || !rng.chance(ease(0.45, 1.1, life) * 0.85)) continue
      const root = k * step < length - last ? 0 : close
      page.write('figure', 'pluck', k * step, step * 2.4, runner(region, root, degree, region.lead === 'pluck' ? 45 : 57), 0.4 + (k % region.figure.length === 0 ? 0.16 : 0), k % 2 ? 0.34 : -0.3)
    }
  }
  if (life > 0.78) for (let b = 0; b < length; b += region.bar) page.write('pulse', 'drum', b, 1, 38, 0.4, -0.05)
  return { notes: page.notes, seconds: length * beat + pause }
}

function travel(region: Region, life: number, index: number, rng: Rng): Phrase {
  const beat = 60 / (region.tempo * 1.12)
  const page = new Page(rng, beat, 1.18)
  const bars = Math.max(2, Math.round(15 / (region.bar * beat)))
  const { figure } = region
  const step = region.bar / figure.length
  const plucked = region.lead === 'bar' ? 'bar' : 'pluck'
  // No stretch of the way is quite like the last: plain, with a tune, with gaps, and from half a bar on, up high.
  const turn = index % 4
  const [first, second, third, fourth] = region.chords as readonly [number, number, number, number]
  const chords = index % 8 < 4 || turn === 1 ? region.chords : [first, third, second, fourth]
  const shift = turn === 3 ? figure.length >> 1 : 0
  const rootOf = (bar: number): number => chords[Math.floor((bar * chords.length) / bars)] as number
  let voices: number[] = []
  for (let bar = 0; bar < bars; bar++) {
    const root = rootOf(bar)
    let end = bar + 1
    while (end < bars && rootOf(end) === root) end++
    const wave = 0.75 + 0.25 * Math.sin((Math.PI * (bar + 0.5)) / bars)
    for (let k = 0; k < figure.length; k++) {
      const degree = figure[(k + shift) % figure.length]
      if (degree === null || degree === undefined || (life < 0.35 && k % 2 === 1 && figure.length > 7)) continue
      if (turn === 2 && bar % 2 === 1 && k * 2 >= figure.length) continue
      // No string rings into the next chord.
      const length = Math.min(step * 2.2, (end - bar) * region.bar - k * step - 0.15)
      page.write('figure', plucked, bar * region.bar + k * step, length, runner(region, root, degree, turn === 3 ? 57 : 45), wave * (k === 0 ? 0.68 : 0.5), k % 2 ? 0.3 : -0.26)
    }
    page.write('pulse', 'drum', bar * region.bar, 1, 38, 0.56 * wave, -0.05)
    page.write('pulse', 'drum', bar * region.bar + region.bar * 0.625, 0.5, 55, 0.3 * wave, 0.18)
    if (bar > 0 && rootOf(bar - 1) === root) continue
    const from = bar * region.bar
    const lasts = (end - bar) * region.bar - (region.bed === 'glass' ? 1.4 : 0.3)
    page.write('bed', region.bed, from, lasts, into(pitchOf(region, root), 38), 0.5, 0.05)
    if (life <= 0.45) continue
    voices = lead(voices, chordOf(region, root, false), 55, 72)
    voices.forEach((v, i) => page.write('bed', 'choir', from + 0.1 * i, lasts - 0.4 - 0.1 * i, v, 0.42, [-0.5, 0.45, 0][i] as number))
  }
  const length = bars * region.bar
  if (turn === 1) {
    const slow = length / region.gait.reduce((a, b) => a + b, 0)
    ask(page, region, rng, region.lead === 'pluck' || region.lead === 'bar' ? region.friend : region.lead, 0, QUESTION, region.gait.map((g) => g * slow), 0.58, { octave: region.tonic < 52 ? 1 : 0, pan: 0.08 })
  }
  // After every fourth stretch the way itself is all there is to hear.
  return { notes: page.notes, seconds: length * beat + (turn === 3 ? 19 * rng.range(0.8, 1.2) : 0) }
}

/** Seconds at which the heart beats: it hurries and stops; it is far away; it stumbles. */
const HEARTS: ReadonlyArray<readonly number[]> = [
  [0, 2, 3.8, 5.4, 6.8, 8, 9.1, 10.1],
  [1, 3.4, 12, 14.4],
  [0.5, 2.1, 3.7, 5.3, 9.4, 11.3, 13.4],
]

/** The same for everyone: life does not change it, chance hardly does. */
function tension(region: Region, index: number, rng: Rng): Phrase {
  const page = new Page(rng, 1, 1.25)
  const root = into(region.tonic, 38)
  const length = 16
  const turn = index % HEARTS.length
  page.write('bed', 'viol', 0, length + 1.5, root, 0.62, -0.2)
  page.write('bed', 'viol', 0.6, length + 1, root + 7, 0.4, 0.25)
  // The beginning of the question, from far below; otherwise one foreign note that leans in and leaves again.
  if (turn === 1) ask(page, region, rng, 'choir', 4.4, QUESTION.slice(0, 3), [2.4, 2.4, 4.4], 0.5, { role: 'friend', octave: (into(region.tonic, 50) - region.tonic) / 12, pan: 0.3 })
  else page.write('bed', 'glass', 4, 9, root + 24 + (turn ? 6 : 1), 0.34, index % 2 ? 0.5 : -0.5)
  for (const at of HEARTS[turn] as readonly number[]) {
    const near = turn === 1 ? 0.6 : 0.65 + 0.35 * Math.sin((Math.PI * (at + 2)) / length)
    page.write('pulse', 'drum', at, 0.6, 38, 0.5 * near, 0)
    page.write('pulse', 'drum', at + 0.34, 0.5, 36, 0.3 * near, 0)
  }
  return { notes: page.notes, seconds: length }
}

function wonder(region: Region, index: number, rng: Rng): Phrase {
  const beat = 60 / 58
  const page = new Page(rng, beat)
  const high = into(region.tonic, 69)
  const scale = [0, 2, 4, 7, 9, 11, 14, 16]
  scale.forEach((step, i) => page.write('figure', 'pluck', i * 0.34, 3, pitchOf(region, step, into(region.tonic, 50)), 0.4 + i * 0.035, -0.6 + (1.2 * i) / 7))
  const voices = cushion(page, { ...region, bed: 'choir' }, 0, 1.5, 7.6, 0.6, 0.6, [])
  cushion(page, { ...region, bed: 'choir' }, region.open, 10, 9, 0.6, 0.56, voices, true)
  const at = 3
  const gait = [2.5, 2.5, 1.5, 1.5, 7]
  let b = at
  QUESTION.forEach((step, i) => {
    const pitch = pitchOf(region, step, high)
    page.write('lead', 'glass', b, gait[i] as number, pitch, 0.6, -0.1)
    if (i % 2 === 0) page.write('friend', 'bar', b + 0.02, 3, pitch + 12 > 96 ? pitch : pitch + 12, 0.44, 0.35)
    b += gait[i] as number
  })
  return { notes: page.notes, seconds: 20 * beat + mix(9, 14, rng.next()) + (index > 2 ? 8 : 0) }
}

function rest(region: Region, life: number, index: number, rng: Rng): Phrase {
  const beat = 60 / (region.tempo * (region.bar >= 6 ? 0.9 : 0.8))
  const page = new Page(rng, beat)
  const solo = region.lead === 'choir' || region.lead === 'glass' ? 'pluck' : region.lead
  const line = variations(region)[[1, 4, 3, 5, 0][index % 5] as number] as Line
  const home = solo === 'pluck' ? into(region.tonic, 55) - region.tonic : 0
  const taken = ask(page, region, rng, solo, 0, line.steps, line.gait, 0.5, { octave: home / 12, pan: -0.08 })
  // A slow thumb underneath: root and fifth, and a tenth where the line comes to rest.
  const last = line.gait[line.gait.length - 1] as number
  const turn = taken - last
  let voices: number[] = []
  const close = under(region, line.steps[line.steps.length - 1] as number)
  for (const [from, root, lasts, top] of [[0, 0, turn, 7], [turn, close, last, 9]] as const) {
    const bass = into(pitchOf(region, root), 43)
    const above = (step: number): number => bass + pitchOf(region, root + step) - pitchOf(region, root)
    page.write('friend', 'pluck', from, Math.min(4, lasts), bass, 0.5, -0.2)
    page.write('friend', 'pluck', from + region.bar * 0.25, Math.min(3, lasts - region.bar * 0.25), above(4), 0.4, 0)
    page.write('friend', 'pluck', from + region.bar * 0.5, Math.min(3, lasts - region.bar * 0.5), above(top), 0.38, 0.2)
    if (life > 0.3) voices = cushion(page, { ...region, bed: 'organ' }, root, from, lasts - 0.4, life * 0.6, 0.36, voices)
  }
  // Whoever plays by the fire grows tired: the pauses get longer.
  const pause = mix(12, 6, life) * rng.range(0.85, 1.2) * Math.min(2.6, 1 + index * 0.14)
  return { notes: page.notes, seconds: taken * beat + pause }
}

/** The note under the stillness of the work act. */
export function groundOf(region: DomainId): number {
  return into(REGIONS[region].tonic, 43)
}

/** Writes the next stretch of music. `work` has none, it is one held chord, see `groundOf`; `hush` has not even that. */
export function compose(scene: Scene, index: number, rng: Rng): Phrase {
  const { notes, seconds } = draft(scene, index, rng)
  return { notes: makeWay(notes), seconds }
}

function draft(scene: Scene, index: number, rng: Rng): Phrase {
  const region = REGIONS[scene.region]
  const life = limit(scene.life, 0, 1)
  switch (scene.act) {
    case 'travel':
      return travel(region, life, index, rng)
    case 'tension':
      return tension(region, index, rng)
    case 'wonder':
      return wonder(region, index, rng)
    case 'rest':
      return rest(region, life, index, rng)
    case 'work':
    case 'hush':
      return { notes: [], seconds: Infinity }
    default:
      return calm(region, life, index, rng)
  }
}

const IONIAN = [0, 2, 4, 5, 7, 9, 11]

/**
 * Home of the bright scale each region opens into. That scale must have the four notes which belong
 * to everybody, because the water that comes back sounds in them, and only those on A, C, D and G
 * do. So it stands on the region's own home note where that is one of these, and otherwise it is
 * the major scale that has the same notes as the region.
 */
const HOME: Readonly<Record<DomainId, number>> = { reasoning: 62, planning: 57, rigour: 62, tenacity: 62, cooperation: 67, influence: 62, adaptability: 60, creativity: 67 }

/** Question, question with its answer, summit, home: [beat, beats, step]. Two beats to a stride. */
const THEME: ReadonlyArray<readonly [number, number, number]> = [
  [0, 2, 0], [2, 2, 4], [4, 1, 3], [5, 1, 5], [6, 2, 1],
  [8, 2, 0], [10, 2, 4], [12, 1, 3], [13, 1, 5], [14, 2, 7],
  [16, 2, 9], [18, 1, 8], [19, 1, 7], [20, 2, 4], [22, 2, 5],
  [24, 1, 4], [25, 1, 2], [26, 2, 1], [28, 4, 0],
]

/** Bass and chord for every two beats, in semitones above home. The eighth is the strange bright one. */
const HARMONY: ReadonlyArray<{ bass: number; chord: readonly number[] }> = [
  { bass: 0, chord: [0, 4, 7] }, { bass: 4, chord: [0, 4, 7] },
  { bass: 5, chord: [5, 9, 0] }, { bass: 7, chord: [7, 11, 2] },
  { bass: 9, chord: [9, 0, 4] }, { bass: 4, chord: [4, 7, 11] },
  { bass: 5, chord: [5, 9, 0] }, { bass: 0, chord: [2, 6, 9] },
  { bass: 0, chord: [0, 4, 7] }, { bass: 11, chord: [7, 11, 2] },
  { bass: 4, chord: [4, 7, 11] }, { bass: 5, chord: [5, 9, 0] },
  { bass: 7, chord: [0, 4, 7] }, { bass: 7, chord: [7, 11, 2] },
  { bass: 0, chord: [0, 4, 7] }, { bass: 0, chord: [0, 2, 7] },
]

/** The music of an awakening, and the moments the water has to know. */
export interface Bloom extends Phrase {
  /** Seconds at which the water breaks through, the tune begins, peaks and has come home. */
  breaks: number
  begins: number
  peaks: number
  home: number
}

/** A spring comes back. Whatever the region's scale, the music opens into a bright one: first the ground stirs, then the question is asked, and answered. */
export function bloom(where: DomainId, seconds: number, rng: Rng): Bloom {
  const region = REGIONS[where]
  const whole = seconds >= 23
  // Short versions leave out the first question and the stride before the cadence.
  const kept = whole ? [0, 8, 16, 20, 24, 28] : [8, 16, 24, 28]
  const beats = kept.length * 4 + (whole ? 8 : 4)
  const begins = Math.max(1.5, seconds * 0.25)
  const beat = (seconds * 0.57) / beats
  const page = new Page(rng, beat, 0.8)
  const lift = begins / beat
  const home = HOME[where]
  const melody = (step: number): number => home + Math.floor(step / 7) * 12 + (IONIAN[step % 7] as number)
  /** Where a beat of the full theme falls in this version; null when it is left out. */
  const place = (b: number): number | null => {
    let shift = 0
    for (let s = 0; s < 32; s += 4) {
      const in4 = whole || s === 8 || s === 12 || s === 16 || s === 24 || s === 28
      if (b >= s && b < s + 4) return in4 ? b - shift : null
      if (!in4) shift += 4
    }
    return null
  }
  const power = (b: number): number => 0.46 + 0.5 * ease(4, 16, b) - 0.52 * ease(20, 30, b)

  // The ground stirs: a held fifth, a skin that trembles, drops of sound that climb.
  page.write('bed', 'viol', 0, lift - 0.2, into(home + 7, 38), 0.5, -0.1)
  page.write('bed', 'choir', lift * 0.3, lift * 0.72, into(home + 7, 50), 0.42, 0.2)
  page.write('bed', 'choir', lift * 0.5, lift * 0.52, into(home + 2, 57), 0.42, -0.3)
  for (let k = 0; k < 9; k++) {
    const x = k / 8
    page.write('figure', 'pluck', lift * (0.18 + 0.76 * x ** 0.8), 3, melody([0, 4, 7, 8, 11, 14, 15, 18, 21][k] as number) - (k > 5 ? 12 : 0), 0.3 + 0.3 * x, k % 2 ? 0.5 : -0.5)
  }
  for (let k = 0; k < 7; k++) page.write('pulse', 'drum', lift * (0.4 + 0.58 * (k / 7) ** 0.7), 0.5, 38, 0.24 + 0.05 * k, 0)

  let voices: number[] = []
  HARMONY.forEach(({ bass, chord }, k) => {
    const b = k * 2
    const at = place(b)
    if (at === null) return
    const p = power(b)
    const t = lift + at
    const long = k === 15 ? 5 : 1.95
    page.write('bed', 'viol', t, long - 0.15, into(home + bass, 38), p * 0.9, -0.08)
    voices = lead(voices, chord.map((c) => home + c), 55, 74)
    voices.forEach((v, i) => {
      if (i !== 1) page.write('bed', 'organ', t, long, v, p * 0.66, i ? 0.3 : -0.3)
      if (b >= 8 || !whole) page.write('bed', 'choir', t - 0.1, long - 0.1, v + (i === 2 && b >= 16 ? 12 : 0), p * 0.95, [0.5, -0.5, 0.1][i] as number)
    })
    // Water in the strings: broken chords that run faster as the spring fills.
    const run = b < 8 && whole ? 2 : b < 28 ? 4 : 2
    const tones = [...voices, (voices[0] as number) + 12, (voices[1] as number) + 12, (voices[2] as number) + 12]
    for (let i = 0; i < run * 2; i++) {
      if (k === 15 && i > 1) break
      const w = i % 10
      page.write('figure', 'pluck', t + i / run, Math.min(0.8, 2 - i / run), (tones[w < 6 ? w : 10 - w] as number) + (b >= 16 && b < 24 ? 12 : 0), p * (i === 0 ? 0.72 : 0.54), 0.55 * Math.sin(i * 1.3 + k))
    }
    if (b >= 8 && b < 28) {
      page.write('pulse', 'drum', t, 1, 38, p * 0.8, 0)
      if (b < 24) page.write('pulse', 'drum', t + 1.5, 0.4, 57, p * 0.42, 0.24)
    }
  })
  for (const [b, length, step] of THEME) {
    const at = place(b)
    if (at === null) continue
    const p = power(b)
    const t = lift + at
    const pitch = melody(step)
    const l = length * 1.03
    if (b < 8 && whole) {
      page.write('lead', region.lead === 'choir' || region.lead === 'viol' ? 'flute' : region.lead, t, l, pitch + (region.lead === 'glass' ? 12 : 0), p, 0)
      continue
    }
    page.write('lead', 'flute', t, l, pitch + 12, p * 0.9, 0.12)
    page.write('lead', 'viol', t, l, pitch, p * 0.95, -0.16)
    if (b >= 14) page.write('friend', 'glass', t, l, pitch + 12, p, 0.3)
    if (length >= 2) page.write('friend', 'bar', t, 3, pitch + 12, p * 0.85, -0.35)
  }
  const top = lift + (place(16) ?? 0)
  page.write('pulse', 'drum', top, 1, 34, 0.95, 0)
  for (const [i, c] of [0, 7, 14, 19, 24].entries()) page.write('friend', 'bar', top + i * 0.25, 4, into(home, 62) + c, 0.6 - i * 0.05, -0.5 + i * 0.25)

  // Peace: the first two notes once more, then the octave, and nobody adds anything.
  const end = lift + (place(28) ?? 0) + 4
  const quiet = (seconds - end * beat) / beat
  ask(page, { ...region, mode: IONIAN, tonic: home, tempo: 60 / beat }, rng, region.lead === 'pluck' ? 'pluck' : 'glass', end + quiet * 0.22, [0, 4, 7], [quiet * 0.16, quiet * 0.16, quiet * 0.4], 0.36, { role: 'friend', octave: 1 })
  return { notes: makeWay(page.notes), seconds, breaks: begins * 0.82, begins, peaks: top * beat, home: end * beat }
}
