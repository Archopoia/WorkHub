import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useStore } from 'zustand'
import type { AnchorLayer, PinOptions } from '@/game/AnchorLayer'
import { hud, setHud, type HudState, type PointInWorld } from '@/game/hud'
import { langStore, type Lang, type Text } from '@/i18n/text'

export function useHud<T>(select: (s: HudState) => T): T {
  return useStore(hud, select)
}

export function useLang(): Lang {
  return useStore(langStore, (s) => s.lang)
}

/** Returns a function that reads a Text in the current language and re-renders when it changes. */
export function useText(): (text: Text) => string {
  const lang = useLang()
  return (text) => text[lang]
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

const covering = new Set<HTMLElement>()

function measureCover(): void {
  const { innerWidth: w, innerHeight: h } = window
  let top = 0
  let right = 0
  let bottom = 0
  for (const el of covering) {
    const box = el.getBoundingClientRect()
    if (!box.width || !box.height) continue
    if (box.left > w * 0.4 && box.height > h * 0.3) right = Math.max(right, w - box.left)
    else if (box.bottom < h * 0.3) top = Math.max(top, box.bottom)
    else if (box.top > h * 0.3) bottom = Math.max(bottom, h - box.top)
  }
  const now = hud.getState().cover
  if (Math.abs(now.top - top) > 1 || Math.abs(now.right - right) > 1 || Math.abs(now.bottom - bottom) > 1) setHud({ cover: { top, right, bottom } })
}

/** Marks an element that hides part of the picture: the camera looks at the middle of what stays clear. */
export function useCover<E extends HTMLElement>(): React.RefObject<E | null> {
  const ref = useRef<E>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    covering.add(el)
    const watch = new ResizeObserver(measureCover)
    watch.observe(el)
    window.addEventListener('resize', measureCover)
    measureCover()
    return () => {
      covering.delete(el)
      watch.disconnect()
      window.removeEventListener('resize', measureCover)
      measureCover()
    }
  }, [])
  return ref
}

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const q = window.matchMedia(query)
      q.addEventListener('change', notify)
      return () => q.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
  )
}

/** True on machines whose owner asked for less movement. */
export function useCalm(): boolean {
  return useMedia('(prefers-reduced-motion: reduce)')
}

/** True on phones and other small windows; hud.css uses the same limits. */
export function useSmall(): boolean {
  return useMedia('(max-width: 900px), (max-height: 540px)')
}
