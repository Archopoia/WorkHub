import { useEffect } from 'react'
import { useStore } from 'zustand'
import { journeyStore } from '@/store/journey'
import { shareProgress } from '@/store/post'

/** A sign of life goes out this often while somebody plays. */
const SIGN = 60_000

/** While this page is open and in sight, the House sees how far this application has come: at once, after every place, and every minute. */
export function useShared(application: string | null): void {
  const visits = useStore(journeyStore, (s) => s.journey?.candidacies.find((c) => c.id === application)?.visits)
  useEffect(() => {
    if (!application) return
    const share = (): void => {
      if (document.visibilityState === 'visible') void shareProgress(application).catch(() => {})
    }
    share()
    const timer = setInterval(share, SIGN)
    document.addEventListener('visibilitychange', share)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', share)
    }
  }, [application, visits])
}
