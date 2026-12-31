import type * as THREE from 'three'
import type { World } from '@/engine/World'
import type { Placed, Prop } from '@/engine/kit/prop'
import type { Player } from '@/engine/player/Player'
import type { Solid } from '@/engine/player/Mover'
import type { Gesture } from '@/engine/figure/Figure'
import type { FigureLook } from '@/engine/figure/look'
import type { Rng } from '@/core/rng'
import type { EmblemId } from '@/data/emblems'
import type { Text } from '@/i18n/text'
import type { Actor } from './Actor'
import type { ActionView, ChoiceOption, SheetView, TagView } from './hud'
import type { Interactable, Lookable } from './Interactions'

/** Raised inside a scene when the player walks away for good; never shown. */
export class SceneLeft extends Error {
  constructor() {
    super('scene left')
    this.name = 'SceneLeft'
  }
}

export interface LookFrom {
  /** Local position of the camera and of what it looks at. */
  from: readonly [number, number, number]
  to: readonly [number, number, number]
  fov?: number
  /** Seconds to get there; 0 cuts. */
  ease?: number
}

/** Something on a machine that can be set: a valve, a lever, a counter. */
export interface Control {
  id: string
  /** Where its handle is, world space. */
  at: () => THREE.Vector3
  label: Text
  emblem?: EmblemId
  value: number
  min: number
  max: number
  step: number
  show?: (value: number) => Text
}

/** A place that can be pointed at: a token on a map, a stone in an arch, a person in a crew. */
export interface Spot {
  id: string
  at: () => THREE.Vector3
  label: Text
  emblem?: EmblemId
  state?: 'idle' | 'chosen' | 'done' | 'locked'
  badge?: string | null
}

export interface ConsoleOptions {
  hint?: Text
  controls?: Control[]
  spots?: Spot[]
  actions?: Array<Omit<ActionView, 'run' | 'disabled' | 'primary' | 'key'> & Partial<Pick<ActionView, 'disabled' | 'primary' | 'key'>>>
  /** The camera while hands are on the machine. */
  shot?: LookFrom
  /** Where the character stands, local, and what it faces. */
  stand?: { x: number; z: number; face: readonly [number, number] }
}

export type ConsoleEvent = { kind: 'control'; id: string; value: number } | { kind: 'spot'; id: string } | { kind: 'action'; id: string }

/** Hands on a machine. Stays open until closed; the player cannot walk meanwhile. */
export interface ConsoleHandle {
  /** Waits for the next thing the player does with it. */
  next(): Promise<ConsoleEvent>
  /** Changes labels, values, spots or buttons in place. */
  update(options: ConsoleOptions): void
  close(): void
}

export interface CastSpec {
  id: string
  name: Text
  look: FigureLook
  x: number
  z: number
  /** Local point they look at when idle. */
  face?: readonly [number, number]
  lift?: number
  sitting?: number
}

/** Ways to tell a story. Every waiting function stops by itself when the scene is left. */
export interface Story {
  /** Speaks in a balloon and waits until it has been read. */
  say(who: Actor | null, text: Text, options?: { gesture?: Gesture; tone?: 'speech' | 'shout' | 'thought' }): Promise<void>
  /** Speaks in passing; nobody has to answer. */
  bark(who: Actor | null, text: Text, seconds?: number): void
  /** Offers answers and returns the chosen id. The time taken is recorded. */
  choose(prompt: Text | null, options: ChoiceOption[], look?: { as?: 'lines' | 'cards'; who?: Actor | null }): Promise<string>
  /** Asks how sure the player is, in wax seals: 0 a guess, 5 certain. */
  seal(question: Text): Promise<number>
  /** Narrator box. */
  tell(text: Text, seconds?: number): void
  wait(seconds: number): Promise<void>
  until(condition: () => boolean): Promise<void>
  /** Moves the camera to a composed picture; `null` gives it back to the player. */
  look(shot: LookFrom | null): void
  /** Frames two people talking. */
  frame(a: Actor, b?: Actor | 'player'): void
  /** Darkens the page and lights it again. */
  curtain(closed: boolean, seconds?: number): Promise<void>
  /** Walks the player's character somewhere, as if they had clicked there. */
  walk(x: number, z: number): Promise<void>
  /** Shows a page (map, letter, drawing) until it is closed or `until` settles. */
  sheet(sheet: Omit<SheetView, 'close' | 'dock'> & { dock?: SheetView['dock']; closable?: boolean }): SheetHandle
}

export interface SheetHandle {
  closed: Promise<void>
  close(): void
  update(props: Record<string, unknown>): void
}

/** A label hanging in the world. */
export interface TagHandle {
  set(text: Text, tone?: TagView['tone']): void
  remove(): void
}

/** What a place needs to know about the tale it is part of. */
export interface Tale {
  /** The company that opened the quest, as people of the desert would say it. */
  house: Text
  /** Job title of the quest. */
  role: Text
  /** First, middle or last place of the journey. */
  act: 'first' | 'middle' | 'last'
  /** Picks one of the station's stories and its people. */
  seed: number
}

/** Everything a station's place can use. Coordinates are local: the road arrives from +z. */
export interface StageContext<Form, State, Action> {
  readonly form: Form
  readonly tale: Tale
  /** Randomness for looks only; the challenge itself comes from the form. */
  readonly rng: Rng
  readonly world: World
  readonly player: Player
  readonly story: Story
  readonly signal: AbortSignal

  /** Current state of the rules. */
  state(): State
  /** Takes an action: records it, applies the rules, returns the new state. */
  act(action: Action): State
  /** Seconds since the station began. */
  clock(): number

  /** World point of a local one; `y` counts from the ground. */
  at(x: number, z: number, y?: number): THREE.Vector3
  /** World rotation.y of a local one. */
  turn(yaw: number): number
  put<P extends Prop>(prop: P, x: number, z: number, yaw?: number, lift?: number): Placed<P>
  /** Adds a bare object at a local position. */
  add(object: THREE.Object3D, x: number, z: number, lift?: number): () => void
  block(solid: Omit<Solid, 'x' | 'z'> & { x: number; z: number }): () => void
  cast(spec: CastSpec): Actor
  /** A thing to use, by local position; the prompt appears when the player is near. */
  interact(thing: Omit<Interactable, 'at' | 'stand'> & { x: number; z: number; y?: number; stand?: readonly [number, number] }): () => void
  /** A thing to examine through the lens. */
  examine(thing: Omit<Lookable, 'at'> & { x: number; z: number; y: number }): () => void
  console(options: ConsoleOptions): ConsoleHandle
  /** Hangs a small label at a point of the world: a level, a count, a name. */
  tag(at: () => THREE.Vector3, text: Text, tone?: TagView['tone']): TagHandle
  /** Slides the player's character to an exact place, facing a local point; walking away undoes it. */
  stand(x: number, z: number, face: readonly [number, number]): void
  /** Puts the character's hands on something that moves; `null` lets go. */
  hands(right: THREE.Object3D | null, left?: THREE.Object3D | null): void
  /** Runs every drawn frame until the stage is taken down. */
  onFrame(fn: (dt: number, time: number) => void): () => void
  /** Runs every fixed step until the stage is taken down. */
  onTick(fn: (dt: number) => void): () => void
  /** Makes the land around a local point greener, for good. */
  bloom(x: number, z: number, radius: number, amount: number): void
  /** Collects a pigment at a local point: a small reward, never tied to how well it went. */
  pigment(x: number, z: number, y?: number): void
  sound: StageSound
}

/** The sounds a place may ask for. */
export interface StageSound {
  play(name: string, options?: { x?: number; z?: number; strength?: number }): void
  mood(act: 'calm' | 'travel' | 'work' | 'tension' | 'wonder' | 'rest'): void
}

/** A place that has been built. */
export interface Stage {
  /** Tells the story and runs the challenge from the first word to the last. */
  play(): Promise<void>
  /** Sets the look a place has once its work is done; called on return visits, without any scene. */
  awake(): void
}

export type StageBuilder<Form, State, Action> = (ctx: StageContext<Form, State, Action>) => Stage
