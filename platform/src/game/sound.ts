import type { StageSound } from './stage'

export type Surface = 'sand' | 'stone' | 'wood' | 'grass' | 'water' | 'metal'

/** What the running game tells the ears. The real thing lives in SoundBoard; tests use silence. */
export interface GameSound extends StageSound {
  /** Must be called from a user gesture. */
  unlock(): void
  step(surface: Surface, running: boolean): void
  jump(): void
  land(strength: number, surface: Surface): void
  ride(speed: number | null): void
  glide(on: boolean): void
  murmur(id: string, syllables: number, tone: string): void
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
  murmur() {},
  frame() {},
  pause() {},
  dispose() {},
  play() {},
  mood() {},
}
