import type { Surface } from '@/engine/audio'
import type { Tone } from './stage'

export type { Surface }

/** The sounds a scene may ask for by name, with a place in the world. */
export interface StageSound {
  play(name: string, options?: { x?: number; z?: number; strength?: number }): void
  mood(act: 'calm' | 'travel' | 'work' | 'tension' | 'wonder' | 'rest'): void
}

/** What the running game tells the ears. The real thing is SoundBoard; tests use silence. */
export interface GameSound extends StageSound {
  /** Must be called from a user gesture. */
  unlock(): void
  step(surface: Surface, running: boolean): void
  jump(): void
  land(strength: number, surface: Surface): void
  ride(speed: number | null): void
  glide(on: boolean): void
  lens(on: boolean): void
  murmur(id: string, syllables: number, tone: Tone, at: { x: number; y: number; z: number }): void
  /** Once per drawn frame. */
  frame(dt: number, ear: { x: number; y: number; z: number; yaw: number }, around: { life: number; height: number; speed: number; night: number; storm: number }): void
  pause(paused: boolean): void
  dispose(): void
}

export const silence: GameSound = {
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
