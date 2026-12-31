import { createRng } from '@/core/rng'
import { ACTS, Sound, SURFACES, WORDS, type SoundName, type Surface, type Volumes, type Water } from '@/engine/audio'
import { Foundry } from '@/engine/audio/Foundry'
import { SOUND_NAMES, SoundBoard } from '@/game/SoundBoard'
import type { Tone } from '@/game/stage'
import { clamp, lerp, smoothstep } from '@/world/noise'

/**
 * Listening bench for sound.html: moments of the game as its ears are told about them, and every
 * sound that has a name. `render` plays the same things into memory, faster than real time, so that
 * tools/sound-check.mjs can measure them.
 */

/** When (seconds), and what the ears are told. */
type Cue = readonly [at: number, tell: (ears: SoundBoard) => void]

/** What every picture of the game tells: where the ears are and what is around them. */
interface Look {
  x: number
  y: number
  z: number
  yaw: number
  life: number
  height: number
  speed: number
  night: number
  storm: number
  /** Speed on the skiff, null on foot, and what it runs over. */
  skiff: number | null
  under: Surface
  gliding: boolean
}

export interface Exhibit {
  readonly name: string
  readonly group: string
  readonly seconds: number
  readonly cues: readonly Cue[]
  /** Left out, one stands in the open desert at noon. */
  readonly look?: (t: number) => Partial<Look>
  /** What there is to hear. */
  readonly hint?: string
}

const STANDING: Look = { x: 0, y: 1.6, z: -300, yaw: 0, life: 0.04, height: 0, speed: 0, night: 0, storm: 0, skiff: null, under: 'sand', gliding: false }

/** Lets the ears go through an exhibit: call what it returns again and again with the seconds since it began. */
export function perform(ears: SoundBoard, { cues, look }: Exhibit): (t: number) => void {
  const due = [...cues].sort((a, b) => a[0] - b[0])
  let before = 0
  return (t) => {
    for (; due[0] && due[0][0] <= t + 1e-3; due.shift()) due[0][1](ears)
    const { x, y, z, yaw, skiff, under, gliding, ...around } = { ...STANDING, ...look?.(t) }
    ears.ride(skiff, under)
    ears.glide(gliding)
    ears.frame(Math.max(0, t - before), { x, y, z, yaw }, around)
    before = Math.max(0, t)
  }
}

// ---------------------------------------------------------------- words for moments

type Point = { x: number; y?: number; z: number }

/** Coordinates around a point 300 m out from the hub in one of the eight directions, clockwise from north. */
const around =
  (eighth: number) =>
  (x: number, z: number): { x: number; z: number } => ({ x: 300 * Math.sin((eighth * Math.PI) / 4) + x, z: -300 * Math.cos((eighth * Math.PI) / 4) + z })

const hear = (at: number, name: string, place: Point | null = null, strength = 1): Cue => [at, (ears) => ears.play(name, { ...place, strength })]
const says = (at: number, id: string, syllables: number, tone: Tone, { x, z }: Point): Cue => [at, (ears) => ears.murmur(id, syllables, tone, { x, y: 1.7, z })]
const flows = (at: number, water: Water): Cue => [at, (ears) => void ears.waters.add(water)]

/** Feet from one moment to another, as quick as the traveller's legs. */
function feet(from: number, to: number, surface: Surface, gap = 0.23): Cue[] {
  return Array.from({ length: Math.ceil((to - from) / gap) }, (_, i): Cue => [from + i * gap, (ears) => ears.step(surface, gap < 0.22)])
}

/** Speed and metres covered at every moment, from a few moments at which the speed is known. */
function pace(...known: ReadonlyArray<readonly [at: number, speed: number]>): (t: number) => { speed: number; metres: number } {
  return (t) => {
    let metres = 0
    let speed = known[0]?.[1] ?? 0
    for (let i = 1; i < known.length; i++) {
      const [[a, from], [b, to]] = [known[i - 1] as readonly [number, number], known[i] as readonly [number, number]]
      if (t <= a) break
      const u = clamp((t - a) / (b - a), 0, 1)
      speed = lerp(from, to, u)
      metres += ((from + speed) / 2) * u * (b - a)
    }
    return { speed, metres }
  }
}

// ---------------------------------------------------------------- moments

function firstSteps(): Exhibit {
  const at = around(0)
  const go = pace([0.9, 0], [1, 3.4], [9.4, 3.4], [9.8, 6.6], [12.4, 6.6], [12.8, 3.4], [15, 3.4], [15.1, 0])
  return {
    name: 'First steps',
    group: 'Moments',
    hint: 'Sand, then the stones of a road, a short run and a jump, in the bare desert.',
    seconds: 18,
    cues: [...feet(1, 6, 'sand'), ...feet(6, 9.5, 'stone'), ...feet(9.5, 11.4, 'stone', 0.2), [11.5, (e) => e.jump()], [12.25, (e) => e.land(6.4, 'stone')], ...feet(12.6, 15, 'stone')],
    look: (t) => ({ ...at(0, -go(t).metres), speed: go(t).speed }),
  }
}

function awayOnTheSkiff(): Exhibit {
  const at = around(1)
  const go = pace([3, 0], [5, 4], [9, 15.5], [13, 27], [19, 27], [25, 0])
  return {
    name: 'Away on the skiff',
    group: 'Moments',
    hint: 'A whistle, the skiff comes, and from standing still to full speed and back.',
    seconds: 29,
    cues: [hear(0.5, 'whistle'), ...feet(26, 28, 'sand')],
    look: (t) => ({ ...at(0, 200 - go(t).metres), speed: go(t).speed, skiff: t > 3 && t < 25.4 ? go(t).speed : null, life: 0.1 }),
  }
}

/** A young river that winds along a straight line, 3 to 9 m from it: where it is after so many bends of 5.2 m. */
const bend = (at: (x: number, z: number) => Point, k: number): Point => at(6 + 2.4 * Math.sin(k / 2.7) + 0.8 * Math.sin(k * 1.3), 40 - 5 * k)
const river = (at: (x: number, z: number) => Point): Point[] => Array.from({ length: 70 }, (_, k) => bend(at, k))

function onTheRiver(): Exhibit {
  const at = around(4)
  const go = pace([0, 15.5], [13, 15.5], [18, 0], [19.5, 0], [19.6, 1.4], [22.5, 1.4], [22.6, 0])
  // The white head of the water keeps 26 m ahead of whoever rides, and runs on alone when they stop.
  let head = 0
  const front = { kind: 'fall', size: 0.5, at: bend(at, 0) } as const satisfies Water
  return {
    name: 'With the river that came back',
    group: 'Moments',
    hint: 'One rides on it, its head runs a little ahead, and riffle after riffle passes; then one gets off, wades out and stays on the bank.',
    seconds: 34,
    cues: [flows(0, { kind: 'stream', size: 0.7, at: river(at), wet: (along) => clamp((head * 5.2 - along) / 7, 0, 1) }), flows(0, front), ...feet(19.6, 21, 'water', 0.36), ...feet(21, 22.5, 'grass', 0.36)],
    look: (t) => {
      const { speed, metres } = go(t)
      const k = (Math.min(metres, 240.25) + 20) / 5
      const out = smoothstep(19.5, 22.5, t)
      const [here, next] = [bend(at, k), bend(at, k + 0.5)]
      head = k + (26 + 8 * Math.max(0, t - 18)) / 5
      Object.assign(front.at, bend(at, head))
      return { x: here.x - 5 * out, z: here.z, yaw: lerp(Math.atan2(next.x - here.x, here.z - next.z), 1.3, out), speed, skiff: t < 19 ? speed : null, under: 'water', life: 0.85 }
    },
  }
}

function voices(): Exhibit {
  const at = around(4)
  const [keeper, guest, child, far, crew] = [at(1, -3), at(-2.6, -3.4), at(3.6, -2.4), at(-10, -22), at(-3, -7)]
  return {
    name: 'Everybody has a voice',
    group: 'Moments',
    hint: 'A greeting, a question, joy, worry, a refusal, no and yes, a call from afar, two at once, and a crew that sings while it hauls.',
    seconds: 29,
    cues: [
      says(0.6, 'keeper', 14, 'speech', keeper),
      says(3.2, 'guest', 9, 'question', guest),
      says(5.2, 'keeper', 12, 'joy', keeper),
      says(7.6, 'child', 10, 'worry', child),
      says(9.7, 'keeper', 6, 'refusal', keeper),
      hear(11.4, 'murmur-no', child),
      hear(12.6, 'murmur-yes', guest),
      says(14, 'shepherd', 7, 'shout', far),
      says(16.2, 'keeper', 10, 'speech', keeper),
      says(16.7, 'guest', 8, 'joy', guest),
      hear(19, 'song', crew, 0),
      hear(22.4, 'heave', crew, 0.8),
      hear(23.4, 'song', crew, 1 / 3),
      hear(26.8, 'heave', crew, 1),
    ],
    look: () => ({ ...at(0, 0), life: 0.4 }),
  }
}

function theFlock(): Exhibit {
  const at = around(3)
  const rng = createRng('flock')
  // Four beasts come running from thirty metres away and stop around one.
  const beasts = [[-9, -28], [4, -30], [11, -26], [-2, -24]] as const
  const paws = beasts.flatMap(([x, z], i) =>
    Array.from({ length: 26 }, (_, k): Cue => {
      const near = 1 - Math.min(1, (k / 26) * 1.02) * 0.9
      return hear(1.8 + i * 0.3 + k * 0.21 + rng.range(-0.03, 0.03), 'contact-sand', at(x * near, z * near), 0.05)
    }),
  )
  return {
    name: 'The flock',
    group: 'Moments',
    hint: 'A whistle, and they come: small feet in the sand, three calls. The small bird writes something down and flies on.',
    seconds: 16,
    cues: [hear(0.6, 'whistle'), hear(1.5, 'bleat', at(4, -29), 0.5), hear(4.6, 'bleat', at(-3, -13), 0.8), hear(8.4, 'bleat', at(2, -3), 0.6), hear(10.6, 'quill', at(-1.2, -1.6), 0.5), hear(12.2, 'quill', at(-1.2, -1.6), 0.5), hear(13.6, 'wings', at(-1.2, -1.6), 0.6), ...paws],
    look: () => ({ ...at(0, 0), life: 0.25 }),
  }
}

function heavyBar(): Exhibit {
  const at = around(2)
  const bar = at(0, -0.6)
  return {
    name: 'A heavy bar',
    group: 'Moments',
    hint: 'Both hands close around it, it is hauled from notch to notch and comes to rest; then a rope and a jar.',
    seconds: 16,
    cues: [
      [0, (e) => e.mood('work')],
      ...feet(0.4, 1.8, 'stone'),
      hear(2.1, 'grip', bar, 0.6),
      ...feet(2.6, 5.2, 'stone', 0.62),
      hear(3.4, 'notch', bar, 0.7),
      hear(4.7, 'notch', bar, 0.7),
      hear(4.7, 'contact-wood', bar, 0.35),
      hear(7, 'grip', at(0, -0.6), 0.6),
      hear(7.4, 'rope', at(0.4, -1.4), 0.7),
      hear(8.1, 'creak', at(0.4, -2.4), 0.8),
      ...feet(7.8, 9.4, 'stone', 0.71),
      hear(9.8, 'contact-rope', at(0.4, -1.4), 0.3),
      hear(11.6, 'lift', at(0, -0.6), 0.35),
      ...feet(12.2, 13.8, 'stone', 0.32),
      hear(14, 'contact-clay', at(0, -0.8), 0.35),
    ],
    look: () => ({ ...at(0, 0), life: 0.2 }),
  }
}

/**
 * What a rehearsal of the Cistern (seed 4, band 2) asked the ears for in its busiest seconds, from
 * 476.9 on: two bars are set, one stroke of the heron reaches three terraces, two pools run over
 * and sink again, and an eel drinks from each. tests/sound.test.ts and tools/sound-check.mjs render exactly this.
 */
const CISTERN: {
  readonly steps: readonly number[]
  readonly way: ReadonlyArray<readonly [at: number, x: number, y: number, z: number, yaw: number]>
  readonly asked: ReadonlyArray<readonly [at: number, name: string, x: number, z: number, strength: number]>
} = {
  steps: [
    0.13, 0.4, 1.02, 1.6, 1.83, 2.07, 2.3, 2.52, 2.75, 2.98, 3.22, 3.5, 3.77, 3.95, 4.57, 5.17, 5.78, 6.2, 6.43, 6.67, 6.9, 7.17, 7.53, 7.82, 8.53, 14.55,
  ],
  way: [
    [0, -0.9, 9.4, -20.8, 0.27], [0.35, 0, 9.5, -21.2, 0.13], [0.88, 0, 9.4, -20.5, 0.05], [1.42, 0, 9.4, -19.9, 0.02], [1.95, 1.3, 9.5, -20.1, -0.03],
    [2.48, 3.1, 9.4, -20.4, -0.17], [3.02, 4.9, 9.4, -20.7, -0.34], [3.55, 6.4, 9.6, -21, -0.51], [4.08, 7.2, 9.5, -21, -0.64], [4.62, 7.2, 9.4, -20.3, -0.69],
    [5.15, 7.2, 9.4, -19.6, -0.68], [5.68, 7.2, 9.4, -18.9, -0.65], [6.22, 7.1, 9.4, -18.7, -0.62], [6.75, 5.6, 9.5, -19.7, -0.59], [7.28, 4.3, 9.4, -20.5, -0.53],
    [7.82, 3.6, 9.4, -21, -0.48], [8.35, 3.6, 9.4, -20.4, -0.43], [8.88, 3.6, 9.4, -19.8, -0.4], [9.42, 3.6, 9.4, -19.7, -0.38], [9.95, 3.6, 9.4, -19.7, -0.37],
    [10.48, 3.6, 9.4, -19.7, -0.37], [11.02, 3.6, 9.4, -19.7, -0.37], [11.55, 3.6, 9.4, -19.7, -0.37], [12.08, 3.6, 9.4, -19.7, -0.37], [12.62, 3.6, 9.4, -19.7, -0.37],
    [13.15, 3.6, 9.4, -19.7, -0.37], [13.68, 3.6, 9.4, -19.7, -0.37], [14.22, 3.6, 9.4, -19.7, -0.37],
  ],
  asked: [
    [0.22, 'grip', 0, -21.8, 0.6], [1.32, 'notch', 0, -20.4, 0.7], [1.32, 'contact-wood', 0, -20.4, 0.35], [2.55, 'wings', -3.6, -23, 0.6],
    [3.78, 'grip', 7.2, -21.8, 0.6], [4.87, 'notch', 7.2, -20.4, 0.7], [5.92, 'notch', 7.2, -19.1, 0.7], [5.92, 'contact-wood', 7.2, -19.1, 0.35],
    [7.62, 'grip', 3.6, -21.6, 0.6], [8.98, 'contact-rope', 3.6, -20.2, 0.3], [8.98, 'quill', 3.6, -23, 0.5], [8.98, 'heron', 15.1, -41.3, 0.9],
    [9.17, 'channel', 0, -38.5, 0.7], [9.52, 'contact-water', -7.2, -36.7, 0.6], [9.52, 'contact-water', 0, -36.7, 0.4], [9.52, 'contact-water', 7.2, -36.7, 0.6],
    [10.08, 'contact-rope', 3.6, -21.6, 0.3], [10.22, 'contact-water', 0, -23.4, 0.5], [10.22, 'spill', 0, -28, 0.9], [10.52, 'pool-up', -11.2, -28.8, 0.76],
    [10.52, 'pool-up', 11.2, -28.8, 0.92], [11.02, 'contact-water', 11.2, -23.4, 0.5], [11.02, 'spill', 11.2, -28, 0.9], [11.15, 'contact-wood', -7.2, -21.8, 0.3],
    [11.15, 'contact-wood', 0, -21.8, 0.3], [11.15, 'contact-wood', 7.2, -21.8, 0.3], [11.52, 'eel', -4, -26.6, 0.8], [11.77, 'pool-down', 0, -28.8, 0.92],
    [12.03, 'pool-down', 0, -28.8, 0.84], [12.3, 'pool-down', 0, -28.8, 0.76], [12.32, 'eel', 7.2, -26.6, 0.8], [12.57, 'pool-down', 0, -28.8, 0.68],
    [12.57, 'pool-down', 11.2, -28.8, 0.92], [12.83, 'pool-down', 0, -28.8, 0.59], [12.83, 'pool-down', 11.2, -28.8, 0.84], [13.1, 'pool-down', 11.2, -28.8, 0.76],
    [13.37, 'pool-down', 11.2, -28.8, 0.68], [13.63, 'pool-down', 11.2, -28.8, 0.59],
  ],
}

function busyCistern(): Exhibit {
  const { steps, way, asked } = CISTERN
  return {
    name: 'The busy seconds of the Cistern',
    group: 'Moments',
    hint: 'Two bars are set, the heron dips once, three terraces get their share, two pools run over and sink again, and an eel drinks from each. Written down while a rehearsal played it.',
    seconds: 16,
    cues: [[0, (e) => e.mood('work')], ...steps.map((at): Cue => [at, (e) => e.step('stone', false)]), ...asked.map(([at, name, x, z, strength]) => hear(at, name, { x, z }, strength))],
    look: (t) => {
      const next = way.findIndex(([at]) => at > t)
      const [a, b] = [way.at(next < 0 ? -1 : Math.max(0, next - 1)), way.at(next)] as [(typeof way)[number], (typeof way)[number]]
      const u = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 0
      return { x: lerp(a[1], b[1], u), y: lerp(a[2], b[2], u), z: lerp(a[3], b[3], u), yaw: lerp(a[4], b[4], u), life: 0.5, height: 8.4 }
    },
  }
}

/** Two pools at rest and a dripping wall, as on a terrace of the Cistern. */
function terraceWaters(at: (x: number, z: number) => Point): Cue[] {
  return [flows(0, { kind: 'pool', size: 0.5, at: at(-5, -9) }), flows(0, { kind: 'pool', size: 0.4, at: at(5, -9) }), flows(0, { kind: 'drip', size: 0.3, at: at(0, -13) })]
}

function tooMuch(): Exhibit {
  const at = around(0)
  const [left, right] = [at(-5, -9), at(5, -9)]
  // One note is one step of the water against the wall; eight of them fill a pool.
  const level = (k: number): number => 0.35 + (0.65 * k) / 8
  return {
    name: 'More than the pool can hold',
    group: 'Scenes',
    hint: 'One stroke of the heron: one pool climbs step by step and spills, and the eel drinks what is lost; then the other one sinks.',
    seconds: 17,
    cues: [
      [0, (e) => e.mood('work')],
      ...terraceWaters(at),
      hear(1, 'grip', at(0, -0.6), 0.6),
      hear(2.4, 'contact-rope', at(0, 0.8), 0.3),
      hear(2.4, 'heron', at(-15, -20), 0.9),
      hear(2.6, 'channel', at(0, -18), 0.7),
      hear(2.95, 'contact-water', at(-3.6, -16), 0.6),
      hear(3.2, 'pour', at(-3.6, -12), 1),
      hear(3.2, 'pour', at(-5.8, -12), 0.5),
      ...[4, 5, 6, 7, 8].map((k, i) => hear(3.5 + 0.5 * i, 'pool-up', left, level(k))),
      hear(6, 'contact-water', left, 0.5),
      hear(6, 'spill', left, 0.9),
      hear(7.3, 'eel', at(-6, -5), 0.8),
      hear(8.4, 'contact-water', left, 0.25),
      ...[5, 4, 3, 2].map((k, i) => hear(11 + 0.5 * i, 'pool-down', right, level(k))),
    ],
    look: () => ({ ...at(0, 0), y: 2.2, life: 0.1 }),
  }
}

function aStorm(): Exhibit {
  const at = around(6)
  return {
    name: 'A storm',
    group: 'Moments',
    hint: 'It comes up within a few seconds. Two gusts, each announced a moment before it strikes; the second one is farther away. Then it lets go.',
    seconds: 34,
    cues: [[3, (e) => e.mood('tension')], hear(11, 'gust', at(-12, -8)), hear(12.5, 'sail', at(2, -5)), hear(12.8, 'creak', at(2, -5), 0.9), hear(21, 'gust', at(-10, -14), 0.7), [27, (e) => e.mood('calm')]],
    look: (t) => ({ ...at(0, 0), life: 0.05, storm: 0.9 * smoothstep(1, 8, t) * (1 - smoothstep(24, 31, t)) }),
  }
}

function theWaterReturns(): Exhibit {
  const at = around(0)
  const rope = at(3.7, 1.5)
  const terraces = Array.from({ length: 5 }, (_, k): Water & { size: number } => ({ kind: 'fall', size: 0, at: { ...at(k % 2 ? 5 : -5, 12 + 22 * k), y: -2.1 * k } }))
  const troughs: Water = { kind: 'pool', size: 0, at: at(-3, 6) }
  // From here on it is the great sluice of the Cistern: the wave takes seven seconds down the garden.
  const open = 8
  return {
    name: 'The water returns',
    group: 'Moments',
    hint: 'The great sluice, hauled open by two. The water bursts out, runs down through the garden, and the place awakens.',
    seconds: 44,
    cues: [
      [0, (e) => { for (const water of [...terraces, troughs]) water.size = 0; e.mood('tension') }],
      hear(1.2, 'grip', rope, 0.6),
      hear(1.6, 'rope', rope, 0.7),
      hear(2.4, 'creak', rope, 0.7),
      hear(3.6, 'notch', rope, 0.7),
      hear(4.2, 'creak', rope, 0.9),
      hear(5.6, 'notch', rope, 0.7),
      hear(6.2, 'creak', rope, 1),
      ...feet(1.9, open, 'stone', 0.66),
      hear(open, 'contact-water', at(0, -4), 1),
      hear(open, 'water-arrives'),
      [open, (e) => e.mood('wonder')],
      ...[...terraces, troughs].map((water) => flows(open, water)),
      ...Array.from({ length: 36 }, (_, i): Cue => {
        const u = (i + 1) / 36
        return [
          open + 0.4 + 7 * u,
          () => {
            terraces.forEach((fall, k) => (fall.size = 0.9 * smoothstep(k / 7, (k + 1.6) / 7, u)))
            troughs.size = 0.7 * smoothstep(5 / 7, 1, u)
          },
        ]
      }),
      says(open + 1.2, 'keeper', 10, 'joy', at(2.4, 1)),
      says(open + 9, 'gardener', 8, 'joy', at(-6, 9)),
      says(open + 10.4, 'keeper', 14, 'speech', at(2.4, 1)),
      hear(open + 13, 'bleat', at(-4, 12), 0.6),
      hear(open + 17, 'wings', at(-2, -2), 0.6),
      ...feet(open + 21, open + 26, 'stone'),
    ],
    look: (t) => ({ ...at(0, 0), life: 0.1 + 0.7 * smoothstep(open + 1, open + 16, t) }),
  }
}

function offTheCliff(): Exhibit {
  const at = around(7)
  const down = 13.6
  const go = pace([0, 6.6], [2, 6.6], [3.2, 9.5], [down, 9.5], [down + 0.3, 3.4], [down + 3, 3.4], [down + 3.2, 0])
  const fire = at(3, -122)
  return {
    name: 'Off the cliff, down to a fire',
    group: 'Moments',
    hint: 'A run, a jump, the glider opens, eleven seconds of air; then sand under the feet, night falls, somebody sits by a fire.',
    seconds: 40,
    cues: [
      ...feet(0, 2, 'stone', 0.2),
      [2.05, (e) => e.jump()],
      [0, (e) => void e.fires.add(fire)],
      [down, (e) => e.land(4.4, 'sand')],
      ...feet(down + 0.4, down + 3, 'sand'),
      [down + 4, (e) => e.mood('rest')],
      says(down + 6, 'somebody by the fire', 12, 'speech', at(4.5, -123)),
      hear(down + 9.5, 'contact-metal', at(4.2, -122.6), 0.12),
    ],
    look: (t) => ({ ...at(0, -go(t).metres), height: t < 2.05 || t > down ? 0 : 26 * (1 - (t - 2.05) / (down - 2.05)), speed: go(t).speed, gliding: t > 2.5 && t < down, night: smoothstep(8, 18, t), life: 0.5 }),
  }
}

// ---------------------------------------------------------------- the rest

const scenes: Exhibit[] = [
  tooMuch(),
  { name: 'Bare desert', group: 'Scenes', hint: 'Almost nothing: the wind, the first question of the music.', seconds: 40, cues: [] },
  { name: 'Green valley', group: 'Scenes', hint: 'What the desert can become.', seconds: 40, cues: [flows(0, { kind: 'stream', size: 0.6, at: river(around(5)) })], look: () => ({ ...around(5)(0, -100), life: 0.95 }) },
  { name: 'Night by the fire', group: 'Scenes', hint: 'Rest.', seconds: 40, cues: [[0, (e) => e.mood('rest')], [0, (e) => void e.fires.add(around(6)(1.5, -2))]], look: () => ({ ...around(6)(0, 0), life: 0.6, night: 1 }) },
  { name: 'Nothing but the place', group: 'Scenes', hint: 'A place that has to be listened to: no music at all, the same air for everybody.', seconds: 20, cues: [[0, (e) => e.mood('hush')], hear(8, 'snore', around(2)(5, -14)), hear(14, 'hoof', around(2)(-9, -12)), hear(14.3, 'hoof', around(2)(-9, -12))], look: () => ({ ...around(2)(0, 0), life: 0.6, night: 1 }) },
]

const REGIONS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
/** The question as each region asks it, in half-grown land. */
const regions = REGIONS.map((name, eighth): Exhibit => ({ name: `Music of the ${name}`, group: 'Regions', seconds: 40, cues: [], look: () => ({ ...around(eighth)(0, 0), life: 0.7 }) }))

const moving: Exhibit[] = [
  ...SURFACES.flatMap((surface): Exhibit[] => [
    { name: `walk on ${surface}`, group: 'Moving', seconds: 2, cues: feet(0, 1.6, surface) },
    { name: `run on ${surface}`, group: 'Moving', seconds: 2, cues: feet(0, 1.6, surface, 0.2) },
  ]),
  ...(['sand', 'grass', 'stone', 'water'] as const).map((under): Exhibit => ({
    name: `ride over ${under}`,
    group: 'Moving',
    hint: 'From standing still to full speed and back.',
    seconds: 8.5,
    cues: [],
    look: (t) => {
      const speed = 27 * Math.sin(Math.PI * clamp((t - 0.3) / 7, 0, 1))
      return { speed, skiff: t > 0.3 && t < 7.3 ? speed : null, under }
    },
  })),
  { name: 'jump', group: 'Moving', seconds: 1, cues: [[0, (e) => e.jump()]] },
  { name: 'land softly', group: 'Moving', seconds: 1, cues: [[0, (e) => e.land(4, 'sand')]] },
  { name: 'land hard', group: 'Moving', seconds: 1.2, cues: [[0, (e) => e.land(14, 'stone')]] },
  { name: 'spyglass', group: 'Moving', seconds: 2.8, cues: [[0, (e) => e.lens(true)], [1.5, (e) => e.lens(false)]] },
]

const TONES: readonly Tone[] = ['speech', 'shout', 'question', 'joy', 'worry', 'refusal']
const people: Exhibit[] = [
  ...TONES.map((tone): Exhibit => ({ name: `one voice, ${tone}`, group: 'Voices', seconds: 3, cues: [says(0, 'mara', 13, tone, STANDING)] })),
  ...['odo', 'ines', 'bako', 'tamar', 'jorin'].map((id): Exhibit => ({ name: `another voice, ${id}`, group: 'Voices', seconds: 3, cues: [says(0, id, 13, 'speech', STANDING)] })),
  ...(['murmur-yes', 'murmur-no'] as const).map((name): Exhibit => ({ name, group: 'Voices', seconds: 1.5, cues: [hear(0, name)] })),
  ...[0, 1, 2, 3].map((line): Exhibit => ({ name: `song, line ${line + 1}`, group: 'Voices', seconds: 4, cues: [hear(0, 'song', null, line / 3)] })),
]

/** One exhibit for each name: from low to high where the strength is a height, light and heavy where it picks something else. */
const names = (Object.keys(WORDS) as SoundName[]).flatMap((name): Exhibit[] => {
  const { pieces, least, from } = WORDS[name]
  const one = (label: string, strength: number): Exhibit => ({ name: label, group: 'Names', seconds: name === 'kettle' ? 5 : 3, cues: [hear(0, name, null, strength)] })
  if (pieces.length === 1) return [one(name, 1)]
  if (least < 1) return [one(`${name}, light`, 0.1), one(name, 1)]
  return [{ name: `${name}, from low to high`, group: 'Names', seconds: 0.7 * pieces.length + 1, cues: pieces.map((_, i) => hear(0.7 * i, name, null, lerp(from, 1, i / (pieces.length - 1)))) }]
})

/** Everything the bench can play. The moments are in the order in which somebody new should hear them. */
export const EXHIBITS: readonly Exhibit[] = [firstSteps(), awayOnTheSkiff(), onTheRiver(), voices(), theFlock(), heavyBar(), busyCistern(), aStorm(), theWaterReturns(), offTheCliff(), ...scenes, ...regions, ...moving, ...people, ...names]

/** Everything a player and a world can ask for, all at once and at random, but the same every time. */
export function busyPlay(seconds: number): Exhibit {
  const rng = createRng('busy')
  const here = (t: number): { x: number; z: number } => ({ x: 420 * Math.sin(t / 31), z: 420 * Math.cos(t / 23) })
  const near = (t: number): Point => ({ x: here(t).x + rng.range(-9, 9), z: here(t).z + rng.range(-9, 9) })
  const all = [...SOUND_NAMES].filter((name) => name !== 'water-arrives')
  const lasting: Array<() => void> = []
  // Seconds between two of them, and what is told.
  const habits: ReadonlyArray<readonly [number, (t: number) => Cue[1]]> = [
    [0.25, () => { const [surface, run] = [rng.pick(SURFACES), rng.chance(0.5)]; return (e) => e.step(surface, run) }],
    [0.12, (t) => hear(t, rng.pick(all), near(t), rng.next())[1]],
    [1.5, (t) => says(t, rng.pick(['mara', 'odo', 'ines', 'bako', 'keeper']), rng.int(3, 26), rng.pick(TONES), near(t))[1]],
    [4, () => (e) => { e.jump(); e.land(rng.range(3, 14), 'stone') }],
    [6, () => (e) => e.lens(rng.chance(0.5))],
    [16, () => { const act = rng.pick(ACTS); return (e) => e.mood(act) }],
    [70, (t) => hear(t, 'water-arrives')[1]],
    [3, (t) => (e) => {
      lasting.push(e.waters.add({ kind: rng.pick(['fall', 'pool', 'drip', 'stream'] as const), size: rng.next(), at: near(t) }))
      if (rng.chance(0.3)) lasting.push(e.fires.add(near(t)))
      if (rng.chance(0.3)) lasting.push(e.rooms.add({ ...near(t), radius: 20, depth: rng.next() }))
      if (lasting.length > 14) lasting.shift()?.()
    }],
  ]
  const cues = habits.flatMap(([gap, tell]) => {
    const list: Cue[] = []
    for (let t = gap * rng.next(); t < seconds; t += gap * rng.range(0.5, 1.5)) list.push([t, tell(t)])
    return list
  })
  const wave = (t: number, s: number): number => 0.5 + 0.5 * Math.sin(t / s)
  return {
    name: 'Busy play',
    group: 'Busy',
    seconds,
    cues,
    look: (t) => ({ ...here(t), yaw: t / 9, life: wave(t, 41), height: 24 * wave(t, 47), speed: 27 * wave(t, 12), storm: wave(t, 23), night: wave(t, 40), skiff: t % 40 < 20 ? 27 * wave(t, 3) : null, gliding: t % 13 < 5 }),
  }
}

// ---------------------------------------------------------------- into memory

const RATE = 48000
/** Offline contexts stop only between blocks of so many samples. */
const BLOCK = 128
const foundry = new Foundry()

function base64(samples: Float32Array<ArrayBuffer>): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1] ?? '')
    reader.readAsDataURL(new Blob([samples]))
  })
}

/** Plays an exhibit into memory, with some seconds of nothing before and after it: both channels as base64 of 32-bit floats. */
export async function render(exhibit: Exhibit, volumes: Partial<Volumes> = {}, lead = 0, tail = 0): Promise<{ rate: number; left: string; right: string }> {
  const seconds = lead + exhibit.seconds + tail
  const context = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE)
  const sound = new Sound({ context, foundry })
  const ears = new SoundBoard(sound)
  sound.setVolumes(volumes)
  const go = perform(ears, exhibit)
  const look = async (now: number): Promise<void> => {
    go(now - lead)
    sound.tick()
    await sound.settled()
  }
  ears.unlock()
  await ears.prepare()
  const times = [...Array.from({ length: Math.ceil(seconds / 0.05) }, (_, i) => i * 0.05), ...exhibit.cues.map(([at]) => at + lead)]
  for (const block of new Set(times.map((t) => Math.ceil((t * RATE) / BLOCK)))) {
    const t = (block * BLOCK) / RATE
    if (block > 0 && t < seconds - 0.01) void context.suspend(t).then(() => look(t)).then(() => context.resume())
  }
  await look(0)
  const done = await context.startRendering()
  ears.dispose()
  return { rate: RATE, left: await base64(done.getChannelData(0)), right: await base64(done.getChannelData(1)) }
}

// ---------------------------------------------------------------- the page

function element<K extends keyof HTMLElementTagNameMap>(name: K, parent: HTMLElement, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(name)
  e.textContent = text
  parent.append(e)
  return e
}

function section(bench: HTMLElement, title: string, text = ''): HTMLElement {
  const s = element('section', bench)
  element('h2', s, title)
  if (text) element('p', s, text)
  return s
}

function button(parent: HTMLElement, name: string, act: () => void): HTMLButtonElement {
  const b = element('button', parent, name)
  b.type = 'button'
  b.onclick = act
  return b
}

function slider(parent: HTMLElement, name: string, value: number, act: (v: number) => void): void {
  const label = element('label', parent)
  element('span', label, name)
  const input = element('input', label)
  const shown = element('output', label, value.toFixed(2))
  Object.assign(input, { type: 'range', min: '0', max: '1', step: '0.01', value: String(value) })
  input.oninput = () => {
    shown.textContent = Number(input.value).toFixed(2)
    act(Number(input.value))
  }
  act(value)
}

/** Buttons of which one stays pressed. */
function choice<T>(parent: HTMLElement, options: ReadonlyArray<readonly [string, T]>, act: (v: T) => void): void {
  const row = element('div', parent)
  row.className = 'row'
  const buttons = options.map(([name, v]) =>
    button(row, name, () => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.textContent === name))
      act(v)
    }),
  )
  buttons[0]?.setAttribute('aria-pressed', 'true')
}

/** One exhibit plays at a time, on a desk of its own that is thrown away afterwards. */
function open(bench: HTMLElement): void {
  // Whoever clicks a few seconds from now need not wait.
  void new Sound({ foundry }).prepare()
  const volumes: Partial<Volumes> = {}
  let stop = (): void => {}
  const show = (exhibit: Exhibit, pressed?: HTMLElement): void => {
    stop()
    const sound = new Sound({ foundry })
    const ears = new SoundBoard(sound)
    sound.setVolumes(volumes)
    ears.unlock()
    const go = perform(ears, exhibit)
    let from = 0
    pressed?.setAttribute('aria-pressed', 'true')
    const clock = setInterval(() => {
      if (!sound.running) return
      from ||= performance.now()
      const t = (performance.now() - from) / 1000
      if (t > exhibit.seconds + 2) stop()
      else go(t)
    }, 1000 / 60)
    stop = () => {
      clearInterval(clock)
      pressed?.setAttribute('aria-pressed', 'false')
      ears.dispose()
      stop = () => {}
    }
  }

  const moments = section(bench, 'Listen to these first', 'Ten moments of the game as it plays them. Headphones are best; turn the volume until the people in the fourth one are as loud as somebody across a table, and leave it there.')
  moments.className = 'wide'
  for (const e of EXHIBITS.filter((x) => x.group === 'Moments')) {
    const row = element('div', moments)
    row.className = 'moment'
    const b = button(row, e.name, () => show(e, b))
    element('span', row, `${e.hint ?? ''} ${e.seconds} s.`)
  }
  button(moments, 'Stop', () => stop())

  const here = { ...STANDING }
  const water = { kind: 'stream' as Water['kind'], size: 0 }
  const world = section(bench, 'Stand somewhere', 'Starts with the button and goes on until something else is played.')
  let act: (typeof ACTS)[number] = 'calm'
  let ears: SoundBoard | null = null
  const stand = (): void => {
    const place: Water = { kind: water.kind, size: water.size, at: { x: here.x + 3, z: here.z - 4 } }
    show({ name: 'Here', group: 'Here', seconds: 3600, cues: [[0, (e) => ((ears = e), e.mood(act), void e.waters.add(place))]], look: () => ({ ...here, gliding: here.height > 0 }) })
  }
  button(world, 'Stand here', stand)
  choice(world, REGIONS.map((name, i) => [name, i] as const), (eighth) => Object.assign(here, around(eighth)(0, 0)))
  choice(world, ACTS.map((a) => [a, a] as const), (a) => {
    act = a
    ears?.mood(a)
  })
  choice(world, (['stream', 'fall', 'pool', 'drip'] as const).map((k) => [k, k] as const), (kind) => {
    water.kind = kind
    stand()
  })
  slider(world, 'water', 0, (size) => (water.size = size))
  for (const [name, most] of [['life', 1], ['night', 1], ['storm', 1], ['height', 24], ['speed', 27]] as const) slider(world, name, here[name] / most, (v) => (here[name] = v * most))
  slider(world, 'skiff', 0, (v) => (here.skiff = v > 0 ? v * 27 : null))

  const desk = section(bench, 'Volumes', 'Counts from the next thing that is played.')
  for (const name of ['master', 'music', 'ambience', 'effects', 'voices'] as const) slider(desk, name, 1, (v) => (volumes[name] = v))

  for (const group of new Set(EXHIBITS.map((e) => e.group))) {
    if (group === 'Moments') continue
    const all = section(bench, group)
    if (group === 'Names') all.className = 'wide'
    const row = element('div', all)
    row.className = 'row'
    for (const e of EXHIBITS.filter((x) => x.group === group)) {
      const b = button(row, e.name, () => show(e, b))
      b.title = e.hint ?? ''
    }
  }
}

if (typeof document !== 'undefined') open(document.getElementById('bench') as HTMLElement)
