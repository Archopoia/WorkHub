import type * as THREE from 'three'
import type { HandsOn, Worker } from '@/engine/player/stance'
import type { Text } from '@/i18n/text'

/** What a hand does with a thing. It decides the gesture and which key is shown to somebody who has never done it. */
export type Touch = 'haul' | 'take' | 'give' | 'tie' | 'lead' | 'pat' | 'sit'

/** Something a hand can reach: a rope, a jar, a person's sleeve, a woolly back. */
export interface Reachable {
  readonly id: string
  readonly touch: Touch
  /** What the key does here, in a word or two; `touch` says it when absent. */
  readonly says?: Text | undefined
  /** How close somebody must stand, metres. */
  readonly reach: number
  /** Wins over its neighbours when several are in reach. */
  readonly priority?: number
  /** Where the hand would go, world space. */
  at(out: THREE.Vector3): THREE.Vector3
  /** Whether it can be used right now. */
  open(): boolean
  /** Takes hold. Returns what is held while the key stays down, or null when it was done at once. */
  begin(by: Worker): Held | null
}

/** A grip that lasts as long as the hands stay closed. */
export interface Held {
  /** Whether the hands have closed on it; before that the body is still stepping up. */
  readonly closed: boolean
  /** Leans into it: a direction in the world, length 0 to 1. */
  drive(x: number, z: number): void
  /** Moves it to its next resting place without a direction, for one-button play. */
  nudge(): void
  letGo(): void
  /** What the key does meanwhile. A thing that has a use for it stays in the hand without the key being kept down, until it is over. */
  press?(): void
  /** It has come out of the hand by itself. */
  readonly over?: boolean
}

/** Something in the arms or trailing from the hand. */
export interface Load extends HandsOn {
  readonly id: string
  readonly kind: string
  /** Puts it down, or lets go of it, right where the bearer stands. */
  drop(): void
}

/** Where a load can go: a hollow in a wall, a post, a pair of open hands. */
export interface Destination {
  readonly id: string
  readonly reach: number
  /** How giving it feels: laid down, tied, or handed over. */
  readonly touch: Touch
  readonly says?: Text | undefined
  at(out: THREE.Vector3): THREE.Vector3
  takes(load: Load): boolean
  receive(load: Load, by: Worker): void
}

/** What things are made of, for what is heard and thrown up when they meet. */
export type Stuff = 'stone' | 'wood' | 'metal' | 'clay' | 'cloth' | 'rope' | 'sand' | 'water'

/** Tells eyes, ears and camera that two things met. */
export interface Feel {
  /** `lands`: it hits the ground there, so dust or drops fly up. */
  contact(at: THREE.Vector3, options: { weight: number; stuff: Stuff; lands?: boolean }): void
  /** A sound at a place, without dust. */
  hear(name: string, at: THREE.Vector3, strength?: number): void
}
