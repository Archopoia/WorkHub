import { ease, limit } from './dsp'
import type { Foundry } from './Foundry'
import { order } from './recipes'
import type { Room } from './rooms'

/** The four groups a player can turn up or down. */
export type Bus = 'music' | 'ambience' | 'effects' | 'voices'
export const BUSES: readonly Bus[] = ['music', 'ambience', 'effects', 'voices']

export interface Volumes extends Record<Bus, number> {
  master: number
}

/** A point of the world, in metres. Without `y` it is level with the ears. */
export interface Place {
  x: number
  y?: number
  z: number
}

/** How one sound is to be played. */
export interface Cue {
  bus: Bus
  gain: number
  /** Context time; now if left out. */
  at?: number
  pan?: number
  /** Playback speed, 1 as baked. */
  speed?: number
  /** Share sent to the reverb. */
  room?: number
  /** Everything above this many hertz is dulled. */
  cutoff?: number
  /** Goes through these instead of the bus and its reverb. */
  through?: { dry: AudioNode; wet: AudioNode }
}

/** Sounds a listener can follow at once; beyond that the oldest quiet one makes room. */
const VOICES = 48
/** What the built-in make-up gain of the limiter adds, taken away again. */
const MAKE_UP = 0.72
/** Highest sample that ever leaves the desk: -1.3 dBFS. */
const CEILING = 0.86
const HEADROOM = 2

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
  constructor(
    readonly source: AudioBufferSourceNode,
    private readonly level: GainNode,
    private readonly wet: GainNode | null,
    readonly loudness: number,
  ) {}

  /** Fades out within about `seconds`, then stops. */
  stop(now: number, seconds: number): void {
    this.level.gain.setTargetAtTime(0, now, seconds / 4)
    this.wet?.gain.setTargetAtTime(0, now, seconds / 4)
    this.source.stop(now + seconds * 1.6)
  }
}

/** What distance and direction do to a sound; one object is reused for every question. */
export interface Hearing {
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
    foundry.want(plan, -1, {
      keep: true,
      then: () => {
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
  /** Whatever is sent here comes back from the walls around the player. */
  readonly room: GainNode
  /** The hall in which the music is played, wherever the player is. */
  readonly hall: GainNode
  private readonly faders: Record<Bus, GainNode>
  private readonly master: GainNode
  private readonly duck: GainNode
  private readonly spaces: Space[] = []
  private readonly voices: Playing[] = []
  private readonly heard: Hearing = { gain: 1, pan: 0, cutoff: 20000 }
  private ear = { x: 0, y: 0, z: 0, yaw: 0 }
  private open = false
  private volume = 1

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
    const makeUp = c.createGain()
    makeUp.gain.value = MAKE_UP / HEADROOM
    const ceiling = c.createWaveShaper()
    ceiling.curve = softCeiling()
    this.master = c.createGain()
    this.master.gain.value = 0
    sum.connect(glue).connect(makeUp).connect(ceiling).connect(this.master).connect(c.destination)

    this.bus = { music: c.createGain(), ambience: c.createGain(), effects: c.createGain(), voices: c.createGain() }
    this.faders = { music: c.createGain(), ambience: c.createGain(), effects: c.createGain(), voices: c.createGain() }
    this.duck = c.createGain()
    this.bus.music.connect(this.duck).connect(this.faders.music)
    this.bus.ambience.connect(this.faders.ambience)
    this.bus.effects.connect(this.faders.effects)
    this.bus.voices.connect(this.faders.voices)
    for (const b of BUSES) this.faders[b].connect(sum)

    this.room = c.createGain()
    this.hall = c.createGain()
    this.spaces.push(
      new Space(this, foundry, 'open', this.room, this.faders.effects, (depth) => 0.2 * (1 - ease(0, 0.35, depth))),
      new Space(this, foundry, 'chamber', this.room, this.faders.effects, (depth) => 0.42 * ease(0, 0.35, depth) * (1 - ease(0.45, 0.95, depth))),
      new Space(this, foundry, 'cistern', this.room, this.faders.effects, (depth) => 0.6 * ease(0.4, 1, depth)),
      new Space(this, foundry, 'hall', this.hall, this.duck, () => 0.8),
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
    for (const b of BUSES) this.faders[b].gain.setTargetAtTime(limit(v[b], 0, 1) ** 2, this.now, 0.05)
    this.volume = limit(v.master, 0, 1) ** 2
    if (this.open) this.fade(true, 0.05)
  }

  /** Opens or closes the whole desk. `glide` is a time constant in seconds. */
  fade(open: boolean, glide: number): void {
    this.open = open
    this.master.gain.setTargetAtTime(open ? this.volume : 0, this.now, glide)
  }

  /** The music steps back while somebody speaks. */
  lean(until: number): void {
    const g = this.duck.gain
    g.cancelScheduledValues(this.now)
    g.setTargetAtTime(0.6, this.now, 0.18)
    g.setTargetAtTime(1, until, 0.7)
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
    heard.gain = (1 / (1 + (far / reach) ** 1.5)) * (1 - ease(reach * 9, reach * 16, far))
    heard.pan = (right / Math.max(1, far)) * Math.min(1, far / 2.5) * 0.85
    heard.cutoff = Math.max(600, 19000 * Math.exp(-far / (reach * 9)) * (1 - 0.35 * behind))
    return heard
  }

  /** Plays a finished sound. */
  play(buffer: AudioBuffer, cue: Cue): Playing {
    const c = this.context
    const at = Math.max(cue.at ?? 0, this.now)
    const source = c.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = cue.speed ?? 1
    const level = c.createGain()
    level.gain.value = cue.gain
    let tone: AudioNode = source
    if (cue.cutoff !== undefined && cue.cutoff < 15000) {
      const dull = c.createBiquadFilter()
      dull.type = 'lowpass'
      dull.Q.value = -3
      dull.frequency.value = cue.cutoff
      tone = source.connect(dull)
    }
    tone.connect(level)
    pan(c, level, cue.pan ?? 0).connect(cue.through?.dry ?? this.bus[cue.bus])
    let wet: GainNode | null = null
    if (cue.room) {
      wet = c.createGain()
      wet.gain.value = cue.gain * cue.room
      tone.connect(wet)
      wet.connect(cue.through?.wet ?? this.room)
    }
    const playing = new Playing(source, level, wet, cue.gain)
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

  /** Something has to give: the quietest of the older half. */
  private makeRoom(): void {
    let weakest = 0
    for (let i = 1; i < VOICES / 2; i++) if ((this.voices[i] as Playing).loudness < (this.voices[weakest] as Playing).loudness) weakest = i
    const [gone] = this.voices.splice(weakest, 1)
    gone?.stop(this.now, 0.03)
  }
}

/** Places a sound between left and right; on old browsers it stays in the middle. */
export function pan(context: BaseAudioContext, from: AudioNode, side: number): AudioNode {
  if (!('createStereoPanner' in context) || Math.abs(side) < 0.01) return from
  const panner = context.createStereoPanner()
  panner.pan.value = side
  return from.connect(panner)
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
