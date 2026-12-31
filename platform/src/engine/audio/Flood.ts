import type { Rng } from '@/core/rng'
import { Knob, panner, PLACED, type Desk, type Place } from './Desk'
import { ease, mix } from './dsp'
import { Endless, Layer } from './Endless'
import type { Foundry } from './Foundry'
import { order, type Order } from './recipes'
import type { Bloom } from './score'

/** A whole basin that fills is half as loud from this far away, metres. */
const REACH = 40
/** Drops fall this far around the middle of it, metres. */
const BASIN = 4

/**
 * The water of an awakening: a tremor far below, drops that hurry, the gush, then a young
 * stream that stays while the music goes home. It is where the spring is; whoever rides away
 * from it leaves the water behind and keeps the music.
 */
export class Flood {
  private readonly deep: Endless
  private readonly flow: Endless
  private readonly fall: Endless
  private readonly tremor: Layer
  private readonly stream: Layer
  private readonly gush: Layer
  private readonly near: Knob
  private readonly side: Knob | null
  private at: Readonly<Place> = { x: 0, z: 0 }
  private from = -1
  private time: Bloom | null = null
  private nextDrop = 0
  private drops = 0
  private broken = false

  constructor(
    private readonly desk: Desk,
    private readonly foundry: Foundry,
    private readonly rng: Rng,
  ) {
    this.deep = new Endless(desk, foundry, order('air', { bright: false }), rng.fork('deep'))
    // Both are tuned to the notes of the music that flowers above them.
    const steady = { length: 6.5, overlap: 1.6, stray: 0.003 }
    this.flow = new Endless(desk, foundry, order('flow', { kind: 'stream' }), rng.fork('stream'), steady)
    this.fall = new Endless(desk, foundry, order('flow', { kind: 'fall' }), rng.fork('fall'), steady)
    this.tremor = new Layer(desk, this.deep.out, 'lowpass', 0.2)
    this.stream = new Layer(desk, this.flow.out, 'lowpass', 0.3)
    this.gush = new Layer(desk, this.fall.out, 'lowpass', 0.3)
    const c = desk.context
    const out = c.createGain()
    this.near = new Knob(out.gain, 0.2)
    const turned = panner(c)
    this.side = turned && new Knob(turned.pan, 0.2)
    ;(turned ? out.connect(turned) : out).connect(desk.steady)
    const wet = c.createGain()
    wet.gain.value = 0.6 / PLACED
    out.connect(wet).connect(desk.echo.effects)
    for (const layer of [this.tremor, this.stream, this.gush]) layer.out.connect(out)
  }

  start(now: number, time: Bloom, at: Place): void {
    this.at = at
    this.from = now + 0.4
    this.time = time
    this.nextDrop = this.from + 0.5
    this.broken = false
  }

  tick(now: number): void {
    const { time } = this
    if (!time) return
    const { gain, pan } = this.desk.hearFrom(this.at, REACH)
    this.near.turn(gain * PLACED, now)
    this.side?.turn(pan, now)
    const t = now - this.from
    const { breaks, begins, peaks, home, seconds } = time
    const rising = ease(0, breaks, t)
    const after = ease(breaks - 0.15, breaks + 0.5, t)
    const settled = ease(peaks, home, t)
    const gone = 1 - ease(seconds - 1, seconds + 7, t)
    this.tremor.set(now, (0.6 * rising ** 1.5 * (1 - 0.75 * after) + 0.1 * after * (1 - settled)) * gone, 60 + 110 * rising, 2)
    this.gush.set(now, 0.4 * after * mix(1, 0.24, ease(breaks + 0.6, begins + 2.5, t)) * (1 - 0.9 * settled) * gone, 500 + 4200 * after, -2)
    this.stream.set(now, (0.16 * ease(breaks * 0.55, breaks, t) + 0.12 * after + 0.1 * settled) * gone, 260 + 1500 * rising ** 2 + 6500 * after, -2)
    this.deep.tick(now, this.tremor.loudness > 0.002)
    this.flow.tick(now, this.stream.loudness > 0.002)
    this.fall.tick(now, this.gush.loudness > 0.002)
    if (t < breaks && now > this.nextDrop) {
      this.fallIn(order('drop', {}, this.drops++ % 8), mix(0.035, 0.14, rising) * this.rng.range(0.5, 1), 1.2, this.rng.range(0.85, 1.25))
      this.nextDrop = now + mix(1.1, 0.07, rising ** 0.7) * this.rng.range(0.6, 1.5)
    }
    if (!this.broken && t >= breaks) {
      this.broken = true
      for (const [size, gain] of [[1, 0.21], [2 / 3, 0.11]] as const) this.fallIn(order('splash', { size }, 0), gain, 0.8, 0.9)
    }
    if (t > seconds + 9) this.time = null
  }

  /** Something falls into the basin, somewhere. */
  private fallIn(what: Order, gain: number, room: number, speed: number): void {
    const { at, rng } = this
    const buffer = this.foundry.ready(what, this.desk.context)
    if (buffer) this.desk.play(buffer, { bus: 'effects', gain, from: { where: { ...at, x: at.x + rng.range(-BASIN, BASIN), z: at.z + rng.range(-BASIN, BASIN) }, reach: REACH }, room, speed })
  }
}
