import type * as THREE from 'three'
import type { Rng } from '@/core/rng'
import type { World } from '@/engine/World'
import type { Gesture } from '@/engine/figure/Figure'
import type { FigureLook } from '@/engine/figure/look'
import type { Placed, Prop } from '@/engine/kit/prop'
import type { Solid } from '@/engine/player/Mover'
import type { Player } from '@/engine/player/Player'
import type { Stance } from '@/engine/player/stance'
import type { Text } from '@/i18n/text'
import type { Actor } from './Actor'
import type { AskSpec, CompanionSpec, StationedSpec, Watch } from './Company'
import type { GripSpec, Haul } from './hands/Haul'
import type { Item, ItemSpec, Socket, SocketSpec } from './hands/Item'
import type { Coil, CoilSpec, Post, PostSpec } from './hands/Rope'
import type { Feel } from './hands/reach'
import type { Fold, FoldSpec, Herd } from './herd/Herd'
import type { Lookable } from './Looks'

/** How a voice sounds; words are never needed to understand it. */
export type Tone = 'speech' | 'shout' | 'question' | 'joy' | 'worry' | 'refusal'

/** A composed picture. Local positions. */
export interface Picture {
  from: readonly [number, number, number]
  to: readonly [number, number, number]
  fov?: number
  /** Seconds to get there; 0 cuts. */
  ease?: number
}

export interface CastSpec {
  id: string
  name: Text
  look: FigureLook
  x: number
  z: number
  /** Local point they face when nothing else is going on; the road when absent. */
  face?: readonly [number, number]
  /** Metres above the ground, for somebody on a wall or a terrace. */
  lift?: number
  sitting?: number
}

export interface SayOptions {
  gesture?: Gesture
  tone?: Tone
  /** World point they turn to and speak about; the player when absent. */
  to?: () => THREE.Vector3
}

/** Waits for one step of an aside, and gives up as soon as it is broken off. */
export type Step = <T>(work: Promise<T>) => Promise<T>

/** Something people do of their own accord while the player is free: showing a gesture, carrying on with their work. */
export interface Aside {
  /** True when it ran to its end, false when it was broken off. */
  readonly done: Promise<boolean>
  readonly running: boolean
  cut(): void
}

/** Ways to tell a story without words. Nothing here ever holds the player still. */
export interface Story {
  /**
   * Somebody speaks with hands and voice. The text is what they mean: it sets how long they
   * murmur and is only written out for people who asked to read along, so a scene must be
   * understood from what one sees.
   */
  say(who: Actor, text: Text, options?: SayOptions): Promise<void>
  wait(seconds: number): Promise<void>
  until(condition: () => boolean): Promise<void>
  /** Turns the player's eyes towards a local point for a moment; looking around ends it. */
  glance(x: number, z: number, y: number, seconds?: number): void
  /** Moves the camera to a composed picture, for the few moments that deserve one; `null` gives it back. */
  picture(shot: Picture | null): void
  /** Darkens the page and lights it again. */
  curtain(closed: boolean, seconds?: number): Promise<void>
  aside(play: (step: Step) => Promise<void>): Aside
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

/** A point of the place: local position, `y` metres above the ground there. Or something that moves, in world space. */
export type Where = { x: number; z: number; y?: number; at?: undefined } | { at: () => THREE.Vector3; x?: undefined; z?: undefined; y?: undefined }

/** Like GripSpec, with feet, headings and directions in local coordinates. Heading 0 looks along -z, into the place. */
export type StageGrip = Omit<GripSpec, 'stance' | 'way'> & {
  stance(value: number): Stance
  way?(value: number): readonly [number, number]
}
export type StageItem = ItemSpec & { x: number; z: number; y?: number; yaw?: number; socket?: Socket }
export type StageSocket = Omit<SocketSpec, 'at'> & Where
export type StageCoil = Omit<CoilSpec, 'at'> & {
  x: number
  z: number
  /** Height of the knot when the place brings its own holder; a stake with the coil around its foot is put there otherwise. */
  y?: number
}
export type StagePost = Omit<PostSpec, 'at'> & {
  x: number
  z: number
  /** Height of the knot when the rope is tied to something that stands there anyway; a stake is put there otherwise. */
  y?: number
}
export type StageFold = Omit<FoldSpec, 'at'> & Where
export type StageWatch = Omit<StationedSpec, 'at' | 'spots'> & {
  x: number
  z: number
  y?: number
  spots: ReadonlyArray<{ x: number; z: number; face: readonly [number, number] }>
}

/** Ground from which one sees everything one works on: the camera steps back and up while the player stands there. */
export interface Vista {
  /** Middle and half extents of that ground. */
  x: number
  z: number
  half: readonly [number, number]
  /** Its height above the land, for terraces one above the other. */
  y?: number
  /** Local point the view turns to. */
  to: readonly [number, number]
  /** Length of the camera's boom, metres. */
  back?: number
  /** How far the camera rises above the eyes, metres. */
  rise?: number
  /** Tilt of the view, radians; negative looks down. */
  pitch?: number
  enabled?(): boolean
}

/** Everything a scene can use, whether or not anything is measured in it. Coordinates are local: the road arrives from +z, the place opens towards -z. */
export interface SceneContext extends Feel {
  /** Randomness for looks only. */
  readonly rng: Rng
  readonly world: World
  readonly player: Player
  readonly herd: Herd
  readonly story: Story
  readonly signal: AbortSignal

  // Building ------------------------------------------------------------------------------

  /** World point of a local one; `y` counts from the ground. */
  at(x: number, z: number, y?: number): THREE.Vector3
  /** World rotation.y of a local one. */
  turn(yaw: number): number
  put<P extends Prop>(prop: P, x: number, z: number, yaw?: number, lift?: number): Placed<P>
  /**
   * Like `put`, for scenery that never moves, changes or vanishes as long as the place stands: all of it is
   * drawn together. Belongs into the building of a place, before anything happens there.
   */
  set(prop: Prop, x: number, z: number, yaw?: number, lift?: number): void
  /** Adds a bare object at a local position. */
  add(object: THREE.Object3D, x: number, z: number, lift?: number): () => void
  block(solid: Omit<Solid, 'x' | 'z'> & { x: number; z: number }): () => void
  cast(spec: CastSpec): Actor
  /** Runs every drawn frame until the stage is taken down. */
  onFrame(fn: (dt: number, time: number) => void): () => void
  /** Runs every fixed step until the stage is taken down. */
  onTick(fn: (dt: number) => void): () => void

  // What the player can do ------------------------------------------------------------------

  /** Something heavy that is taken hold of and moved with the whole body. */
  grip(spec: StageGrip): Haul
  /** Something to pick up, carry, roll or give. */
  item(spec: StageItem): Item
  /** Where a certain thing belongs. */
  socket(spec: StageSocket): Socket
  /** Rope to be led from here to posts, showing what goes with what. */
  coil(spec: StageCoil): Coil
  post(spec: StagePost): Post
  /** Where animals of the herd can be left. */
  fold(spec: StageFold): Fold
  /** Somebody who comes along when they are asked, and stays where they are taken. */
  companion(who: Actor, spec?: CompanionSpec): () => void
  /** Where companions can be left. */
  watch(spec: StageWatch): Watch
  /** Somebody who listens when they are beckoned: workers waiting for a word, an elder one turns to. */
  ask(who: Actor, spec: AskSpec): () => void
  /** Somebody who takes things out of the player's hands. */
  receiver(who: Actor, accepts: (item: Item) => boolean, given: (item: Item) => void): () => void
  /** Something worth a close look through the spyglass. */
  examine(thing: Omit<Lookable, 'at'> & Where): () => void

  // Guidance ------------------------------------------------------------------------------

  /** The next thing that matters. Plume sits down there when somebody seems lost; it never points at a solution. */
  lead(where: Where | null): void
  /** Has the camera step back while the player stands on a certain piece of ground. */
  vista(spec: Vista): () => void
  /** Local position of the player. */
  me(): readonly [number, number]
  near(x: number, z: number, radius: number): boolean

  // Life ----------------------------------------------------------------------------------

  /** Makes the land around a local point greener, for good. */
  bloom(x: number, z: number, radius: number, amount: number): void
  /** Collects a pigment at a local point: a small reward, never tied to how well it went. */
  pigment(x: number, z: number, y?: number): void
  mood(act: 'calm' | 'travel' | 'work' | 'tension' | 'wonder' | 'rest'): void
}

/** What the place of a station can use besides: its rules, and the scribe who takes notes. */
export interface StageContext<Form, State, Action> extends SceneContext {
  readonly form: Form
  readonly tale: Tale
  /** This person has shown on an earlier visit that they know this set of rules; then nothing is practised. */
  readonly known: boolean
  /** Current state of the rules. */
  state(): State
  /** Takes an action: records it, applies the rules, returns the new state. */
  act(action: Action): State
  /** Seconds since the station began. */
  clock(): number
  /**
   * The practice is over: whether the person showed that they know what is asked here. Called once, before
   * the first action is recorded. A visit without it counts for nothing, but nobody is told so on the spot.
   */
  proven(ok: boolean): void
  /** Where Plume may sit and write while this place takes notes. Every place needs at least one, within sight of where the player works. */
  perch(x: number, z: number, y: number): () => void
}

/** A place that has been built. */
export interface Stage {
  /** Tells the story and runs the challenge from the first gesture to the last. */
  play(): Promise<void>
  /** Sets the look a place has once its work is done; called on return visits, without any scene. */
  awake(): void
}

export type StageBuilder<Form, State, Action> = (ctx: StageContext<Form, State, Action>) => Stage
