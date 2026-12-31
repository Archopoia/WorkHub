import { useSyncExternalStore } from 'react'
import { useStore } from 'zustand'
import { langStore, trIn, type Lang, type Text } from '@/i18n/text'

export function useLang(): Lang {
  return useStore(langStore, (s) => s.lang)
}

/** Returns a function that reads a Text in the current language and re-renders when it changes. */
export function useText(): (text: Text, values?: Record<string, string | number | Text>) => string {
  const lang = useLang()
  return (text, values) => trIn(lang, text, values)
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

/** True on phones and other small windows. */
export function useSmall(): boolean {
  return useMedia('(max-width: 900px), (max-height: 540px)')
}
