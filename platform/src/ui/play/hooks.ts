import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import type { AnchorLayer, PinOptions } from '@/game/AnchorLayer'
import { hud, type HudState, type PointInWorld } from '@/game/hud'
import { settings, type Settings } from '@/game/settings'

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
  const { clamp = false, below = false, margin = 16 } = options ?? {}
  useEffect(() => {
    const el = ref.current
    if (!el) return
    return anchors.pin(el, () => point.current(), { clamp, below, margin })
  }, [anchors, clamp, below, margin])
  return ref
}

interface KeyboardLayout {
  getLayoutMap(): Promise<ReadonlyMap<string, string>>
}

/** What is printed on a physical key of this keyboard: Q on an English one is A on a French one. */
export function useKeyName(code: string): string {
  const [name, setName] = useState(() => code.replace(/^Key/, ''))
  useEffect(() => {
    const { keyboard } = navigator as Navigator & { keyboard?: KeyboardLayout }
    let here = true
    void keyboard?.getLayoutMap().then(
      (map) => here && setName((map.get(code) ?? code.replace(/^Key/, '')).toUpperCase()),
      () => {},
    )
    return () => {
      here = false
    }
  }, [code])
  return name
}
