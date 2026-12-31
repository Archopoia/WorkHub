import type * as THREE from 'three'
import { createStore } from 'zustand/vanilla'
import type { InputDevice } from '@/engine/input/Input'
import type { Text } from '@/i18n/text'

/**
 * What little is drawn over the world. The game writes here, React reads; things pinned to
 * the world are followed every frame outside React (see AnchorLayer).
 */

export type PointInWorld = () => THREE.Vector3

export type HudMode = 'title' | 'play' | 'paused'

/** A key, shown beside something the player has been standing at without ever having used its like. */
export interface HintView {
  key: 'use' | 'call' | 'lens' | 'skiff' | 'jump'
  /** The key has to stay down. */
  hold: boolean
  at: PointInWorld
}

/** What somebody says, in writing, for people who asked for it. */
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
  words: readonly WordsView[]
  /** The last things that were said, kept for reading them again on the pause page. */
  said: ReadonlyArray<{ speaker: Text; text: Text }>
  lens: boolean
  /** Hands could do something here; lights the button on touch screens. */
  ready: boolean
  /** 0 clear .. 1 black. */
  curtain: number
}

export const EMPTY_HUD: HudState = { mode: 'title', device: 'keyboard', hint: null, words: [], said: [], lens: false, ready: false, curtain: 0 }

export const hud = createStore<HudState>(() => EMPTY_HUD)

/** Writes only the given fields. */
export function setHud(patch: Partial<HudState>): void {
  hud.setState(patch)
}

export function resetHud(): void {
  hud.setState(EMPTY_HUD, true)
}
