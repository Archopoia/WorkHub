import type { Rng } from '@/core/rng'
import { Knob, type Desk } from './Desk'
import type { Foundry } from './Foundry'
import type { Order } from './recipes'

const CURVE = 33
const RISE = Float32Array.from({ length: CURVE }, (_, i) => Math.sin((Math.PI / 2) * (i / (CURVE - 1))))
const FALL = RISE.slice().reverse()
/** Seconds in which the first slice opens, also after a hole: what a held-up page has let fall silent must not burst in again. */
const OPENING = 0.3
/** Seconds of silence after which a layer is unplugged and costs nothing. */
const REST = 6
/** Slices are arranged this many seconds before they are heard; so long may the page be held up without a hole. */
const AHEAD = 2.5
/** Decibels by which a layer that is a resonance ('peaking') lifts its band. */
const LIFT = 15

/**
 * A texture that never repeats: random slices of a baked loop, each at its own speed,
 * melting into one another.
 */
export class Endless {
  readonly out: GainNode
  private buffer: AudioBuffer | null = null
  private asked = false
  private next = 0

  constructor(
    private readonly desk: Desk,
    private readonly foundry: Foundry,
    private readonly texture: Order,
    private readonly rng: Rng,
    /** Seconds one slice lasts and overlaps with its neighbour, and how far its speed may stray. */
    private readonly slice = { length: 6.5, overlap: 1.6, stray: 0.05 },
  ) {
    this.out = desk.context.createGain()
  }

  /** Keeps it going for as long as it is `wanted`; afterwards the last slice simply fades. */
  tick(now: number, wanted: boolean): void {
    if (!wanted) return
    if (!this.buffer) {
      // It may set in a little later; a step or a word may not.
      if (!this.asked) this.foundry.want(this.texture, now + 1, { keep: true })
      this.asked = true
      this.buffer = this.foundry.ready(this.texture, this.desk.context)
      if (!this.buffer) return
    }
    if (now + AHEAD < this.next) return
    const { length, overlap, stray } = this.slice
    const c = this.desk.context
    const alone = this.next < now + 0.01
    const start = alone ? now + 0.01 : this.next
    const lasts = length * this.rng.range(0.8, 1.25)
    const source = c.createBufferSource()
    source.buffer = this.buffer
    source.loop = true
    source.playbackRate.value = this.rng.range(1 - stray, 1 + stray)
    const level = c.createGain()
    level.gain.value = 0
    level.gain.setValueCurveAtTime(RISE, start, alone ? OPENING : overlap)
    level.gain.setValueCurveAtTime(FALL, start + lasts - overlap, overlap)
    source.connect(level).connect(this.out)
    source.onended = () => level.disconnect()
    source.start(start, this.rng.range(0, this.buffer.duration))
    source.stop(start + lasts + 0.02)
    this.next = start + lasts - overlap
  }
}

/** A filter and a level that follow the world smoothly: one voice of the wind, of a stream, of a sail. */
export class Layer {
  readonly out: GainNode
  private readonly filter: BiquadFilterNode
  private readonly level: Knob
  private readonly hz: Knob
  private readonly q: Knob
  /** What the level was last set to. */
  loudness = 0
  private plugged = false
  private heardAt = 0

  constructor(
    desk: Desk,
    private readonly from: AudioNode,
    type: BiquadFilterType,
    glide = 0.2,
  ) {
    this.filter = desk.context.createBiquadFilter()
    this.filter.type = type
    this.filter.gain.value = LIFT
    this.out = desk.context.createGain()
    this.out.gain.value = 0
    this.filter.connect(this.out)
    this.level = new Knob(this.out.gain, glide)
    this.hz = new Knob(this.filter.frequency, glide)
    this.q = new Knob(this.filter.Q, glide)
  }

  /** `q` is the sharpness of a band; for low- and high-passes it is a resonance in decibels. */
  set(now: number, loudness: number, hz: number, q: number): void {
    this.loudness = loudness
    if (loudness > 0) {
      this.heardAt = now
      if (!this.plugged) this.from.connect(this.filter)
      this.plugged = true
    } else if (this.plugged && now > this.heardAt + REST) {
      this.from.disconnect(this.filter)
      this.plugged = false
    }
    this.level.turn(loudness, now)
    this.hz.turn(hz, now)
    this.q.turn(q, now)
  }
}
