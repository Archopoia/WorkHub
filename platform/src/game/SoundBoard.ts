import { RING, Sound, WORDS, type Act, type Mood, type Place, type SoundName, type Surface, type Water, type Where } from '@/engine/audio'
import { clamp, noise2, smoothstep } from '@/world/noise'
import { DEFAULT_SETTINGS, settings } from './settings'
import type { GameSound, Room, Sounding } from './sound'
import type { Tone } from './stage'

/** How each tone of a line sounds. */
const MOODS: Record<Tone, Mood> = { speech: 'calm', shout: 'urgent', question: 'asking', joy: 'warm', worry: 'worried', refusal: 'stern' }

/** Names that are more than one sound: voices that belong to somebody, and a spring that comes back. */
const LARGER = ['murmur-yes', 'murmur-no', 'song', 'water-arrives'] as const

/** Everything that `play` understands. */
export const SOUND_NAMES: ReadonlySet<string> = new Set([...Object.keys(WORDS), ...LARGER])

/** Falls slower than this make no noise of their own, and this much faster is a fall that hurts, metres per second. */
const SOFT = 2
const HARD = 12
/** Speed and height at which the air can do no more. */
const FASTEST = 27
const HIGHEST = 24
/** Around the hub no direction is home yet, metres. */
const HUB = 60
/** So far beyond the border another region begins to play, in eighths of the circle. */
const BORDER = 0.08
/** What a scene asked of the music is over this far away from it, metres. */
const LEFT_BEHIND = 160
/** Nobody can marvel for longer, seconds. */
const MARVEL = 60
/** Seconds on the skiff until one is under way, and on foot until one has arrived. */
const UNDER_WAY = 4
const ARRIVED = 9
/** Somebody who nods without a name is whoever last spoke this close to there, metres. */
const SAME_PERSON = 2.5
/** Seconds from the first tremor of `water-arrives` until its music has come home. */
const FLOWERING = 18
const SEED = 6151

/** Things that sound for as long as they are there. */
class Register<T> implements Sounding<T> {
  readonly all = new Set<T>()

  add(thing: T): () => void {
    this.all.add(thing)
    return () => void this.all.delete(thing)
  }
}

/**
 * The ears of the running game: turns what happens into what `Sound` can play. Call `prepare`
 * while a title or a loading page is shown. The world is heard from its first picture on (the
 * first `frame`) if the page has been touched before, otherwise from the first key or touch.
 *
 * Nothing that is heard ever changes what is simulated or noted, and nothing here knows how
 * well somebody does. A sound tells no more than the eyes can see: whatever carries news has the
 * twin in the last column, and where two outcomes sound different (`pool-up` and `pool-down`,
 * `ring` and `tock`, `heron` and `heron-dry`, yes and no) both are equally loud and neither is
 * the pleasant one.
 *
 * Names for `ctx.hear(name, at, strength)`. What is set down, let go or thrown goes through
 * `ctx.contact` instead, which plays `contact-…`. Strength is 0..1 and means how hard or how much,
 * unless something else is said here; those pairs pay no heed to it. Whatever has a pitch keeps to
 * A, B, D and E, so it agrees with the music of every region. Everything stays where it was asked
 * for while the ears go on.
 *
 * | name | what it is | strength | what one sees |
 * |---|---|---|---|
 * | `focus` `confirm` `back` `page` | buttons and leaves of a page beside the world; silent like all else while a page covers it | – | the button |
 * | `grip` | two hands close around something | how firmly | the hands |
 * | `lift` | something comes off the ground | its weight | it rises |
 * | `notch` | a pawl falls into the next notch | – | the bar stops for a moment |
 * | `rope` | a rope runs through the hands | how fast | the rope |
 * | `creak` | rope or timber under load | the load | it bends, it sways |
 * | `quill` | Plume writes | – | Plume writes |
 * | `paper` `chalk` | a large sheet is unfolded; a stroke on stone | – | the sheet; the line |
 * | `contact-stone` `contact-wood` `contact-metal` `contact-clay` `contact-cloth` `contact-rope` `contact-sand` | something of this stuff meets the ground or another thing; a light metal one is the clink of a coin or a tin bowl | its weight: 0.1 a pebble or a paw, 0.4 a jar, 1 a beam | the thing, dust |
 * | `contact-water` | something falls into water | its size | the splash |
 * | `drop` | a single drop | – | the drop |
 * | `pour` | a jar's worth of water in one go, 1.5 s | how much | the jet |
 * | `channel` | water runs along a channel, 1.5 s | how much | its shining front |
 * | `spill` | more than the brim can hold | how much | it runs over the wall |
 * | `water` | a sluice opens and is shut again, 3 s | how much | the rush |
 * | `pool-up` `pool-down` | a pool climbs or sinks by a step; the note is the height it now has | 0.35 empty … 1 full, not a loudness | the level against the wall |
 * | `heron` `heron-dry` | a dipper swings and comes up full, or knocks on a dry floor | – | the dipper |
 * | `eel` | something long and thirsty drinks | – | it drinks |
 * | `ladle` | a ladle dips and is tipped out | – | the ladle |
 * | `wicket` `gate` `gate-shut` | a small gate of canes; a heavy one opens; it falls to | – | the gate |
 * | `squeak` | a dry hub, once round | – | the wheel |
 * | `roll` | something round and heavy on its way, 1 s; every 0.6 s it becomes one long roll | how heavy | it rolls |
 * | `clack` | a lever or a winch falls into place | 0 a click, 1 home | the lever |
 * | `knock` | a hand or a mallet on wood | 0 a knuckle, 1 a wedge being driven | the blow |
 * | `tock` `ring` | the answer to a knock on stone: nothing behind it, or something that hums | – | dust that stays, or trembles |
 * | `sounding-stone` | a slab with a note of its own, twelve notes over three octaves | which note, from low to high | the stone one treads on, or that settles in its row |
 * | `pop` | a bung jumps out of its hole | how big | it flies |
 * | `crack` `crumble` `sandfall` | a crust breaks; stones come down; sand runs | how much | the same |
 * | `shutter` `flash` `mirror` | slats fall open; a flash on its way; a frame turns to the next of seven notes | `mirror`: which note | the beam |
 * | `flare` | a flare leaps up, opens after 1.2 s and glows on its way down, 3 s | – | the flare |
 * | `string` | one plucked string, eight notes | which note | the string trembles |
 * | `drum` | a hand on a big jar | 0 fingers, 1 the palm | the hand |
 * | `broom` | two strokes of a broom | – | the broom |
 * | `bell` `goat-bell` `gong` | round a camel's neck; round a goat's; a disc of shell and bronze | – | it swings |
 * | `pigment` | glass grains poured into the hand, a shape for each of eight colours | which colour | the colour |
 * | `kettle` | a kettle hums, its lid dances, and from the second second on it whistles the note that calls the flock, 4.4 s | – | steam, the lid |
 * | `sigh` | something light and hollow gives in, a soufflé for example | how far it sinks | it sinks, with a small cloud |
 * | `chew` | somebody with big teeth, three bites | – | the jaws |
 * | `bleat` | one of the flock | how urgent | it lifts its head |
 * | `hoof` | one goat's foot on stone; as many as one likes | its weight | the animal walks |
 * | `wings` | a small bird takes off | – | it takes off |
 * | `bird` | a call by day | 0 a warble, 0.5 a dove, 1 a hoopoe | a bird |
 * | `geese` | a string of geese far up | – | the string in the sky |
 * | `snore` `sneeze` | somebody large asleep; somebody with a cold | – | the chest; the head |
 * | `murmur-yes` `murmur-no` | "mm-hm", climbing or falling, in the voice of `who`, or else of whoever spoke there last | – | a nod or a shake |
 * | `song` | one of four lines of a hauling song, 3.5 s, in a voice found the same way | 0, 0.33, 0.67, 1: which line | the singer |
 * | `heave` | a whole crew pulls | how hard | they lean back |
 * | `whistle` | two fingers in the mouth | – | the gesture |
 * | `tongue` `throat` `sip` `slap` | two clicks for an animal; a cleared throat; hot tea; a flat hand on something warm | – | the gesture |
 * | `gust` | a gust, strongest after 1.5 s | how strong | sand and cloth on its way |
 * | `sail` | a great cloth fills | how strong | the cloth |
 * | `leaves` | dry leaves are stirred | how much | the leaves |
 * | `water-arrives` | a spring comes back, a basin fills for good: a tremor and hurrying drops, after 4 s it breaks out and flowers into music, 18 s in all. Once per place, the same for everybody | – | the water |
 *
 * What sounds for as long as it is there is not asked for by name but registered: `waters`, `fires`
 * and `rooms`. Steps, jumps, landings, the skiff, the glider, the spyglass, voices, wind, insects and
 * birds follow by themselves.
 */
export class SoundBoard implements GameSound {
  readonly waters = new Register<Water>()
  readonly fires = new Register<Place>()
  readonly rooms = new Register<Room>()
  private readonly ear = { x: 0, z: 0 }
  private readonly undo: Array<() => void> = []
  /** Lines everybody has spoken so far, so that no two sound alike, and where they stood. */
  private readonly people = new Map<string, { lines: number; at: Place }>()
  /** What a scene has asked of the music, how long ago, and where one was in the first picture after that. */
  private asked: { act: Act; age: number; at: { x: number; z: number } | null } | null = null
  /** 0 arrived .. 1 under way. */
  private way = 0
  private travelling = false
  private riding = false
  private gliding = false
  private region = 0
  private time = 0
  private paused = false
  private hidden = false
  /** The world has shown its first picture. */
  private met = false
  private resting = true
  private opened = false

  /** A ready-made `Sound` is for rendering and tests. */
  constructor(private readonly sound = new Sound()) {
    sound.setWaters(this.waters.all)
    this.listen()
    this.undo.push(settings.subscribe(() => this.turn()))
    this.turn()
  }

  /** Bakes all sounds in the background, some seconds of work; resolves when they are done. Nothing is heard yet. */
  prepare(): Promise<void> {
    return this.sound.prepare()
  }

  /** The page itself: gestures allow sound, and a page nobody looks at is silent. */
  private listen(): void {
    if (typeof document === 'undefined') return
    const wake = (): void => this.unlock()
    for (const kind of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
      window.addEventListener(kind, wake, { capture: true, passive: true })
      this.undo.push(() => window.removeEventListener(kind, wake, { capture: true }))
    }
    const look = (): void => {
      this.hidden = document.hidden
      this.rest()
    }
    document.addEventListener('visibilitychange', look)
    this.undo.push(() => document.removeEventListener('visibilitychange', look))
    look()
  }

  /** The sliders come as set before anybody touches them; there the mix is as it was composed. */
  private turn(): void {
    const { volume, music } = settings.getState()
    this.sound.setVolumes({ master: volume / DEFAULT_SETTINGS.volume, music: music / DEFAULT_SETTINGS.music })
  }

  unlock(): void {
    const { sound } = this
    // Keys that are pressed while the game rests do not wake it. Before the first picture every touch counts, since a browser may turn down the first of them.
    if (sound.running || (this.resting && this.opened && this.met)) return
    this.opened = true
    sound.unlock()
    // The first touch may well fall on a page that covers the world, or that waits for it.
    if (this.resting) sound.suspend()
  }

  pause(paused: boolean): void {
    this.paused = paused
    this.rest()
  }

  private rest(): void {
    const resting = this.paused || this.hidden || !this.met
    if (resting === this.resting) return
    this.resting = resting
    if (resting) this.sound.suspend()
    else this.sound.resume()
  }

  step(surface: Surface, running: boolean): void {
    this.sound.step({ surface, run: running })
  }

  jump(): void {
    this.sound.jump()
  }

  land(strength: number, surface: Surface): void {
    this.sound.land(clamp((strength - SOFT) / HARD, 0, 1), surface)
  }

  ride(speed: number | null, surface: Surface | null): void {
    this.riding = speed !== null
    this.sound.skiff(speed, surface)
  }

  glide(on: boolean): void {
    this.gliding = on
    this.sound.glide(on)
  }

  lens(on: boolean): void {
    this.sound.lens(on)
  }

  murmur(id: string, syllables: number, tone: Tone, at: Where): void {
    const lines = this.people.get(id)?.lines ?? 0
    const { x, y, z } = typeof at === 'function' ? at() : at
    const spot = { x, y, z }
    this.people.set(id, { lines: lines + 1, at: spot })
    // A line is shown for this long; the voice may trail off a little later.
    this.sound.say({ id, syllables, mood: MOODS[tone], seed: lines, within: Math.max(1.1, syllables * 0.13) + 0.4 }, typeof at === 'function' ? at : spot)
  }

  play(name: string, { x, y, z, strength = 1, who }: { x?: number; y?: number; z?: number; strength?: number; who?: string } = {}): void {
    const { sound } = this
    const spot = x === undefined || z === undefined ? undefined : { x, y, z }
    // A thing stays where it is while the ears go on.
    const at = spot && ((): Place => spot)
    switch (name) {
      case 'murmur-yes':
      case 'murmur-no':
        sound.answer(who ?? this.whoever(spot), name === 'murmur-yes', at)
        break
      case 'song':
        sound.sing(who ?? this.whoever(spot), Math.round(strength * 3), at)
        break
      case 'water-arrives':
        sound.awakening(FLOWERING, spot)
        break
      default:
        if (SOUND_NAMES.has(name)) sound.play(name as SoundName, strength, at)
        else if (import.meta.env?.DEV) throw new Error(`No sound is called "${name}": SoundBoard lists them all`)
    }
  }

  /** The voice of whoever stands there: of the one who last spoke there, otherwise one that belongs to the spot. */
  private whoever(at: Place | undefined): string {
    if (!at) return 'somebody'
    let near = SAME_PERSON
    let who = `somebody at ${Math.round(at.x / SAME_PERSON)} ${Math.round(at.z / SAME_PERSON)}`
    for (const [id, person] of this.people) {
      const far = Math.hypot(person.at.x - at.x, person.at.z - at.z)
      if (far < near) {
        near = far
        who = id
      }
    }
    return who
  }

  mood(act: Act): void {
    // Calm and under way are what there is anyhow when nobody asks for anything.
    this.travelling = act === 'travel'
    this.way = this.travelling ? 1 : 0
    this.asked = act === 'calm' || act === 'travel' ? null : { act, age: 0, at: null }
  }

  frame(dt: number, ear: { x: number; y: number; z: number; yaw: number }, { life, height, speed, night, storm }: { life: number; height: number; speed: number; night: number; storm: number }): void {
    const { sound } = this
    if (!this.met) {
      this.met = true
      this.rest()
      // Whoever has touched the page on the way here need not do so again.
      if (globalThis.navigator?.userActivation?.hasBeenActive) this.unlock()
    }
    this.time += dt
    this.ear.x = ear.x
    this.ear.z = ear.z
    sound.setListener(ear)
    // The world itself knows no weather but the storm: a light wind, which freshens now and then for a minute or two.
    const breeze = 0.28 + 0.2 * noise2(this.time / 75, 0.5, SEED)
    // Only whoever flies is high up: the ground does not know what has been built on it.
    const up = this.gliding ? height / HIGHEST : 0
    sound.setAir({ wind: Math.max(breeze, 0.9 * storm), height: up, speed: speed / FASTEST, storm, night })
    sound.setLife(life)
    sound.setRoom(this.walls())
    sound.setFire(this.hearth())
    sound.setScene({ region: this.compass(), act: this.going(dt), life })
  }

  /** The act the music plays: what a scene has asked for as long as one is there, otherwise calm or under way. */
  private going(dt: number): Act {
    const { asked, ear } = this
    this.way = clamp(this.way + (this.riding ? dt / UNDER_WAY : -dt / ARRIVED), 0, 1)
    if (this.way === 1) this.travelling = true
    else if (this.way === 0) this.travelling = false
    if (asked) {
      const { x, z } = (asked.at ??= { ...ear })
      asked.age += dt
      if (Math.hypot(ear.x - x, ear.z - z) < LEFT_BEHIND && !(asked.act === 'wonder' && asked.age > MARVEL)) return asked.act
      this.asked = null
    }
    return this.travelling ? 'travel' : 'calm'
  }

  /** The region one is in by its bearing from the hub. It changes only when one is well across the border. */
  private compass(): (typeof RING)[number] {
    const { x, z } = this.ear
    const n = RING.length
    if (Math.hypot(x, z) > HUB) {
      const bearing = (Math.atan2(x, -z) / (2 * Math.PI)) * n
      const off = ((bearing - this.region + n * 1.5) % n) - n / 2
      if (Math.abs(off) > 0.5 + BORDER) this.region = (Math.round(bearing) + n) % n
    }
    return RING[this.region] as (typeof RING)[number]
  }

  /** How much of a roof there is over the ears. */
  private walls(): number {
    let depth = 0
    for (const { x, z, radius, depth: d } of this.rooms.all) depth = Math.max(depth, d * (1 - smoothstep(radius * 0.75, radius, Math.hypot(this.ear.x - x, this.ear.z - z))))
    return depth
  }

  private hearth(): Place | null {
    let near = Infinity
    let fire: Place | null = null
    for (const f of this.fires.all) {
      const far = Math.hypot(f.x - this.ear.x, f.z - this.ear.z)
      if (far < near) {
        near = far
        fire = f
      }
    }
    return fire
  }

  dispose(): void {
    for (const undo of this.undo.splice(0)) undo()
    this.sound.dispose()
  }
}
