import type { Act, Place, Surface, Water } from '@/engine/audio'
import type { Tone } from './stage'

export type { Surface, Water }

/** Things that sound for as long as they are there. What `add` returns takes them away again. */
export interface Sounding<T> {
  add(thing: T): () => void
}

/** Walls that answer: a cave, a cistern, a narrow yard. */
export interface Room {
  x: number
  z: number
  /** Metres from the middle to the walls; over the last quarter of them the outside comes in. */
  radius: number
  /** 0 open sky, 0.5 a chamber, 1 a great cistern. */
  depth: number
}

/** The sounds a scene may ask for, with a place in the world. All names are listed at `SoundBoard`. */
export interface StageSound {
  /** Without `y` it is level with the ears, without a place it is right here. */
  play(name: string, options?: { x?: number; y?: number; z?: number; strength?: number }): void
  /** What the music is to make of the moment. It counts where it was asked for; whoever rides far away leaves it behind. */
  mood(act: Act): void
  /**
   * Water that runs, falls or stands. Its size and its place may change while it is there, and a
   * river that is only on its way says with `wet` how far it has come.
   */
  readonly waters: Sounding<Water>
  readonly fires: Sounding<Place>
  readonly rooms: Sounding<Room>
}

/** What the running game tells the ears. The real thing is SoundBoard; tests use silence. */
export interface GameSound extends StageSound {
  /** Must be called from a user gesture. */
  unlock(): void
  step(surface: Surface, running: boolean): void
  jump(): void
  /** `strength` is the speed of the fall in metres per second. */
  land(strength: number, surface: Surface): void
  /** Speed on the skiff in metres per second and what it runs over; null on foot. */
  ride(speed: number | null, surface: Surface): void
  glide(on: boolean): void
  lens(on: boolean): void
  murmur(id: string, syllables: number, tone: Tone, at: { x: number; y: number; z: number }): void
  /** Once per drawn frame: where the ears are and what is left in the picture, metres above the ground, metres per second, the rest 0..1. */
  frame(dt: number, ear: { x: number; y: number; z: number; yaw: number }, around: { life: number; height: number; speed: number; night: number; storm: number }): void
  /** Whether a page covers the world. May be called every frame. */
  pause(paused: boolean): void
  dispose(): void
}

const deaf: Sounding<unknown> = { add: () => () => {} }

export const silence: GameSound = {
  waters: deaf,
  fires: deaf,
  rooms: deaf,
  unlock() {},
  step() {},
  jump() {},
  land() {},
  ride() {},
  glide() {},
  lens() {},
  murmur() {},
  frame() {},
  pause() {},
  dispose() {},
  play() {},
  mood() {},
}
