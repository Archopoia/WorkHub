import { useSyncExternalStore } from 'react'
import type { Member } from '@/hiring/model'

const KEY = 'workhub.reader'
const listeners = new Set<() => void>()
let name: string | null = null
try {
  name = localStorage.getItem(KEY)
} catch {
  // Then everybody says who they are once per visit.
}

/** Who of the House sits at this screen. Several people may share one browser, and each rates alone. */
export function sitDown(who: string): void {
  name = who
  try {
    localStorage.setItem(KEY, who)
  } catch {
    // Known until the page is closed.
  }
  for (const tell of listeners) tell()
}

export function useReader(members: readonly Member[]): Member | null {
  const who = useSyncExternalStore(
    (tell) => {
      listeners.add(tell)
      return () => listeners.delete(tell)
    },
    () => name,
  )
  return members.find((m) => m.name === who) ?? members[0] ?? null
}
