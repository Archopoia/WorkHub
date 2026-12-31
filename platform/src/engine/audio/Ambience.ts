import type { Rng } from '@/core/rng'
import { fbm2, noise2 } from '@/world/noise'
import { BIRDS, type Bird } from './creatures'
import { Knob, panner, type Desk, type Playing } from './Desk'
import { ease, limit, mix } from './dsp'
import { Endless, Layer } from './Endless'
import type { Foundry } from './Foundry'
import { order, type Order } from './recipes'

/** The weather and the way one moves through it, all 0..1. */
export interface Air {
  wind: number
  /** Metres above the ground, as a share of the highest one can get. */
  height: number
  speed: number
  storm: number
  night: number
}

const SEED = 4711
/** Hollow notes of a great stone room and their loudness: E2, B2, and E4 for loudspeakers too small for those. */
const HOLLOW = [[82.4, 0.62], [123.5, 0.62], [329.6, 0.42]] as const
/** How far apart in time a gust reaches the two ears. */
const PASSING = 0.55

/** Gusts, 0..1: long hills with smaller ones on their backs. Still air keeps to the middle. */
function gustAt(t: number, side: number, still: number): number {
  return mix(limit(0.45 + 1.35 * fbm2(t * 0.15, side, SEED, 3), 0, 1), 0.45, still)
}

/** The wind at one ear. */
class Ear {
  private readonly dark: Endless
  private readonly bright: Endless
  private readonly body: Layer
  private readonly whoosh: Layer
  private readonly roar: Layer
  private readonly whistle: Layer
  private readonly rush: Layer
  private readonly hollows: readonly Layer[]

  constructor(
    desk: Desk,
    foundry: Foundry,
    rng: Rng,
    private readonly side: -1 | 1,
    outdoors: AudioNode,
  ) {
    const c = desk.context
    this.dark = new Endless(desk, foundry, order('air', { bright: false }), rng.fork('dark'))
    this.bright = new Endless(desk, foundry, order('air', { bright: true }), rng.fork('bright'))
    this.body = new Layer(desk, this.dark.out, 'lowpass', 0.35)
    // Body and whoosh are cut from the same air and would cancel out where they meet, unless one is turned over.
    const turned = c.createGain()
    turned.gain.value = -1
    this.dark.out.connect(turned)
    this.whoosh = new Layer(desk, turned, 'bandpass', 0.3)
    this.roar = new Layer(desk, this.dark.out, 'lowpass', 0.09)
    this.whistle = new Layer(desk, this.bright.out, 'bandpass', 0.5)
    this.rush = new Layer(desk, this.bright.out, 'bandpass', 0.07)
    const out = panner(c, side * 0.72) ?? c.createGain()
    for (const layer of [this.body, this.whoosh, this.roar, this.whistle, this.rush]) layer.out.connect(out)
    out.connect(outdoors)
    this.hollows = HOLLOW.map(() => new Layer(desk, this.dark.out, 'bandpass', 0.8))
    const cave = panner(c, side * 0.5) ?? c.createGain()
    for (const layer of this.hollows) layer.out.connect(cave)
    cave.connect(desk.bus.ambience)
  }

  tick(now: number, { wind, height, speed, storm, night }: Air, room: number, still: number): void {
    const t = now + this.side * PASSING * 0.5
    const gust = gustAt(t, this.side * 0.35, still)
    // Between two gusts there is almost nothing: that is what makes a desert large.
    const blow = wind * (1 - 0.2 * night) * mix(0.2, 1.45, gust ** 1.3)
    // Buffeting: what makes moving air sound like air and not like a waterfall.
    const shake = limit(0.5 + 0.55 * noise2(t * 1.7, this.side * 3, SEED + 7) + 0.4 * noise2(t * 5.1, this.side * 3, SEED + 8), 0, 1)
    this.body.set(now, (0.05 + 0.53 * blow ** 0.78) * (1 - 0.3 * height), 190 + 300 * blow + 140 * height - 40 * night, -2)
    this.whoosh.set(now, blow ** 0.85 * (0.8 + 0.4 * height), 400 + 760 * blow + 300 * height, 0.8 + 0.8 * wind)
    this.whistle.set(now, 0.3 * ease(0.5, 1.2, blow) * (0.6 + 0.4 * height), 1050 + 900 * noise2(t * 0.31, 5 + this.side, SEED) + 600 * blow, 12)
    this.roar.set(now, 0.5 * storm * (0.3 + 1.1 * gust * shake), 150 + 330 * storm * shake, 1)
    this.rush.set(now, 0.62 * speed ** 1.6 * (0.25 + shake), 380 + 1000 * speed + 500 * shake * speed, 0.8)
    this.hollows.forEach((h, i) => {
      const [hz, loudness] = HOLLOW[i] as (typeof HOLLOW)[number]
      h.set(now, loudness * room * (0.7 + 0.5 * (1 - still) * noise2(t * 0.09, i * 9 + this.side, SEED)), hz, 11)
    })
    this.dark.tick(now, true)
    this.bright.tick(now, this.whistle.loudness > 0.001 || this.rush.loudness > 0.001)
  }
}

/** One bird: it picks a perch, sings a few times, and flies on. */
interface Singer {
  bird: Bird
  side: number
  far: number
  songs: number
}

/**
 * The world breathing: wind in its many voices, sand on the move, and everything that comes
 * to live where the land has turned green.
 */
export class Ambience {
  readonly air: Air = { wind: 0.25, height: 0, speed: 0, storm: 0, night: 0 }
  life = 0
  room = 0
  /** While somebody concentrates: the same quiet air for everyone, and nothing that startles. */
  still = false
  /** 0..1, how much of itself the world shows while something more important sounds. */
  presence = 1
  private readonly shown: Air = { ...this.air }
  private stillness = 0
  private lifeShown = 0
  private before = 0
  private readonly outdoors: BiquadFilterNode
  private readonly muffle: Knob
  private readonly level: Knob
  private readonly ears: readonly Ear[]
  private readonly sand: { source: Endless; layer: Layer }
  private readonly leaves: { source: Endless; layer: Layer }
  private readonly day: { source: Endless; layer: Layer }
  private readonly dark: { source: Endless; layer: Layer }
  private readonly singer: Singer = { bird: 'fluter', side: 0, far: 0, songs: 0 }
  private nextSong: number
  private nextWonder: number
  private event: Playing | null = null
  private count = 0

  constructor(
    private readonly desk: Desk,
    private readonly foundry: Foundry,
    private readonly rng: Rng,
  ) {
    const c = desk.context
    this.outdoors = c.createBiquadFilter()
    this.outdoors.type = 'lowpass'
    this.outdoors.Q.value = -3
    this.muffle = new Knob(this.outdoors.frequency, 0.4)
    const out = c.createGain()
    out.gain.value = 0
    this.level = new Knob(out.gain, 0.5)
    // Real wind has no end downwards; loudspeakers do.
    const floor = c.createBiquadFilter()
    floor.type = 'highpass'
    floor.frequency.value = 95
    floor.Q.value = -2
    this.outdoors.connect(floor).connect(out).connect(desk.bus.ambience)
    this.ears = ([-1, 1] as const).map((side) => new Ear(desk, foundry, rng.fork(side), side, this.outdoors))
    const texture = (texture: Order, type: BiquadFilterType, glide: number, stray = 0.05): { source: Endless; layer: Layer } => {
      const source = new Endless(desk, foundry, texture, rng.fork(texture.recipe + texture.seed), { length: 6.5, overlap: 1.6, stray })
      const layer = new Layer(desk, source.out, type, glide)
      layer.out.connect(this.outdoors)
      return { source, layer }
    }
    this.sand = texture(order('drift', { heavy: false }), 'bandpass', 0.3)
    this.leaves = texture(order('foliage', {}), 'lowpass', 0.45)
    this.day = texture(order('insects', { night: false }), 'highpass', 1.2)
    // Crickets sing notes, and those have to agree with everything else.
    this.dark = texture(order('insects', { night: true }), 'highpass', 1.2, 0.003)
    this.nextSong = c.currentTime + 4
    this.nextWonder = c.currentTime + 30
  }

  tick(now: number): void {
    const dt = limit(now - this.before, 0, 0.2)
    this.before = now
    const { shown, air, rng } = this
    this.stillness += ((this.still ? 1 : 0) - this.stillness) * (1 - Math.exp(-dt / 1.6))
    const s = this.stillness
    const slow = 1 - Math.exp(-dt / 0.5)
    shown.wind += (mix(air.wind, 0.21, s) - shown.wind) * slow
    shown.height += (air.height * (1 - s) - shown.height) * slow
    shown.speed += (air.speed * (1 - s) - shown.speed) * (1 - Math.exp(-dt / 0.2))
    shown.storm += (air.storm * (1 - s) - shown.storm) * slow
    shown.night += (air.night * (1 - s) - shown.night) * slow
    this.lifeShown += (this.life * (1 - s) - this.lifeShown) * slow
    const life = this.lifeShown
    const { wind, height, storm, night } = shown

    this.muffle.turn(18000 * (260 / 18000) ** ease(0, 0.85, this.room), now)
    this.level.turn(mix(0.42, 0.48, storm) * mix(1, 0.4, this.room) * this.presence, now)
    for (const ear of this.ears) ear.tick(now, shown, this.room, s)

    const gust = gustAt(now, 0, s)
    const low = 1 - ease(0.05, 0.5, height)
    this.follow(this.sand, now, low * (0.3 * ease(0.2, 1, wind) * gust ** 1.4 * (1 - 0.85 * life) + 0.2 * storm * (0.25 + gust)), 3600 - 1300 * storm, 0.6)
    this.follow(this.leaves, now, low * ease(0.05, 0.8, life) * (0.03 + 0.7 * wind * (0.1 + 1.2 * gust ** 1.3)), 3800 + 4200 * wind, -3)
    const calm = 1 - 0.75 * ease(0.35, 0.9, wind + storm)
    this.follow(this.day, now, low * ease(0.12, 0.85, life) * (1 - ease(0.25, 0.6, night)) * calm * 0.42, 1800, -3)
    this.follow(this.dark, now, low * ease(0.02, 0.6, life) * ease(0.35, 0.8, night) * calm * 0.13, 1500, -3)

    if (s > 0.05) {
      this.nextSong = Math.max(this.nextSong, now + 5)
      this.nextWonder = Math.max(this.nextWonder, now + 25)
      return
    }
    if (now > this.nextSong) this.sing(now, life, night, calm)
    if (now > this.nextWonder) {
      this.nextWonder = now + rng.range(0.6, 1.5) * (storm > 0.45 ? mix(26, 10, storm) : 90)
      if (storm > 0.45) this.happen(order('thunder', {}, this.count++ % 5), 0.16 + 0.34 * storm)
      // Bare dunes hum when a steady wind has dried them.
      else if (wind > 0.4 && life < 0.3 && night < 0.6 && this.room < 0.2) this.happen(order('dune', {}, this.count++ % 3), 0.055 + 0.05 * wind)
    }
  }

  private follow({ source, layer }: { source: Endless; layer: Layer }, now: number, loudness: number, hz: number, q: number): void {
    const audible = loudness * (1 - 0.8 * this.room) > 0.003
    layer.set(now, audible ? loudness : 0, hz, q)
    source.tick(now, audible)
  }

  /** Birds by day, an owl by night; none where nothing grows. */
  private sing(now: number, life: number, night: number, calm: number): void {
    const { singer, rng } = this
    const lively = ease(0.15, 0.95, life) * calm * (1 - this.room)
    if (lively < 0.02) {
      this.nextSong = now + 3
      return
    }
    const dark = night > 0.55
    if (--singer.songs <= 0 || dark !== (singer.bird === 'owl')) {
      singer.bird = dark ? 'owl' : rng.pick(BIRDS.filter((b) => b !== 'owl' && b !== singer.bird && (life > 0.5 || b === 'fluter' || b === 'dove')))
      singer.side = rng.range(-0.85, 0.85)
      singer.far = rng.range(0.15, 1)
      singer.songs = rng.int(2, 4)
    }
    const song = order('birdsong', { bird: singer.bird }, rng.int(0, 5))
    const { bird, side, far, songs } = singer
    this.foundry.want(song, now, {
      whenReady: () => {
        const buffer = this.foundry.ready(song, this.desk.context)
        if (!buffer || this.still) return
        // These two chatter; all others sing notes.
        const chatters = bird === 'swift' || bird === 'warbler'
        this.desk.play(buffer, { bus: 'ambience', gain: (chatters ? 0.6 : 1) * mix(0.1, 0.022, far), pan: side, cutoff: mix(12000, 3400, far), room: 0.5 + far, speed: chatters ? 0.97 + 0.06 * ((songs * 0.37) % 1) : 1, through: { dry: this.outdoors, wet: this.desk.echo.ambience } })
      },
    })
    const patience = dark ? 16 : mix(17, 3.2, lively)
    this.nextSong = now + (singer.songs > 1 ? rng.range(1.6, 4.4) : patience * rng.range(0.6, 1.7)) * (dark ? 1.6 : 1)
  }

  private happen(what: Order, gain: number): void {
    const side = this.rng.range(-0.6, 0.6)
    this.foundry.want(what, this.desk.now, {
      whenReady: () => {
        const buffer = this.foundry.ready(what, this.desk.context)
        if (!buffer || this.still) return
        this.event = this.desk.play(buffer, { bus: 'ambience', gain, pan: side, through: { dry: this.outdoors, wet: this.desk.echo.ambience } })
      },
    })
  }

  /** Cuts short whatever rare thing is happening. */
  calmDown(now: number): void {
    this.event?.stop(now, 1.5)
    this.event = null
  }
}
