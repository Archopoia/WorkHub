import { useEffect, useRef, useState } from 'react'

export interface Drying<T> {
  key: string
  item: T
  /** Gone already, and only still fading. */
  leaving: boolean
}

/** Milliseconds a wash takes to dry; hud.css has the same number. */
const DRIES = 450

/** Keeps what has just been taken away for a moment longer, so that it can fade instead of vanishing. */
export function useDrying<T>(items: readonly T[], keyOf: (item: T) => string): Drying<T>[] {
  const [, redraw] = useState(0)
  const kept = useRef(new Map<string, { item: T; until: number }>())
  const now = performance.now()
  const here = new Set(items.map(keyOf))
  for (const item of items) kept.current.set(keyOf(item), { item, until: Infinity })
  for (const [key, k] of kept.current) {
    if (here.has(key)) continue
    if (k.until === Infinity) k.until = now + DRIES
    else if (k.until <= now) kept.current.delete(key)
  }
  const list = [...kept.current].map(([key, { item, until }]) => ({ key, item, leaving: until !== Infinity }))
  const leaving = list.filter((x) => x.leaving).length
  useEffect(() => {
    if (leaving === 0) return
    const timer = setTimeout(() => redraw((n) => n + 1), DRIES + 20)
    return () => clearTimeout(timer)
  }, [leaving, items])
  return list
}
