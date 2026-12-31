import type { Rng } from '@/core/rng'
import { noise2 } from '@/world/noise'
import { Knob, type Desk, type Place } from './Desk'
import { ease, limit, mix } from './dsp'
import { Endless, Layer } from './Endless'
import type { Foundry } from './Foundry'
import { order } from './recipes'

/** Top speed of the skiff in metres per second. */
const FASTEST = 27
/** The keel's lowest note in hertz, D3. */
const KEEL = 146.83
const SEED = 977

/** What goes on without pause. The game writes it, `Devices` reads it. */
export interface Doings {
  /** Speed of the skiff in metres per second, null on foot. */
  ride: number | null
  gliding: boolean
  /** Water running into a jar, a fire burning: at a place, right here (true) or not at all. */
  jar: Place | boolean
  fire: Place | boolean
}

/** Things that sound for as long as they run: the skiff, the glider, a jar being filled, a fire. */
export class Devices {
  private pace = 0
  /** 0..1, how much the pace is changing. */
  private thrill = 0
  private filled = 0
  private before = 0
  private readonly sand: Endless
  private readonly hull: Endless
  private readonly cloth: Endless
  private readonly pouring: Endless
  private readonly embers: Endless
  private readonly spray: Layer
  private readonly rumble: Layer
  private readonly sail: Layer
  private readonly keel: { voices: Knob[]; layer: Layer }

  private readonly jar: Spot
  private readonly hearth: Spot

  constructor(desk: Desk, foundry: Foundry, rng: Rng) {
    const { bus } = desk
    this.sand = new Endless(desk, foundry, order('drift', { heavy: true }), rng.fork('sand'))
    this.hull = new Endless(desk, foundry, order('air', { bright: false }), rng.fork('hull'))
    this.cloth = new Endless(desk, foundry, order('canvas', {}), rng.fork('cloth'))
    this.pouring = new Endless(desk, foundry, order('pouring', {}), rng.fork('jar'), { length: 4, overlap: 1, stray: 0.03 })
    this.embers = new Endless(desk, foundry, order('embers', {}), rng.fork('hearth'), { length: 9, overlap: 1, stray: 0.06 })
    this.spray = new Layer(desk, this.sand.out, 'bandpass', 0.14)
    this.rumble = new Layer(desk, this.hull.out, 'lowpass', 0.14)
    this.sail = new Layer(desk, this.cloth.out, 'lowpass', 0.25)
    this.keel = singingKeel(desk)
    for (const layer of [this.spray, this.rumble, this.sail, this.keel.layer]) layer.out.connect(bus.effects)
    this.jar = new Spot(desk, new Layer(desk, this.pouring.out, 'peaking', 0.12), 4)
    this.hearth = new Spot(desk, new Layer(desk, this.embers.out, 'lowpass', 0.4), 5)
  }

  tick(now: number, { ride, gliding, jar, fire }: Doings): void {
    const dt = limit(now - this.before, 0, 0.2)
    this.before = now
    const riding = ride !== null
    const change = limit((ride ?? 0) / FASTEST, 0, 1) - this.pace
    this.pace += change * (1 - Math.exp(-dt / 0.18))
    const stir = limit(Math.abs(change) * 14, 0, 1)
    this.thrill += (stir - this.thrill) * (1 - Math.exp(-dt / (stir > this.thrill ? 0.2 : 2)))
    const v = this.pace
    const bump = 0.5 + 0.5 * noise2(now * 7.3, 0.5, SEED)
    const drift = 0.5 + 0.5 * noise2(now * 1.1, 8.5, SEED)
    this.spray.set(now, 0.26 * v * (0.55 + 0.6 * drift), 700 + 1700 * v, 0.5)
    this.rumble.set(now, 0.21 * ease(0.02, 0.75, v) * (0.35 + 0.9 * bump), 130 + 200 * v + 110 * bump, 1)
    // The keel sings while the pace changes; on a long steady ride it only hums to itself.
    const hum = riding ? 0.055 * (0.4 + 0.6 * ease(0, 0.6, v)) * mix(0.1 + 0.25 * drift, 1, this.thrill) : 0
    this.keel.layer.set(now, hum, 420 + 900 * v, -2)
    // It climbs from D to A as the skiff gathers speed, and wavers a little on rough sand.
    const hz = KEEL * 2 ** ((7 * ease(0.05, 0.9, v) + 0.16 * (drift - 0.5) * v) / 12)
    this.keel.voices.forEach((k, i) => k.turn(hz * ([1, 1.0045, 2.003][i] as number), now))
    this.sand.tick(now, this.spray.loudness > 0.002)
    this.hull.tick(now, this.rumble.loudness > 0.002)

    const cloth = gliding ? 0.32 + 0.16 * drift : riding ? 0.16 * v : 0
    this.sail.set(now, cloth, 1500 + 1500 * drift, -2)
    this.cloth.tick(now, cloth > 0.002)

    // A jar sounds higher the fuller it gets.
    this.filled = jar ? Math.min(1, this.filled + dt / 9) : 0
    this.pouring.tick(now, this.jar.follow(now, jar, 0.17, mix(380, 1700, this.filled ** 1.5), 4.5))
    this.embers.tick(now, this.hearth.follow(now, fire, 0.36, 6500, -3))
  }
}

/** The exit of something that runs at one place of the world. */
class Spot {
  private readonly side: Knob | null
  private place: Place | true = true

  constructor(
    private readonly desk: Desk,
    private readonly layer: Layer,
    private readonly reach: number,
  ) {
    const c = desk.context
    const panner = 'createStereoPanner' in c ? c.createStereoPanner() : null
    this.side = panner ? new Knob(panner.pan, 0.12) : null
    const out = panner ? layer.out.connect(panner) : layer.out
    out.connect(desk.bus.effects)
    const wet = c.createGain()
    wet.gain.value = 0.5
    layer.out.connect(wet).connect(desk.echo.effects)
  }

  /** Sets level and side for the listener; tells whether there is anything to hear. */
  follow(now: number, at: Place | boolean, loudness: number, hz: number, q: number): boolean {
    // It fades where it was, even if nobody says any more where that is.
    if (at) this.place = at
    let level = at ? loudness : 0
    let side = 0
    if (this.place !== true) {
      const { x, y = Number.NaN, z } = this.place
      const heard = this.desk.hear(x, y, z, this.reach)
      level *= heard.gain
      side = heard.pan
    }
    this.side?.turn(side, now)
    this.layer.set(now, level, hz, q)
    return level > 0.002
  }
}

/** Three soft tones under the hull, thinned by a filter: an instrument more than an engine. */
function singingKeel(desk: Desk): { voices: Knob[]; layer: Layer } {
  const c = desk.context
  const both = c.createGain()
  const layer = new Layer(desk, both, 'lowpass', 0.3)
  const shape = c.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.42, 0.3, 0.12, 0.09]))
  const voices = [0.5, 0.5, 0.16].map((loudness) => {
    const tone = c.createOscillator()
    tone.setPeriodicWave(shape)
    tone.frequency.value = KEEL
    const level = c.createGain()
    level.gain.value = loudness
    tone.connect(level).connect(both)
    tone.start()
    return new Knob(tone.frequency, 0.25)
  })
  return { voices, layer }
}
