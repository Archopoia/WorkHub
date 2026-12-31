import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import type { Result } from '@/hiring/desk-state'
import type { Desk, House, Member } from '@/hiring/model'
import { lookAgain } from '@/store/look'
import { deskStoreFor } from '@/store/exampleStore'
import type { DeskStore } from '@/store/house'
import { useRun, type Run } from '@/ui/job/useRun'
import { useReader } from './me'

export interface AtDesk {
  store: DeskStore
  ready: boolean
  house: House | null
  desk: Desk | null
  members: readonly Member[]
  /** Who reads and decides at this screen. */
  me: Member | null
  /** One step of hiring/desk.ts. A refusal becomes `trouble` of `run`. */
  step: (act: (desk: Desk, now: string) => Result<Desk>) => void
  run: Run
}

/** How often an open desk looks for people who play and for new applications. */
const LOOK = 15_000

/** Everything a page needs that works at the desk of one job, real or example. */
export function useDesk(id: string): AtDesk {
  const store = deskStoreFor(id)
  const { house, desks, members, ready } = useStore(store)
  const me = useReader(members)
  const run = useRun()
  useEffect(() => run.run(() => store.load()), [store, run.run]) // eslint-disable-line react-hooks/exhaustive-deps
  const [, tick] = useState(0)
  useEffect(() => {
    const look = (): void => {
      if (document.visibilityState !== 'visible') return
      // "Playing now" fades by itself, also when nothing new has come.
      void lookAgain(id).catch(() => {}).then(() => tick((n) => n + 1))
    }
    look()
    const timer = setInterval(look, LOOK)
    return () => clearInterval(timer)
  }, [id])
  return { store, ready, house, desk: desks.find((d) => d.job.id === id) ?? null, members, me, run, step: (act) => run.run(() => store.step(id, (desk) => act(desk, new Date().toISOString()))) }
}
