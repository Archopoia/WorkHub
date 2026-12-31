import { useEffect, useRef } from 'react'
import { useStore } from 'zustand'
import { keyNames, letterOn } from '@/engine/input/keys'
import type { AnchorLayer, PinOptions } from '@/game/AnchorLayer'
import type { Game } from '@/game/Game'
import { hud, setHud, type HudState, type PointInWorld } from '@/game/hud'
import { settings, type Settings } from '@/game/settings'
import type { Text } from '@/i18n/text'
import { useText } from '../hooks'

/** What only the world needs. Pages without a world must not import this. */
export function useHud<T>(select: (s: HudState) => T): T {
  return useStore(hud, select)
}

export function useSettings(): Settings {
  return useStore(settings)
}

/** Pins an element to a point of the world for as long as it is mounted. */
export function usePin<E extends HTMLElement>(anchors: AnchorLayer, at: PointInWorld, options?: PinOptions): React.RefObject<E | null> {
  const ref = useRef<E>(null)
  const point = useRef(at)
  point.current = at
  const { clamp = false, below = false, margin = 16, within = Number.POSITIVE_INFINITY } = options ?? {}
  useEffect(() => {
    const el = ref.current
    if (!el) return
    return anchors.pin(el, () => point.current(), { clamp, below, margin, within })
  }, [anchors, clamp, below, margin, within])
  return ref
}

/**
 * Stops the world while a page covers it: its clock, its sound, the controls and whatever is drawn
 * over it. When the page goes, the keyboard belongs to the world again.
 */
export function useStill(game: Pick<Game, 'paused' | 'input'>, still: boolean): void {
  useEffect(() => {
    game.paused = still
    game.input.enabled = !still
    setHud({ mode: still ? 'paused' : 'play' })
    if (!still) game.input.focus()
  }, [game, still])
}

/** Gives the title of a page the focus when it opens, so that it is read out and the keyboard starts there. */
export function useOpened<E extends HTMLElement>(): React.RefObject<E | null> {
  const title = useRef<E>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [])
  return title
}

/** Keys that carry a word instead of a letter. */
const NAMED: Readonly<Record<string, Text>> = {
  Space: { en: 'Space', fr: 'Espace' },
  ShiftLeft: { en: 'Shift', fr: 'Maj' },
  Enter: { en: 'Enter', fr: 'Entrée' },
  Escape: { en: 'Esc', fr: 'Échap' },
}

/** What is printed on a physical key of this keyboard: Q on an English one is A on a French one. */
export function useKeyName(code: string): string {
  const t = useText()
  const known = useStore(keyNames)
  const named = NAMED[code]
  return named ? t(named) : letterOn(code, known)
}
