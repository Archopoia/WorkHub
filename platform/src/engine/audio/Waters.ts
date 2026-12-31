import type { Rng } from '@/core/rng'
import { Knob, type Desk } from './Desk'
import { limit, mix } from './dsp'
import { Endless, Layer } from './Endless'
import type { Foundry } from './Foundry'
import { order } from './recipes'

/** Water that can be heard: where it is, how much of it (0..1), and what it does. */
export interface Water {
  x: number
  y: number
  z: number
  size: number
  kind: 'stream' | 'fall' | 'pool' | 'drip'
}

/** Waters the game may tell about, and those that sound at once. */
const KNOWN = 32
const HEARD = 4

const LOUDNESS = { stream: 0.3, fall: 0.46, pool: 0.2, drip: 0.2 } as const

/** Distance at which a water has lost half its voice. */
function reachOf(kind: Water['kind'], size: number): number {
  return kind === 'fall' ? mix(5, 20, size) : kind === 'drip' ? 7 : mix(2.5, 9, size)
}

/** One water that is close enough. */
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
    readonly water: Water,
  ) {
    const c = desk.context
    const { kind } = water
    const entrance = c.createGain()
    this.source = kind === 'drip' ? null : new Endless(desk, foundry, order('flow', { kind }), rng.fork('flow'))
    this.source?.out.connect(entrance)
    this.layer = new Layer(desk, entrance, 'lowpass', 0.25)
    const panner = 'createStereoPanner' in c ? c.createStereoPanner() : null
    this.side = panner ? new Knob(panner.pan, 0.12) : null
    this.out = panner ? this.layer.out.connect(panner) : this.layer.out
    this.out.connect(desk.bus.ambience)
    const send = c.createGain()
    send.gain.value = 0
    this.wet = new Knob(send.gain, 0.3)
    this.layer.out.connect(send).connect(desk.echo.ambience)
  }

  /** `present` is false once another water has taken its place; `still` holds back single drops. */
  tick(now: number, present: boolean, still: boolean): void {
    const { x, y, z, size, kind } = this.water
    const { gain, pan, cutoff } = this.desk.hear(x, y, z, reachOf(kind, size))
    const loud = LOUDNESS[kind] * mix(0.35, 1, size)
    this.side?.turn(pan, now)
    if (this.source) {
      this.layer.set(now, present ? loud * gain : 0, cutoff, -3)
      this.wet.turn(0.5 / Math.sqrt(Math.max(0.04, gain)), now)
      this.source.tick(now, present && gain > 0.002)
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

/** Keeps the few nearest waters audible, whatever the game lists. */
export class Waters {
  private readonly known = new Float64Array(KNOWN * 4)
  private readonly kinds: Array<Water['kind']> = Array.from({ length: KNOWN }, () => 'stream')
  private readonly rank = new Float64Array(KNOWN)
  private count = 0
  private springs: Spring[] = []

  constructor(
    private readonly desk: Desk,
    private readonly foundry: Foundry,
    private readonly rng: Rng,
  ) {}

  /** Remembers the list; nothing is heard before the next tick. */
  set(waters: readonly Water[]): void {
    this.count = Math.min(KNOWN, waters.length)
    for (let i = 0; i < this.count; i++) {
      const w = waters[i] as Water
      this.known[i * 4] = w.x
      this.known[i * 4 + 1] = w.y
      this.known[i * 4 + 2] = w.z
      this.known[i * 4 + 3] = limit(w.size, 0, 1)
      this.kinds[i] = w.kind
    }
  }

  /** While it is to be `still`, only waters that flow evenly are heard. */
  tick(now: number, still: boolean): void {
    for (let i = 0; i < this.count; i++) {
      const kind = this.kinds[i] as Water['kind']
      const size = this.known[i * 4 + 3] as number
      const heard = this.desk.hear(this.known[i * 4] as number, this.known[i * 4 + 1] as number, this.known[i * 4 + 2] as number, reachOf(kind, size)).gain
      // What already sounds has a head start, so that two equally near waters do not flicker.
      this.rank[i] = heard * mix(0.35, 1, size) * (this.springOf(i) ? 1.35 : 1)
    }
    for (const spring of this.springs) {
      const i = this.indexOf(spring)
      if (i >= 0) spring.water.size = this.known[i * 4 + 3] as number
      spring.tick(now, i >= 0 && this.isNear(i), still)
    }
    if (this.springs.some((s) => s.leaving > 0 && now > s.leaving)) {
      this.springs = this.springs.filter((s) => {
        const gone = s.leaving > 0 && now > s.leaving
        if (gone) s.unplug()
        return !gone
      })
    }
    for (let i = 0; i < this.count; i++) {
      if ((this.rank[i] as number) < 0.004 || !this.isNear(i) || this.springOf(i)) continue
      const water: Water = { x: this.known[i * 4] as number, y: this.known[i * 4 + 1] as number, z: this.known[i * 4 + 2] as number, size: this.known[i * 4 + 3] as number, kind: this.kinds[i] as Water['kind'] }
      this.springs.push(new Spring(this.desk, this.foundry, this.rng.fork(`${water.kind} ${water.x} ${water.z}`), water))
    }
  }

  private isNear(i: number): boolean {
    let louder = 0
    for (let k = 0; k < this.count; k++) if ((this.rank[k] as number) > (this.rank[i] as number) || (this.rank[k] === this.rank[i] && k < i)) louder++
    return louder < HEARD
  }

  private springOf(i: number): Spring | undefined {
    for (const s of this.springs) if (this.matches(s.water, i)) return s
    return undefined
  }

  private indexOf(spring: Spring): number {
    for (let i = 0; i < this.count; i++) if (this.matches(spring.water, i)) return i
    return -1
  }

  private matches(w: Water, i: number): boolean {
    return this.kinds[i] === w.kind && Math.abs((this.known[i * 4] as number) - w.x) + Math.abs((this.known[i * 4 + 1] as number) - w.y) + Math.abs((this.known[i * 4 + 2] as number) - w.z) < 1.5
  }
}
