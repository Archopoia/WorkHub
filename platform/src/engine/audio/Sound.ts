import { createRng, type Rng } from '@/core/rng'
import { Ambience, type Air } from './Ambience'
import { Desk, type Playing, type Place, type Volumes } from './Desk'
import { Devices, type Doings } from './Devices'
import { ease, limit } from './dsp'
import { Flood } from './Flood'
import { Foundry } from './Foundry'
import { ALARM_KINDS, BELL_STEPS, KIT, PIGMENT_COLORS, takesOf, type Piece } from './kit'
import { Music } from './Music'
import { rhythm, type Mood } from './murmur'
import { order } from './recipes'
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
/** Radians between two teeth of a valve wheel. */
const TOOTH = 0.26
/** Positions between the two ends of a lever at which it clicks. */
const DETENTS = 6
/** A panner takes 3 dB from what lies straight ahead; given back, a thing at hand is as loud as one without a place. */
const PLACED = Math.SQRT2
const TEXTURES = [order('air', { bright: false }), order('air', { bright: true }), order('drift', { heavy: false }), order('drift', { heavy: true }), order('foliage', {}), order('flow', { kind: 'stream' }), order('flow', { kind: 'pool' }), order('flow', { kind: 'fall' }), order('canvas', {}), order('embers', {}), order('pouring', {}), order('insects', { night: false }), order('insects', { night: true })]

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
  private readonly scene: Scene = { region: 0, act: 'calm', life: 0 }
  private readonly ear = { x: 0, y: 0, z: 0, yaw: 0 }
  private readonly lastTake = new Map<Piece, number>()
  private readonly speakers = new Map<string, Speaker>()
  private readonly doings: Doings = { ride: null, gliding: false, jar: false, fire: false }
  private around: readonly Water[] = []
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
  private turned = 0
  private toothAt = 0
  /** The lever in hand: how far it is thrown, and where it stands. */
  private readonly grip = { position: Number.NaN, x: 0, z: 0 }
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
      const plan = [...takesOf(), ...TEXTURES]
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

  /** Volumes from 0 to 1; those left out stay as they are. */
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
    const still = this.scene.act === 'work'
    ambience.still = still
    ambience.presence = (now < this.floodUntil ? 0.4 : 1) * (this.peering ? 0.7 : 1)
    ambience.tick(now)
    waters.set(this.around)
    waters.tick(now, still)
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

  /** All waters nearby; the nearest four are heard. The list is read again and again, so it may be changed in place. */
  setWaters(waters: readonly Water[]): void {
    this.around = waters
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

  /** Riding the skiff at so many metres per second; null when on foot. May be called every frame. */
  skiff(speed: number | null): void {
    if ((speed === null) !== (this.doings.ride === null)) this.cue(speed === null ? KIT.cloth : KIT.unfold, 0.8)
    this.doings.ride = speed
  }

  /** Glider open or folded. May be called every frame. */
  glide(on: boolean): void {
    if (on !== this.doings.gliding) this.cue(on ? KIT.unfold : KIT.cloth)
    this.doings.gliding = on
  }

  /** A coat or flag caught by the air. */
  cloth(at?: Place): void {
    this.cue(KIT.cloth, 1, at)
  }

  // ------------------------------------------------------------------ hands

  /** Turning a valve wheel by so many radians, in either direction; it clicks from tooth to tooth. */
  valve(delta: number, at?: Place): void {
    const { live } = this
    if (!live) return
    this.turned += Math.abs(delta) || 0
    if (this.turned < TOOTH || live.desk.now < this.toothAt) return
    this.turned %= TOOTH
    this.toothAt = live.desk.now + 0.05
    this.cue(KIT.notch, 1, at)
  }

  /** The lever is now at 0..1: soft clicks on the way, a heavy clunk at both ends. A lever at another place starts afresh. */
  lever(position: number, at?: Place): void {
    const { grip } = this
    const next = limit(position, 0, 1)
    const same = Math.abs((at?.x ?? 0) - grip.x) + Math.abs((at?.z ?? 0) - grip.z) < 0.5
    const before = same ? grip.position : Number.NaN
    grip.position = next
    grip.x = at?.x ?? 0
    grip.z = at?.z ?? 0
    if (Number.isNaN(before) || before === next) return
    if (next === 0 || next === 1) this.cue(KIT.seat, 1, at)
    else if (Math.floor(before * DETENTS) !== Math.floor(next * DETENTS)) this.cue(KIT.detent, 1, at)
  }

  /** One tooth of a winch. */
  ratchet(at?: Place): void {
    this.cue(KIT.ratchet, 1, at)
  }

  /** A stone set down. */
  stone(at?: Place): void {
    this.cue(KIT.stone, 1, at)
  }

  /** Wood set down. */
  wood(at?: Place): void {
    this.cue(KIT.wood, 1, at)
  }

  /** Metal set down. */
  metal(at?: Place): void {
    this.cue(KIT.metal, 1, at)
  }

  /** A load of sand let go: it rushes and trickles away for about two seconds. */
  sand(at?: Place): void {
    this.cue(KIT.sand, 1, at)
  }

  /** Something falls into water; `size` 0 a pebble, 1 a person. */
  waterSplash(size: number, at?: Place): void {
    this.cue(KIT.splash[Math.round(limit(size, 0, 1) * 3)], 1, at)
  }

  /** Water running into a jar, for as long as it is on; it climbs in pitch as the jar fills. */
  pour(on: boolean, at?: Place): void {
    this.doings.jar = on && (at ?? true)
  }

  /** A chalk mark. */
  chalk(at?: Place): void {
    this.cue(KIT.chalk, 1, at)
  }

  /** Journal or map unfolded. */
  paper(): void {
    this.cue(KIT.paper)
  }

  /** Lens raised or lowered; the world steps back a little while one looks through it. May be called every frame. */
  lens(on: boolean): void {
    if (on !== this.peering) this.cue(on ? KIT.lens.on : KIT.lens.off)
    this.peering = on
  }

  /** Collecting a pigment: each colour has its own few notes of glass. */
  pigment(color: number, at?: Place): void {
    this.cue(KIT.pigment[wrap(color, PIGMENT_COLORS)], 1, at)
  }

  door(open: boolean, at?: Place): void {
    this.cue(open ? KIT.door.open : KIT.door.close, 1, at)
  }

  /** A rope groaning under a load of 0..1. */
  rope(tension: number, at?: Place): void {
    this.cue(KIT.rope[Math.round(limit(tension, 0, 1) * 4)], 1, at)
  }

  /** A fire burning, for as long as it is on. */
  fire(on: boolean, at?: Place): void {
    this.doings.fire = on && (at ?? true)
  }

  /** The slats of the heliograph. */
  shutter(at?: Place): void {
    this.cue(KIT.shutter, 1, at)
  }

  /** Sunlight thrown by the mirror of the heliograph. */
  flash(at?: Place): void {
    this.cue(KIT.flash, 1, at)
  }

  /** Whistling with two fingers for the herd; a second long. */
  whistle(at?: Place): void {
    this.cue(KIT.whistle, 1, at)
  }

  horn(at?: Place): void {
    this.cue(KIT.horn, 1, at)
  }

  gong(at?: Place): void {
    this.cue(KIT.gong, 1, at)
  }

  /** A bell; `pitch` counts steps upwards from 0 to 7 on notes that fit all music. */
  bell(pitch: number, at?: Place): void {
    this.cue(KIT.bell[limit(Math.round(pitch), 0, BELL_STEPS - 1)], 1, at)
  }

  /** Six signals that differ in material, register and rhythm: clapper, whistle, hand bell, bass reed, rattle, glass. */
  alarm(kind: number, at?: Place): void {
    this.cue(KIT.alarm[wrap(kind, ALARM_KINDS)], 1, at)
  }

  // ------------------------------------------------------------------ interface

  /** Something has been singled out. */
  focus(): void {
    this.cue(KIT.focus)
  }

  confirm(): void {
    this.cue(KIT.confirm)
  }

  back(): void {
    this.cue(KIT.back)
  }

  /** A page turned. */
  page(): void {
    this.cue(KIT.page)
  }

  // ------------------------------------------------------------------ voices

  /**
   * Murmurs for as long as so many syllables take and returns that time in seconds.
   * The same id always has the same voice, the same seed the same sentence. `register` makes
   * the voice fit the body: 0 deep, 1 high; left out, it follows from the id as well.
   */
  say(id: string, syllables: number, mood: Mood, seed: number, at?: Place, register?: number): number {
    const speech = { speaker: id, syllables, mood, seed, register }
    const { seconds } = rhythm(speech)
    this.hush(id)
    const { live, foundry } = this
    if (!live || !foundry || this.asleep) return seconds
    const speaker: Speaker = { playing: null, until: 0 }
    this.speakers.set(id, speaker)
    const what = order('murmur', speech)
    foundry.want(what, live.desk.now - 1, {
      whenReady: () => {
        // They may have been hushed, or be saying something else, before this was baked.
        if (this.asleep || this.speakers.get(id) !== speaker) return
        const { desk } = live
        const buffer = foundry.ready(what, desk.context)
        if (!buffer) return
        const heard = at && desk.hear(at.x, at.y ?? Number.NaN, at.z, 8)
        const gain = 0.3 * (heard ? heard.gain * PLACED : 1)
        speaker.playing = desk.play(buffer, { bus: 'voices', gain, pan: heard?.pan, room: 0.4, cutoff: heard?.cutoff })
        speaker.until = desk.now + seconds
        this.makeRoomForVoices(desk)
      },
    })
    return seconds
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
    if (Number.isFinite(region)) this.scene.region = region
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

function wrap(i: number, n: number): number {
  return ((Math.round(i) % n) + n) % n
}

function contextClass(): typeof AudioContext | null {
  const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  return g.AudioContext ?? g.webkitAudioContext ?? null
}
