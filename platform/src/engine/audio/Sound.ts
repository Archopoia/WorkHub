import { createRng, type Rng } from '@/core/rng'
import { Ambience, type Air } from './Ambience'
import { Desk, type Playing, type Place, type Volumes } from './Desk'
import { Devices, type Doings } from './Devices'
import { ease, limit } from './dsp'
import { Flood } from './Flood'
import { Foundry } from './Foundry'
import { KIT, takesOf, WORDS, type Piece, type SoundName, type Word } from './kit'
import { Music } from './Music'
import { rhythm, type Mood } from './murmur'
import { order, type Order } from './recipes'
import type { Scene } from './score'
import type { Surface } from './steps'
import { Waters, type Water } from './Waters'

/** Only rendering and tests need these; the game leaves them all out. */
export interface SoundOptions {
  /** A ready-made context, for rendering offline. Then nothing runs by itself: call `tick` often. */
  context?: BaseAudioContext
  /** Everything left to chance follows from it. */
  seed?: string
  /** Shares what has already been baked for another instance. */
  foundry?: Foundry
}

/** The parts that exist only once sound has been allowed. */
interface Live {
  desk: Desk
  ambience: Ambience
  waters: Waters
  devices: Devices
  music: Music
  flood: Flood
}

/** What somebody says. The same id always has the same voice, the same seed the same sentence. */
export interface Line {
  id: string
  syllables: number
  mood: Mood
  seed: number
  /** Makes the voice fit the body: 0 deep, 1 high; left out, it follows from the id as well. */
  register?: number
  /** Seconds there are for it. A longer line loses syllables, so that nobody talks on when the moment is over. */
  within?: number
}

/** Somebody who speaks: about to, as long as nothing plays yet, or until a moment of context time. */
interface Speaker {
  playing: Playing | null
  until: number
}

/** Milliseconds between two looks at the world. */
const TICK = 50
/** Milliseconds a machine may take to wake; what is asked of it in the meantime waits. */
const WAKING = 500
/** Seconds of sound kept in hand: too short to notice, long enough to survive a busy moment. */
const LATENCY = 0.025
/** Metres at which somebody is half as loud: talking, calling out, humming to themselves. */
const TALK = 14
const CALL = 26
const HUM = 10
/** Loudness of somebody at arm's length: everything else in the mix is measured against it. */
const VOICE = 0.4
/** A panner takes 3 dB from what lies straight ahead; given back, a thing at hand is as loud as one without a place. */
const PLACED = Math.SQRT2
const TEXTURES = [order('air', { bright: false }), order('air', { bright: true }), order('drift', { heavy: false }), order('drift', { heavy: true }), order('foliage', {}), order('flow', { kind: 'stream' }), order('flow', { kind: 'riffle' }), order('flow', { kind: 'pool' }), order('flow', { kind: 'fall' }), order('canvas', {}), order('embers', {}), order('insects', { night: false }), order('insects', { night: true })]

/**
 * Everything one hears. All of it is synthesised here: nothing is downloaded, nothing is sampled.
 *
 * Every method may be called at any time, also before `unlock`, after `dispose` or where
 * there is no audio at all; then it simply does nothing. Setters are cheap enough for every
 * frame. One-shot sounds take an optional place in the world; without one they are right here.
 */
export class Sound {
  private readonly rng: Rng
  private readonly foundry: Foundry | null
  private readonly volumes: Volumes = { master: 1, music: 1, ambience: 1, effects: 1, voices: 1 }
  private readonly air: Air = { wind: 0.25, height: 0, speed: 0, storm: 0, night: 0 }
  private readonly scene: Scene = { region: 'reasoning', act: 'calm', life: 0 }
  private readonly ear = { x: 0, y: 0, z: 0, yaw: 0 }
  private readonly lastTake = new Map<Piece, number>()
  private readonly speakers = new Map<string, Speaker>()
  private readonly doings: Doings = { ride: null, under: 'sand', gliding: false, fire: null }
  /** Until when a name is not to be heard again, and how strong it was the last time. */
  private readonly again = new Map<SoundName, { until: number; strength: number }>()
  private around: Iterable<Water> = []
  private life = 0
  private room = 0
  private live: Live | null = null
  /** The context opened here; one that was handed in is left alone. */
  private context: AudioContext | null = null
  private clock: ReturnType<typeof setInterval> | null = null
  private closed = false
  private prepared = false
  /** When the machine was last asked to wake, on the clock of the page. */
  private called = 0
  private ground: Surface = 'sand'
  private peering = false
  private floodUntil = 0

  constructor(private readonly options: SoundOptions = {}) {
    this.rng = createRng(options.seed ?? 'desert')
    this.foundry = options.foundry ?? (options.context || contextClass() ? new Foundry() : null)
  }

  // ------------------------------------------------------------------ the machine

  /** Starts baking all sounds in the background. Worth calling while the title is shown; resolves when done. */
  prepare(): Promise<void> {
    if (!this.foundry || this.closed) return Promise.resolve()
    if (!this.prepared) {
      this.prepared = true
      const plan = [...takesOf(KIT), ...takesOf(WORDS), ...TEXTURES]
      plan.forEach((o, i) => this.foundry?.want(o, i * 0.025, { keep: true }))
    }
    return this.foundry.idle()
  }

  /** Lets sound begin. Must be called from a click, key or touch; further calls are harmless. */
  unlock(): void {
    if (this.closed || !this.foundry) return
    if (!this.live) {
      try {
        this.live = this.build(this.foundry)
      } catch {
        // An audio system too old for this desk: the game goes on in silence.
        this.dispose()
        return
      }
      void this.prepare()
      if (!this.options.context) this.clock = setInterval(() => this.tick(), TICK)
    }
    this.wake()
  }

  /** Whether it can be heard: the player has touched something, and nothing has put the machine to sleep again. */
  get running(): boolean {
    return this.live !== null && (this.context?.state ?? 'running') === 'running'
  }

  /** Fades to silence and rests, e.g. while the page is hidden. */
  suspend(): void {
    const { live } = this
    if (!live) return
    live.desk.fade(false, 0.06)
    const { context } = this
    if (context) setTimeout(() => this.live && !live.desk.isOpen && void context.suspend().catch(() => undefined), 260)
  }

  resume(): void {
    this.live?.desk.fade(true, 0.15)
    this.wake()
  }

  /** 0 is silence, 1 as composed, 1.5 as loud as it gets; those left out stay as they are. */
  setVolumes(volumes: Partial<Volumes>): void {
    Object.assign(this.volumes, volumes)
    this.live?.desk.setVolumes(this.volumes)
  }

  /** Silences everything for good and frees all memory. */
  dispose(): void {
    if (this.closed) return
    this.closed = true
    if (this.clock) clearInterval(this.clock)
    if (!this.options.foundry) this.foundry?.close()
    this.live?.desk.fade(false, 0.02)
    this.live = null
    const { context } = this
    if (context) setTimeout(() => void context.close().catch(() => undefined), 120)
  }

  /** Resolves when everything ordered so far has been baked. */
  settled(): Promise<void> {
    return this.foundry?.idle() ?? Promise.resolve()
  }

  /** Moves all continuous sound on. Runs by itself unless the context was handed in. */
  tick(): void {
    const { live } = this
    if (!live) return
    const { desk, ambience, waters, devices, music, flood } = live
    const now = desk.now
    const { x, y, z, yaw } = this.ear
    desk.setListener(x, y, z, yaw)
    desk.setRoom(this.room)
    music.region = this.scene.region
    music.act = this.scene.act
    music.life = this.scene.life
    Object.assign(ambience.air, this.air)
    ambience.life = this.life
    ambience.room = this.room
    const still = this.scene.act === 'work' || this.scene.act === 'hush'
    ambience.still = still
    waters.tick(now, this.around, this.ear, still)
    // Whoever rides beside water is to hear the water, not the sand and the wind.
    ambience.presence = (now < this.floodUntil ? 0.4 : 1) * (this.peering ? 0.7 : 1) * (1 - 0.8 * waters.company)
    ambience.tick(now)
    devices.presence = 1 - 0.6 * waters.company
    devices.tick(now, this.doings)
    music.tick(now)
    flood.tick(now)
  }

  // ------------------------------------------------------------------ the world

  /** Where the ears are; yaw 0 looks along -z, as for the player. */
  setListener({ x, y, z, yaw }: { x: number; y: number; z: number; yaw: number }): void {
    this.ear.x = x
    this.ear.y = y
    this.ear.z = z
    this.ear.yaw = yaw
  }

  /** Wind, height above ground, own speed, storm and night, each 0..1. */
  setAir({ wind, height, speed, storm, night }: Partial<Air>): void {
    const { air } = this
    if (wind !== undefined) air.wind = limit(wind, 0, 1)
    if (height !== undefined) air.height = limit(height, 0, 1)
    if (speed !== undefined) air.speed = limit(speed, 0, 1)
    if (storm !== undefined) air.storm = limit(storm, 0, 1)
    if (night !== undefined) air.night = limit(night, 0, 1)
  }

  /** How green the land around is: 0 nothing but sand, 1 leaves, insects and birds. */
  setLife(life: number): void {
    this.life = limit(life, 0, 1)
  }

  /** All waters there are; the nearest are heard. They are looked at again and again, so they may change in place. */
  setWaters(waters: Iterable<Water>): void {
    this.around = waters
  }

  /** The fire that is nearest to the ears, null where none burns. */
  setFire(at: Place | null): void {
    this.doings.fire = at
  }

  /** 0 under the open sky, 0.5 in a chamber, 1 in a great cistern. */
  setRoom(room: number): void {
    this.room = limit(room, 0, 1)
  }

  // ------------------------------------------------------------------ moving

  /** One footfall. */
  step({ surface, run }: { surface: Surface; run: boolean }): void {
    this.ground = surface
    this.cue(KIT[run ? 'run' : 'walk'][surface])
  }

  jump(): void {
    this.cue(KIT.walk[this.ground], 0.6)
    this.cue(KIT.leap)
  }

  /** Touching ground after a jump or a flight; `strength` 0..1, 1 being a fall that hurts. */
  land(strength: number, surface: Surface = this.ground): void {
    this.ground = surface
    const force = limit(strength, 0, 1)
    // A harder landing has more weight rather than more clatter.
    this.cue(KIT.run[surface], 0.7 + 0.35 * force)
    this.cue(KIT.thud, 0.25 + 0.75 * force)
    if (force > 0.45) this.cue(KIT.cloth, force)
  }

  /** Riding the skiff at so many metres per second, over sand or over water; null when on foot. May be called every frame. */
  skiff(speed: number | null, surface: Surface = 'sand'): void {
    if ((speed === null) !== (this.doings.ride === null)) this.cue(speed === null ? KIT.cloth : KIT.unfold, 0.8)
    this.doings.ride = speed
    this.doings.under = surface
  }

  /** Glider open or folded. May be called every frame. */
  glide(on: boolean): void {
    if (on !== this.doings.gliding) this.cue(on ? KIT.unfold : KIT.cloth)
    this.doings.gliding = on
  }

  /** Lens raised or lowered; the world steps back a little while one looks through it. May be called every frame. */
  lens(on: boolean): void {
    if (on !== this.peering) this.cue(on ? KIT.lens.on : KIT.lens.off)
    this.peering = on
  }

  /**
   * Any sound that has a name. `strength` 0..1 is how heavy or how hard, and for tuned things
   * how high. What each name stands for is listed in `game/SoundBoard.ts`.
   */
  play(name: SoundName, strength = 1, at?: Place): void {
    const { live, again } = this
    if (!live) return
    const { pieces, least, gap, from }: Word = WORDS[name]
    const force = limit(strength, 0, 1)
    if (gap > 0) {
      const { now } = live.desk
      const last = again.get(name)
      // Something stronger may always interrupt a patter of small ones.
      if (last && now < last.until && force <= last.strength) return
      again.set(name, { until: now + gap, strength: force })
    }
    this.cue(pieces[Math.round(limit((force - from) / (1 - from), 0, 1) * (pieces.length - 1))], least ** (1 - force), at)
  }

  // ------------------------------------------------------------------ voices

  /** Murmurs a line and returns how many seconds that takes. */
  say({ id, syllables, mood, seed, register, within = Infinity }: Line, at?: Place): number {
    let speech = { speaker: id, syllables: Math.max(1, Math.round(syllables)), mood, seed, register }
    let { seconds } = rhythm(speech)
    while (seconds > within && speech.syllables > 1) {
      speech = { ...speech, syllables: speech.syllables - 1 }
      seconds = rhythm(speech).seconds
    }
    this.utter(id, order('murmur', speech), mood === 'urgent' ? CALL : TALK, at)
    return seconds
  }

  /** Yes or no with closed lips, in somebody's own voice. */
  answer(id: string, yes: boolean, at?: Place, register?: number): void {
    this.utter(id, order('answer', { speaker: id, yes, register }, this.rng.int(0, 3)), HUM, at)
  }

  /** Somebody sings one line of a working song, a little more than three seconds; there are four of them. */
  sing(id: string, line: number, at?: Place, register?: number): void {
    this.utter(id, order('sing', { speaker: id, line, register }), CALL, at)
  }

  private utter(id: string, what: Order, reach: number, at?: Place): void {
    this.hush(id)
    const { live, foundry } = this
    if (!live || !foundry || this.asleep) return
    const speaker: Speaker = { playing: null, until: 0 }
    this.speakers.set(id, speaker)
    foundry.want(what, live.desk.now - 1, {
      whenReady: () => {
        // They may have been hushed, or be saying something else, before this was baked.
        if (this.asleep || this.speakers.get(id) !== speaker) return
        const { desk } = live
        const buffer = foundry.ready(what, desk.context)
        if (!buffer) return
        const heard = at && desk.hear(at.x, at.y ?? Number.NaN, at.z, reach)
        const gain = VOICE * (heard ? heard.gain * PLACED : 1)
        speaker.playing = desk.play(buffer, { bus: 'voices', gain, pan: heard?.pan, room: 0.4, cutoff: heard?.cutoff })
        speaker.until = desk.now + buffer.duration
        this.makeRoomForVoices(desk)
      },
    })
  }

  /** Ends what somebody is saying, e.g. when the balloon is closed early. */
  hush(id: string): void {
    const speaker = this.speakers.get(id)
    if (!speaker) return
    this.speakers.delete(id)
    if (!this.live) return
    const { desk } = this.live
    speaker.playing?.stop(desk.now, 0.2)
    this.makeRoomForVoices(desk)
  }

  // ------------------------------------------------------------------ music

  /** Tells the music where the player is, what is going on, and how alive the land is. May be called every frame. */
  setScene({ region, act, life }: Scene): void {
    this.scene.region = region
    this.scene.act = act
    this.scene.life = life
  }

  /** A spring comes back: water rises, the motif blooms in full harmony, then peace. Best between 14 and 40 seconds. */
  awakening(durationSeconds: number): void {
    const { live } = this
    if (!live) return
    const seconds = limit(durationSeconds, 8, 90)
    live.ambience.calmDown(live.desk.now)
    live.flood.start(live.desk.now, live.music.flower(seconds))
    this.floodUntil = live.desk.now + seconds * 0.85
  }

  // ------------------------------------------------------------------ inside

  private build(foundry: Foundry): Live {
    const Context = contextClass()
    if (!this.options.context && Context) this.context = new Context({ latencyHint: LATENCY })
    const context = this.options.context ?? this.context
    if (!context) throw new Error('no audio')
    const desk = new Desk(context, foundry)
    desk.setVolumes(this.volumes)
    // Wind and water come in softly by themselves; the click that starts it all must be heard.
    desk.fade(true, 0.01)
    return {
      desk,
      ambience: new Ambience(desk, foundry, this.rng.fork('ambience')),
      waters: new Waters(desk, foundry, this.rng.fork('waters')),
      devices: new Devices(desk, foundry, this.rng.fork('devices')),
      music: new Music(desk, foundry, this.options.seed ?? 'desert'),
      flood: new Flood(desk, foundry, this.rng.fork('flood')),
    }
  }

  private wake(): void {
    const { context, live } = this
    if (!context) return
    const now = performance.now()
    // Called before, in vain: whatever has been waiting since then is long over.
    if (context.currentTime === 0 && now - this.called > WAKING) live?.desk.clear()
    this.called = now
    // Also when it says it is running: it may be just about to fall asleep.
    void context.resume().catch(() => undefined)
  }

  /**
   * Whatever is asked of a sleeping machine would burst out all at once when it wakes, so it is
   * not heard at all. One that has just been called is about to wake: the click that did it and
   * what it sets off may wait.
   */
  private get asleep(): boolean {
    const { live, context } = this
    if (!live?.desk.isOpen) return true
    return context !== null && context.state !== 'running' && performance.now() - this.called > WAKING
  }

  /** The music steps back until the last of those who are speaking has finished. */
  private makeRoomForVoices(desk: Desk): void {
    if (this.scene.act === 'work') return
    let until = 0
    for (const [id, { playing, until: end }] of this.speakers) {
      if (playing && end < desk.now) this.speakers.delete(id)
      else until = Math.max(until, end)
    }
    desk.lean(until)
  }

  /** Plays one take of a piece, never the same one twice in a row. */
  private cue(piece: Piece | undefined, loudness = 1, at?: Place): void {
    const { live, foundry, rng } = this
    if (!live || !foundry || !piece || this.asleep) return
    const n = piece.takes.length
    const last = this.lastTake.get(piece) ?? -1
    const next = n < 2 ? 0 : (last + 1 + rng.int(0, last < 0 ? n - 1 : n - 2)) % n
    this.lastTake.set(piece, next)
    const take = piece.takes[next]
    if (!take) return
    const { desk } = live
    const asked = desk.now
    const heard = at && desk.hear(at.x, at.y ?? Number.NaN, at.z, piece.reach)
    const near = heard?.gain ?? 1
    if (near < 0.002) return
    const cue = {
      bus: 'effects' as const,
      gain: piece.gain * loudness * near * (heard ? PLACED : 1) * rng.range(1 - piece.stray * 2, 1 + piece.stray * 2),
      pan: heard?.pan,
      cutoff: heard?.cutoff,
      speed: rng.range(1 - piece.stray, 1 + piece.stray),
      room: piece.room / Math.sqrt(Math.max(0.05, near)),
    }
    foundry.want(take, asked - 1, {
      keep: true,
      whenReady: () => {
        const buffer = foundry.ready(take, desk.context)
        // A sound that comes too late is worse than none.
        if (buffer && !this.asleep && desk.now - asked < 0.12 + ease(0.5, 2, buffer.duration) * 0.4) desk.play(buffer, cue)
      },
    })
  }
}

function contextClass(): typeof AudioContext | null {
  const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  return g.AudioContext ?? g.webkitAudioContext ?? null
}
