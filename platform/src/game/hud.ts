import type * as THREE from 'three'
import { createStore } from 'zustand/vanilla'
import type { InputDevice } from '@/engine/input/Input'
import type { Text } from '@/i18n/text'
import type { TalkView } from './Talk'

/**
 * What little is drawn over the world. The game writes here, React reads; things pinned to
 * the world are followed every frame outside React (see AnchorLayer).
 */

export type PointInWorld = () => THREE.Vector3

export type HudMode = 'title' | 'play' | 'paused'

/** A key and what it does, shown beside whatever is in reach. */
export interface HintView {
  /** 'steer': the keys that move the feet, for something heavy in the hands. */
  key: 'use' | 'steer'
  says: Text
  /** The key has to stay down. */
  hold: boolean
  at: PointInWorld
}

/** What the player is after right now, and where that is. */
export interface GoalView {
  says: Text
  /** Where to go next. */
  at: PointInWorld | null
  /** Metres left when the way there is not straight. */
  far?: () => number
}

/** Who somebody is, written above them for whoever comes near: a House and the job it offers. */
export interface SignView {
  id: string
  at: PointInWorld
  name: Text
  says: Text
}

/** What somebody says, in writing. */
export interface WordsView {
  id: number
  at: PointInWorld
  speaker: Text
  text: Text
}

export interface HudState {
  mode: HudMode
  device: InputDevice
  hint: HintView | null
  goal: GoalView | null
  signs: readonly SignView[]
  /** A conversation that waits for an answer. */
  talk: TalkView | null
  words: readonly WordsView[]
  /** The last things that were said, kept for reading them again on the pause page. */
  said: ReadonlyArray<{ speaker: Text; text: Text }>
  lens: boolean
  /** Hands could do something here; lights the button on touch screens. */
  ready: boolean
  /** 0 clear .. 1 black. */
  curtain: number
}

export const EMPTY_HUD: HudState = { mode: 'title', device: 'keyboard', hint: null, goal: null, signs: [], talk: null, words: [], said: [], lens: false, ready: false, curtain: 0 }

export const hud = createStore<HudState>(() => EMPTY_HUD)

/** Writes only the given fields. */
export function setHud(patch: Partial<HudState>): void {
  hud.setState(patch)
}

export function resetHud(): void {
  hud.setState(EMPTY_HUD, true)
}
