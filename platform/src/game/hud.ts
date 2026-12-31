import type * as THREE from 'three'
import { createStore } from 'zustand/vanilla'
import type { EmblemId } from '@/data/emblems'
import type { Text } from '@/i18n/text'

/**
 * What the play interface shows. The game writes here, React reads; positions of things
 * pinned to the world are followed every frame outside React (see AnchorLayer).
 */

export type PointInWorld = () => THREE.Vector3

export type PromptKind = 'hand' | 'talk' | 'take' | 'put' | 'look' | 'go' | 'mark' | 'sit'

export interface PromptView {
  id: string
  at: PointInWorld
  label: Text
  kind: PromptKind
  /** In reach and faced: shows its label and answers to the use key. */
  focused: boolean
  use(): void
}

export interface BalloonView {
  id: string
  at: PointInWorld
  speaker: Text | null
  text: Text
  /** 'speech' waits to be read; 'bark' floats by; 'thought' is the player's own mind. */
  tone: 'speech' | 'bark' | 'thought' | 'shout'
  /** Set when the player has to turn the page. */
  next: (() => void) | null
}

export interface ChoiceOption {
  id: string
  label: Text
  /** Small second line: what it costs, what it means. */
  note?: Text
  disabled?: boolean
}

export interface ChoiceView {
  prompt: Text | null
  options: ChoiceOption[]
  /** How answers are laid out: spoken lines, or a set of things. */
  look: 'lines' | 'cards'
  /** Highlighted answer, for keyboard and gamepad. */
  index: number
  pick(id: string): void
}

/** A small label that hangs in the world: a level, a count, a name. */
export interface TagView {
  id: string
  at: PointInWorld
  text: Text
  tone: 'plain' | 'up' | 'down' | 'goal'
}

export interface ControlView {
  id: string
  at: PointInWorld
  label: Text
  emblem: EmblemId | null
  value: number
  min: number
  max: number
  step: number
  /** What to print for a value; a plain number when absent. */
  show?: (value: number) => Text
  selected: boolean
  change(value: number): void
  select(): void
}

export interface SpotView {
  id: string
  at: PointInWorld
  label: Text
  emblem: EmblemId | null
  state: 'idle' | 'chosen' | 'done' | 'locked'
  badge: string | null
  selected: boolean
  pick(): void
}

export interface ActionView {
  id: string
  label: Text
  key: 'use' | 'mark' | 'back' | null
  primary: boolean
  disabled: boolean
  run(): void
}

export interface ConsoleView {
  hint: Text | null
  /** What the keys act on: a control or a spot. */
  cursor: string | null
  controls: ControlView[]
  spots: SpotView[]
  actions: ActionView[]
}

export interface SealView {
  question: Text
  /** Seals chosen so far with keys or gamepad. */
  index: number
  /** Number of wax seals, 0 (a guess) to 5 (certain). */
  answer(seals: number): void
}

export interface ObjectiveView {
  text: Text
  /** Short second line. */
  detail: Text | null
  /** Where to go, or null when it is right here. */
  target: { x: number; z: number } | null
  distance: number
}

export interface HeadingMark {
  id: string
  /** Radians clockwise from north. */
  bearing: number
  color: string
  label: Text
  strength: number
}

export interface CaptionView {
  id: number
  text: Text
}

export interface ToastView {
  id: number
  text: Text
  icon: 'pigment' | 'note' | 'life' | 'seal' | 'warning'
  color?: string
}

export interface ClockView {
  label: Text
  /** 1 full, 0 empty. */
  left: number
}

export interface SheetView {
  id: string
  title: Text
  /** Rendered by a component registered under this name. */
  kind: string
  props: Record<string, unknown>
  /** A 'side' page lies next to the scene and leaves the hands free; a 'center' page covers it. */
  dock: 'center' | 'side'
  close: (() => void) | null
}

export type HudMode = 'title' | 'roam' | 'talk' | 'console' | 'scene' | 'paused'

export interface HudState {
  mode: HudMode
  prompts: PromptView[]
  balloons: BalloonView[]
  tags: TagView[]
  choice: ChoiceView | null
  console: ConsoleView | null
  seal: SealView | null
  objective: ObjectiveView | null
  heading: number
  marks: HeadingMark[]
  captions: CaptionView[]
  toasts: ToastView[]
  clock: ClockView | null
  lens: boolean
  /** Text of the thing seen through the lens. */
  lensNote: Text | null
  carrying: Text | null
  sheet: SheetView | null
  /** Pixels hidden behind pages, captions and buttons along three edges. */
  cover: { top: number; right: number; bottom: number }
  /** 0 clear .. 1 black. */
  curtain: number
  device: 'keyboard' | 'gamepad' | 'touch'
  autoWalk: boolean
}

export const EMPTY_HUD: HudState = {
  mode: 'title',
  prompts: [],
  balloons: [],
  tags: [],
  choice: null,
  console: null,
  seal: null,
  objective: null,
  heading: 0,
  marks: [],
  captions: [],
  toasts: [],
  clock: null,
  lens: false,
  lensNote: null,
  carrying: null,
  sheet: null,
  cover: { top: 0, right: 0, bottom: 0 },
  curtain: 0,
  device: 'keyboard',
  autoWalk: false,
}

export const hud = createStore<HudState>(() => EMPTY_HUD)

/** Writes only the given fields. */
export function setHud(patch: Partial<HudState>): void {
  hud.setState(patch)
}

let nextId = 1

/** Narrator box, in the way of an album: a few seconds, no answer expected. */
export function caption(text: Text, seconds = 6): void {
  const id = nextId++
  hud.setState((s) => ({ captions: [...s.captions.slice(-2), { id, text }] }))
  later(seconds, () => hud.setState((s) => ({ captions: s.captions.filter((c) => c.id !== id) })))
}

export function toast(text: Text, icon: ToastView['icon'], color?: string, seconds = 4): void {
  const id = nextId++
  hud.setState((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, icon, ...(color ? { color } : {}) }] }))
  later(seconds, () => hud.setState((s) => ({ toasts: s.toasts.filter((c) => c.id !== id) })))
}

/** World-time timers for the interface, so a paused world does not swallow messages. */
interface Timer {
  left: number
  run: () => void
}
const timers: Timer[] = []

export function later(seconds: number, run: () => void): () => void {
  const timer: Timer = { left: seconds, run }
  timers.push(timer)
  return () => {
    const i = timers.indexOf(timer)
    if (i >= 0) timers.splice(i, 1)
  }
}

export function tickHud(dt: number): void {
  for (let i = timers.length - 1; i >= 0; i--) {
    const t = timers[i] as Timer
    t.left -= dt
    if (t.left <= 0) {
      timers.splice(i, 1)
      t.run()
    }
  }
}

export function resetHud(): void {
  timers.length = 0
  hud.setState(EMPTY_HUD, true)
}
