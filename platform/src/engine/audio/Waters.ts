import type { Rng } from '@/core/rng'
import { noise2 } from '@/world/noise'
import { Knob, panner, type Desk, type Place } from './Desk'
import { ease, limit, mix } from './dsp'
import { Endless, Layer } from './Endless'
import type { Foundry } from './Foundry'
import { order } from './recipes'

/** Water that can be heard. It may be changed while it is: a pool that fills, a stream that grows. */
export interface Water {
  readonly kind: 'stream' | 'fall' | 'pool' | 'drip'
  /** How much of it there is, 0..1. */
  size: number
  /**
   * Where it is; the point may move. Water that runs along has the points of its way instead and is
   * heard where it comes closest. A way is measured only once: one that changes needs a new list.
   */
  readonly at: Place | readonly Place[]
  /**
   * How full such a way is so many metres from its beginning, 0 a dry bed .. 1; without this it
   * runs from one end to the other. Asked again and again, so the water may be on its way.
   */
  wet?(along: number): number
}

/** A riffle is a place where a stream runs over stones: brighter than the rest, and one passes it. */
type Voice = Water['kind'] | 'riffle'

/** Waters that sound at once. */
const HEARD = 6
const LOUDNESS: Record<Voice, number> = { stream: 0.38, riffle: 0.36, fall: 0.46, pool: 0.2, drip: 0.2 }
/** Metres from one riffle to the next, more or less, and how far along the stream they are looked for. */
const RIFFLES = 17
const AROUND = 24
/** Nobody hears a stream from further away, metres. */
const BEYOND = 90
/** A bed that is only just getting wet counts as so much further away than a full one, metres. */
const SHALLOW = 10
/** Ways are cut into pieces no longer than this, metres. */
const PIECE = 4
const SEED = 3119

/** Distance at which a water has lost half its voice. */
function reachOf(kind: Voice, size: number): number {
  return kind === 'fall' ? mix(5, 20, size) : kind === 'drip' ? 7 : kind === 'riffle' ? mix(3, 6.5, size) : mix(2.5, 9, size)
}

/** How much of its voice a water has: even a small one is heard, but one that begins comes from nothing. */
function voiceOf(size: number): number {
  return mix(0.35, 1, size) * ease(0, 0.12, size)
}

type Point = Required<Place>

/** The way of a stream with its metres counted. */
interface Course {
  /** Close together, so that the water can stop anywhere between two that were given. */
  points: Point[]
  /** Metres from the beginning to each point. */
  upTo: number[]
  length: number
  /** A circle around all of it. */
  middle: { x: number; z: number }
  radius: number
  /** Tells it from other ways. */
  number: number
}

function between(a: Place, b: Place, t: number): Point {
  return { x: mix(a.x, b.x, t), y: mix(a.y ?? Number.NaN, b.y ?? Number.NaN, t), z: mix(a.z, b.z, t) }
}

function measured(way: readonly Place[]): Course {
  const points: Point[] = []
  const upTo: number[] = []
  let length = 0
  way.forEach((b, i) => {
    const a = way[i - 1] ?? b
    const far = Math.hypot(b.x - a.x, b.z - a.z)
    const n = Math.max(1, Math.ceil(far / PIECE))
    for (let k = 1; k <= n; k++) {
      points.push(between(a, b, k / n))
      upTo.push(length + (far * k) / n)
    }
    length += far
  })
  const middle = { x: 0, z: 0 }
  for (const { x, z } of points) {
    middle.x += x / points.length
    middle.z += z / points.length
  }
  const radius = points.reduce((most, { x, z }) => Math.max(most, Math.hypot(x - middle.x, z - middle.z)), 0)
  return { points, upTo, length, middle, radius, number: noise2(length, way.length, SEED) }
}

/** One thing to listen to: a water, or one riffle of it. */
interface Spot {
  water: Water
  /** Number of the riffle; -1 is the water as a whole. */
  riffle: number
  kind: Voice
  x: number
  y: number
  z: number
  /** How much water there is here, 0..1. */
  size: number
  /** What the ground makes of it here: around 1, and different every few metres. */
  colour: number
  /** 0..1, what size and distance leave of it. */
  heard: number
  rank: number
}

/** A water that sounds. */
class Spring {
  private readonly source: Endless | null
  private readonly layer: Layer
  private readonly side: Knob | null
  private readonly wet: Knob
  private readonly out: AudioNode
  private nextDrop = 0
  private drops = 0
  leaving = 0

  constructor(
    private readonly desk: Desk,
    private readonly foundry: Foundry,
    private readonly rng: Rng,
    /** The last that was seen of it; it fades out where that was. */
    public spot: Spot,
  ) {
    const c = desk.context
    const { kind } = spot
    const entrance = c.createGain()
    // Its bubbles are tuned, so every slice has to keep its pitch.
    this.source = kind === 'drip' ? null : new Endless(desk, foundry, order('flow', { kind }), rng.fork('flow'), { length: 6.5, overlap: 1.6, stray: 0.003 })
    this.source?.out.connect(entrance)
    this.layer = new Layer(desk, entrance, 'lowpass', kind === 'riffle' ? 0.12 : 0.25)
    const turned = panner(c)
    this.side = turned && new Knob(turned.pan, 0.12)
    this.out = turned ? this.layer.out.connect(turned) : this.layer.out
    this.out.connect(desk.bus.ambience)
    const send = c.createGain()
    send.gain.value = 0
    this.wet = new Knob(send.gain, 0.3)
    this.layer.out.connect(send).connect(desk.echo.ambience)
  }

  /** `present` is false once it has given way to nearer ones; `still` holds back single drops. */
  tick(now: number, present: boolean, still: boolean): void {
    const { kind, x, y, z, size, colour } = this.spot
    const { gain, pan, cutoff } = this.desk.hear(x, y, z, reachOf(kind, size))
    const loud = LOUDNESS[kind] * voiceOf(size) * colour
    this.side?.turn(pan, now)
    if (this.source) {
      this.layer.set(now, present ? loud * gain : 0, cutoff * colour, -3)
      this.wet.turn(0.5 / Math.sqrt(Math.max(0.04, gain)), now)
      this.source.tick(now, present && loud * gain > 0.001)
    } else if (present && now > this.nextDrop) {
      if (this.nextDrop > 0 && !still) this.fallOnce(loud * gain, pan, cutoff)
      this.nextDrop = now + mix(2.6, 0.45, size) * this.rng.range(0.55, 1.6)
    }
    this.leaving = present ? 0 : this.leaving || now + 1.5
  }

  private fallOnce(gain: number, pan: number, cutoff: number): void {
    const one = order('drop', {}, this.drops++ % 8)
    const buffer = this.foundry.ready(one, this.desk.context)
    if (!buffer) this.foundry.want(one, this.desk.now, { keep: true })
    else if (gain > 0.002) this.desk.play(buffer, { bus: 'ambience', gain: gain * this.rng.range(0.4, 1), pan, cutoff, room: 1.5, speed: this.rng.range(0.85, 1.2) })
  }

  unplug(): void {
    this.out.disconnect()
    this.layer.out.disconnect()
  }
}

/**
 * Keeps the few waters audible that are nearest to the ears. A stream is one broad voice at its
 * closest point and a chain of riffles that come towards one, pass and stay behind, so that
 * riding beside it is company and not a loudspeaker on the shoulder.
 */
export class Waters {
  /** 0..1, how much of what one hears is water. Everything else steps back a little for it. */
  company = 0
  private readonly courses = new WeakMap<readonly Place[], Course>()
  private springs: Spring[] = []
  private readonly spots: Spot[] = []

  constructor(
    private readonly desk: Desk,
    private readonly foundry: Foundry,
    private readonly rng: Rng,
  ) {}

  /** Listens to all there is. While it is to be `still`, only waters that flow evenly are heard. */
  tick(now: number, around: Iterable<Water>, ear: Readonly<{ x: number; z: number }>, still: boolean): void {
    const { spots } = this
    spots.length = 0
    for (const water of around) {
      if (!(water.size > 0)) continue
      if (isWay(water.at)) this.follow(water, water.at, ear)
      else this.consider({ water, riffle: -1, kind: water.kind, x: water.at.x, y: water.at.y ?? Number.NaN, z: water.at.z, size: limit(water.size, 0, 1), colour: 1, heard: 0, rank: 0 })
    }
    spots.sort((a, b) => b.rank - a.rank)
    if (spots.length > HEARD) spots.length = HEARD
    this.company = spots.reduce((most, s) => Math.max(most, s.heard), 0)
    for (const spring of this.springs) {
      const spot = spots.find((s) => isSame(s, spring.spot))
      if (spot) spring.spot = spot
      spring.tick(now, spot !== undefined, still)
    }
    if (this.springs.some((s) => s.leaving > 0 && now > s.leaving)) {
      this.springs = this.springs.filter((s) => {
        const gone = s.leaving > 0 && now > s.leaving
        if (gone) s.unplug()
        return !gone
      })
    }
    for (const spot of spots) {
      if (!this.springs.some((s) => isSame(s.spot, spot))) this.springs.push(new Spring(this.desk, this.foundry, this.rng.fork(`${spot.kind} ${Math.round(spot.x)} ${Math.round(spot.z)}`), spot))
    }
  }

  private consider(spot: Spot): void {
    spot.heard = this.desk.hear(spot.x, spot.y, spot.z, reachOf(spot.kind, spot.size)).gain * voiceOf(spot.size)
    // What already sounds has a head start, so that two equally near waters do not flicker.
    spot.rank = spot.heard * LOUDNESS[spot.kind] * (this.springs.some((s) => isSame(s.spot, spot)) ? 1.35 : 1)
    if (spot.rank > 0.0015) this.spots.push(spot)
  }

  /** The closest point of a stream at which there is water, and the riffles up and down from there. */
  private follow(water: Water, way: readonly Place[], ear: Readonly<{ x: number; z: number }>): void {
    let course = this.courses.get(way)
    if (!course) this.courses.set(way, (course = measured(way)))
    const { points, upTo, length, middle, radius, number } = course
    if (Math.hypot(ear.x - middle.x, ear.z - middle.z) > radius + BEYOND) return
    const fullAt = (at: number): number => limit(water.wet?.(at) ?? 1, 0, 1)
    const sizeAt = (at: number): number => limit(water.size, 0, 1) * fullAt(at)
    let nearest = Infinity
    let along = 0
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1] as Point, points[i] as Point]
      const [dx, dz] = [b.x - a.x, b.z - a.z]
      const t = limit(((ear.x - a.x) * dx + (ear.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
      const far = Math.hypot(a.x + dx * t - ear.x, a.z + dz * t - ear.z)
      if (far >= nearest) continue
      const at = mix(upTo[i - 1] as number, upTo[i] as number, t)
      const full = fullAt(at)
      if (full === 0 || far + SHALLOW * (1 - full) >= nearest) continue
      nearest = far + SHALLOW * (1 - full)
      along = at
    }
    if (nearest > BEYOND) return
    this.consider({ water, riffle: -1, kind: 'stream', ...pointAt(course, along), size: sizeAt(along), colour: 1 + 0.32 * noise2(along / 7, number, SEED), heard: 0, rank: 0 })
    if (nearest > 40) return
    for (let k = Math.max(0, Math.floor((along - AROUND) / RIFFLES)); k <= (along + AROUND) / RIFFLES; k++) {
      const at = (k + 0.5 + 0.42 * noise2(k * 1.7, number, SEED)) * RIFFLES
      if (at < length && sizeAt(at) > 0) this.consider({ water, riffle: k, kind: 'riffle', ...pointAt(course, at), size: sizeAt(at), colour: 1 + 0.3 * noise2(k * 2.3, number + 9, SEED), heard: 0, rank: 0 })
    }
  }
}

function isWay(at: Water['at']): at is readonly Place[] {
  return Array.isArray(at)
}

function isSame(a: Spot, b: Spot): boolean {
  return a.water === b.water && a.riffle === b.riffle
}

function pointAt({ points, upTo }: Course, metres: number): Point {
  let i = 1
  while (i < points.length - 1 && (upTo[i] as number) < metres) i++
  const b = points[Math.min(i, points.length - 1)] as Point
  const a = points[i - 1] ?? b
  const span = (upTo[i] ?? 0) - (upTo[i - 1] ?? 0)
  return between(a, b, span > 0 ? limit((metres - (upTo[i - 1] as number)) / span, 0, 1) : 0)
}
