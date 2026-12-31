import { ease, limit } from './dsp'
import type { Foundry } from './Foundry'
import { order } from './recipes'
import type { Room } from './rooms'

/** The four groups a player can turn up or down. */
export type Bus = 'music' | 'ambience' | 'effects' | 'voices'
const BUSES: readonly Bus[] = ['music', 'ambience', 'effects', 'voices']
/** Those that share the walls around the player. */
const ECHOING: readonly Bus[] = ['ambience', 'effects', 'voices']

/** Loudness of the whole and of each group: 0 is silence, 1 as composed, and there is a little more above that. */
export interface Volumes extends Record<Bus, number> {
  master: number
}

/** A point of the world, in metres. Without `y` it is level with the ears. */
export interface Place {
  x: number
  y?: number
  z: number
}

/** A point stays as it was heard at first. A question is asked again for as long as something sounds, so the sound stays where its thing is while either of them moves. */
export type Where = Place | (() => Place)

/** How one sound is to be played. */
interface Cue {
  bus: Bus
  /** Loudness right here. */
  gain: number
  /** Context time; now if left out. */
  at?: number
  /** Where it comes from and at how many metres it is half as loud; `pan` and `cutoff` follow from that. */
  from?: { where: Where; reach: number }
  /** -1..1. Left out, it comes from both sides alike and is 3 dB louder than anything panned to the middle. */
  pan?: number
  /** Playback speed, 1 as baked. */
  speed?: number
  /** Share sent to the reverb. */
  room?: number
  /** Everything above this many hertz is dulled. */
  cutoff?: number
  /** Decibels given to what makes a raised voice carry: everything above its lowest tones. */
  edge?: number
  /** Goes through these instead of the bus and its reverb. */
  through?: { dry: AudioNode; wet: AudioNode }
}

/** Sounds a listener can follow at once; beyond that the one that has faded most makes room. */
const VOICES = 64
const LOUDEST = 1.5
/** Highest sample that ever leaves the desk: -1.3 dBFS. */
const CEILING = 0.86
/** How far above full scale the ceiling still catches what comes. */
const HEADROOM = 2
/** A panner takes 3 dB from what lies straight ahead; given back, a thing at hand is as loud as one without a place. */
export const PLACED = Math.SQRT2
/** Seconds in which a sound follows its thing. */
const FOLLOW = 0.08
/** Where a raised voice gains, hertz. */
const EDGE = 700
/** What everything that goes on and on leaves to somebody who speaks: the middle of this band, its sharpness, and how much at most, decibels. */
const GAP = { hz: 1500, q: 0.45, depth: 9 }

/** A parameter that glides to its value and is left alone while nothing changes. */
export class Knob {
  private last = Number.NaN

  constructor(
    private readonly param: AudioParam,
    /** Time constant of the glide in seconds. */
    private readonly glide: number,
  ) {}

  turn(value: number, now: number): void {
    if (Math.abs(value - this.last) <= Math.abs(this.last) * 0.01 + 1e-5) return
    this.last = value
    this.param.setTargetAtTime(value, now, this.glide)
  }
}

/** A sound that is being played and can be asked to stop. */
export class Playing {
  /** Moves it to where its thing is by now. */
  follow: ((now: number) => void) | null = null

  constructor(
    readonly source: AudioBufferSourceNode,
    private readonly level: GainNode,
    private readonly wet: GainNode | null,
    private readonly loudness: number,
    private readonly from: number,
    private readonly seconds: number,
  ) {}

  /** Roughly how much of it is still to be heard. */
  remains(now: number): number {
    return this.loudness * limit(1 - (now - this.from) / this.seconds, 0, 1) ** 2
  }

  /** Fades out within about `seconds`, then stops. */
  stop(now: number, seconds: number): void {
    this.follow = null
    this.level.gain.setTargetAtTime(0, now, seconds / 4)
    this.wet?.gain.setTargetAtTime(0, now, seconds / 4)
    this.source.stop(now + seconds * 1.6)
  }

  /** Takes it away before anybody has heard it. */
  drop(): void {
    this.source.stop()
    this.level.disconnect()
    this.wet?.disconnect()
  }
}

/** What distance and direction do to a sound; one object is reused for every question. */
interface Hearing {
  gain: number
  pan: number
  cutoff: number
}

/** Seconds after which an unused reverb has surely died away and may be unplugged. */
const TAIL = 7

/** One reverb; it only works while its share is above nothing. */
class Space {
  private readonly convolver: ConvolverNode
  private readonly knob: Knob
  private plugged = false
  private heardAt = 0

  constructor(
    desk: Desk,
    foundry: Foundry,
    kind: Room,
    private readonly from: AudioNode,
    to: AudioNode,
    private readonly share: (depth: number) => number,
  ) {
    const c = desk.context
    this.convolver = c.createConvolver()
    this.convolver.normalize = false
    const back = c.createGain()
    back.gain.value = 0
    this.knob = new Knob(back.gain, 0.5)
    this.convolver.connect(back).connect(to)
    const plan = order('room', { kind, rate: c.sampleRate })
    // Soon, but after whatever somebody is waiting to hear: a first word may well be dry.
    foundry.want(plan, desk.now + 2, {
      keep: true,
      whenReady: () => {
        this.convolver.buffer = foundry.ready(plan, c)
      },
    })
  }

  set(depth: number, now: number): void {
    const share = this.share(depth)
    this.knob.turn(share, now)
    if (share > 0) {
      this.heardAt = now
      if (!this.plugged) this.from.connect(this.convolver)
      this.plugged = true
    } else if (this.plugged && now > this.heardAt + TAIL) {
      this.from.disconnect(this.convolver)
      this.plugged = false
    }
  }
}

/**
 * The mixing desk: four buses, a room around the world, a hall around the music,
 * and a gentle limiter that nothing gets past.
 */
export class Desk {
  /** Entrances of the four buses. */
  readonly bus: Record<Bus, GainNode>
  /** Entrance for effects that go on and on: a skiff, a fire, a flood. Like the ambience they give way to a voice. */
  readonly steady: GainNode
  /** Whatever a bus sends here comes back from the walls around the player; music has a hall of its own. */
  readonly echo: Record<Bus, GainNode>
  private readonly faders: Record<Bus, GainNode>
  private readonly master: GainNode
  private readonly duck: GainNode
  private readonly gaps: readonly BiquadFilterNode[]
  private readonly spaces: Space[] = []
  private readonly voices: Playing[] = []
  private readonly heard: Hearing = { gain: 1, pan: 0, cutoff: 20000 }
  private ear = { x: 0, y: 0, z: 0, yaw: 0 }
  private open = false
  private volume = 1 / HEADROOM

  constructor(
    readonly context: BaseAudioContext,
    foundry: Foundry,
  ) {
    const c = context
    const sum = c.createGain()
    const glue = c.createDynamicsCompressor()
    glue.threshold.value = -11
    glue.knee.value = 8
    glue.ratio.value = 6
    glue.attack.value = 0.004
    glue.release.value = 0.26
    // The limiter lifts everything quiet by 3.8 dB, which a landscape as quiet as this one can use.
    this.master = c.createGain()
    this.master.gain.value = 0
    const ceiling = c.createWaveShaper()
    ceiling.curve = softCeiling()
    sum.connect(glue).connect(this.master).connect(ceiling).connect(c.destination)

    this.bus = { music: c.createGain(), ambience: c.createGain(), effects: c.createGain(), voices: c.createGain() }
    this.faders = { music: c.createGain(), ambience: c.createGain(), effects: c.createGain(), voices: c.createGain() }
    this.duck = c.createGain()
    this.bus.music.connect(this.duck).connect(this.faders.music)
    this.steady = c.createGain()
    this.gaps = ([[this.bus.ambience, this.faders.ambience], [this.steady, this.faders.effects]] as const).map(([from, to]) => {
      const gap = c.createBiquadFilter()
      gap.type = 'peaking'
      gap.frequency.value = GAP.hz
      gap.Q.value = GAP.q
      from.connect(gap).connect(to)
      return gap
    })
    this.bus.effects.connect(this.faders.effects)
    this.bus.voices.connect(this.faders.voices)
    for (const b of BUSES) this.faders[b].connect(sum)

    this.echo = { music: c.createGain(), ambience: c.createGain(), effects: c.createGain(), voices: c.createGain() }
    const walls = c.createGain()
    for (const b of ECHOING) this.echo[b].connect(walls)
    this.spaces.push(
      new Space(this, foundry, 'open', walls, sum, (depth) => 0.2 * (1 - ease(0, 0.35, depth))),
      new Space(this, foundry, 'chamber', walls, sum, (depth) => 0.42 * ease(0, 0.35, depth) * (1 - ease(0.45, 0.95, depth))),
      new Space(this, foundry, 'cistern', walls, sum, (depth) => 0.6 * ease(0.4, 1, depth)),
      new Space(this, foundry, 'hall', this.echo.music, this.duck, () => 0.8),
    )
    this.setRoom(0)
  }

  get now(): number {
    return this.context.currentTime
  }

  /** 0 under the open sky, 0.5 in a chamber, 1 in a great cistern. */
  setRoom(depth: number): void {
    for (const s of this.spaces) s.set(depth, this.now)
  }

  get isOpen(): boolean {
    return this.open
  }

  setVolumes(v: Volumes): void {
    // Ears hear in ratios: squaring makes a slider feel even.
    for (const b of BUSES) this.faders[b].gain.setTargetAtTime(limit(v[b], 0, LOUDEST) ** 2, this.now, 0.05)
    // What cannot be heard must not have an echo either.
    for (const b of ECHOING) this.echo[b].gain.setTargetAtTime(limit(v[b], 0, LOUDEST) ** 2, this.now, 0.05)
    this.volume = limit(v.master, 0, LOUDEST) ** 2 / HEADROOM
    if (this.open) this.fade(true, 0.05)
  }

  /** Opens or closes the whole desk. `glide` is a time constant in seconds. */
  fade(open: boolean, glide: number): void {
    this.open = open
    this.master.gain.setTargetAtTime(open ? this.volume : 0, this.now, glide)
  }

  /** The music steps back until then, because somebody speaks; a time that has passed brings it back at once. */
  lean(until: number): void {
    const { now } = this
    const g = this.duck.gain
    g.cancelScheduledValues(now)
    if (until > now) g.setTargetAtTime(0.6, now, 0.18)
    g.setTargetAtTime(1, Math.max(now, until), 0.7)
  }

  /** Until then wind, water and machines leave a gap in the middle of their noise, as wide as somebody who speaks is `near`, 0..1. */
  giveWay(until: number, near: number): void {
    const { now } = this
    for (const { gain } of this.gaps) {
      gain.cancelScheduledValues(now)
      if (until > now) gain.setTargetAtTime(-GAP.depth * near, now, 0.12)
      gain.setTargetAtTime(0, Math.max(now, until), 0.6)
    }
  }

  setListener(x: number, y: number, z: number, yaw: number): void {
    this.ear.x = x
    this.ear.y = y
    this.ear.z = z
    this.ear.yaw = yaw
  }

  /** How something at a place is heard from here. `reach` is the distance at which it is half as loud; a `y` of NaN is the height of the ears. */
  hear(x: number, y: number, z: number, reach: number): Hearing {
    const { ear, heard } = this
    const dx = x - ear.x
    const dy = Number.isNaN(y) ? 0 : y - ear.y
    const dz = z - ear.z
    const far = Math.hypot(dx, dy, dz)
    const right = dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)
    const ahead = dx * Math.sin(ear.yaw) - dz * Math.cos(ear.yaw)
    const behind = far > 0.01 ? 0.5 - (0.5 * ahead) / far : 0
    heard.gain = limit((1 / (1 + (far / reach) ** 1.5)) * (1 - ease(reach * 9, reach * 16, far)), 0, 1)
    heard.pan = limit((right / Math.max(1, far)) * Math.min(1, far / 2.5) * 0.85, -1, 1)
    heard.cutoff = limit(19000 * Math.exp(-far / (reach * 9)) * (1 - 0.35 * behind), 600, 19000)
    // What is nowhere is not heard; no dial of the desk takes a number that is none.
    if (!Number.isFinite(far)) Object.assign(heard, { gain: 0, pan: 0, cutoff: 600 })
    return heard
  }

  /** Moves everything that comes from somewhere to where that is by now. */
  tick(now: number): void {
    for (const voice of this.voices) voice.follow?.(now)
  }

  /** Forgets every sound that waits for the machine to start. */
  clear(): void {
    for (const voice of this.voices) voice.drop()
    this.voices.length = 0
  }

  /** `hear` for something with a place, wherever that is by now. */
  hearFrom(where: Where, reach: number): Hearing {
    const { x, y = Number.NaN, z } = typeof where === 'function' ? where() : where
    return this.hear(x, y, z, reach)
  }

  /** Plays a finished sound. */
  play(buffer: AudioBuffer, cue: Cue): Playing {
    const c = this.context
    const { from, room = 0, edge = 0 } = cue
    const { pan: side, cutoff = Infinity, gain: near = 1 } = from ? this.hearFrom(from.where, from.reach) : { ...cue, gain: 1 }
    const full = cue.gain * (from ? PLACED : 1)
    const moves = typeof from?.where === 'function'
    const at = Math.max(cue.at ?? 0, this.now)
    const source = c.createBufferSource()
    source.buffer = buffer
    const speed = cue.speed ?? 1
    source.playbackRate.value = speed
    const level = c.createGain()
    level.gain.value = full * near
    let tone: AudioNode = source
    if (edge > 0) {
      const sharp = c.createBiquadFilter()
      sharp.type = 'highshelf'
      sharp.frequency.value = EDGE
      sharp.gain.value = edge
      tone = tone.connect(sharp)
    }
    let dull: BiquadFilterNode | null = null
    if (cutoff < 15000 || moves) {
      dull = c.createBiquadFilter()
      dull.type = 'lowpass'
      dull.Q.value = -3
      dull.frequency.value = cutoff
      tone = tone.connect(dull)
    }
    tone.connect(level)
    const turned = side === undefined ? null : panner(c, side)
    ;(turned ? level.connect(turned) : level).connect(cue.through?.dry ?? this.bus[cue.bus])
    let wet: GainNode | null = null
    if (room) {
      wet = c.createGain()
      wet.gain.value = full * near * room
      tone.connect(wet)
      wet.connect(cue.through?.wet ?? this.echo[cue.bus])
    }
    const playing = new Playing(source, level, wet, full * near, at, buffer.duration / speed)
    if (from && moves) {
      const [loud, echo, turn, tint] = [level.gain, wet?.gain, turned?.pan, dull?.frequency].map((param) => param && new Knob(param, FOLLOW))
      playing.follow = (now) => {
        const heard = this.hearFrom(from.where, from.reach)
        loud?.turn(full * heard.gain, now)
        echo?.turn(full * heard.gain * room, now)
        turn?.turn(heard.pan, now)
        tint?.turn(heard.cutoff, now)
      }
    }
    this.voices.push(playing)
    source.onended = () => {
      const i = this.voices.indexOf(playing)
      if (i >= 0) this.voices.splice(i, 1)
      level.disconnect()
      wet?.disconnect()
    }
    source.start(at)
    if (this.voices.length > VOICES) this.makeRoom()
    return playing
  }

  private makeRoom(): void {
    const { now } = this
    let weakest = 0
    for (let i = 1; i < this.voices.length; i++) if ((this.voices[i] as Playing).remains(now) < (this.voices[weakest] as Playing).remains(now)) weakest = i
    const [gone] = this.voices.splice(weakest, 1)
    gone?.stop(now, 0.08)
  }
}

/** What turns a sound to one side. Old browsers have none: there everything stays in the middle. */
export function panner(context: BaseAudioContext, side = 0): StereoPannerNode | null {
  if (!('createStereoPanner' in context)) return null
  const turned = context.createStereoPanner()
  turned.pan.value = side
  return turned
}

/** Straight up to two thirds, then bending so that it never reaches the ceiling. */
function softCeiling(): Float32Array<ArrayBuffer> {
  const n = 4097
  const curve = new Float32Array(n)
  const knee = CEILING * 0.7
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * HEADROOM
    const a = Math.abs(x)
    const y = a <= knee ? a : knee + (CEILING - knee) * Math.tanh((a - knee) / (CEILING - knee))
    curve[i] = Math.sign(x) * y
  }
  return curve
}
