import { useEffect } from 'react'
import { useStore } from 'zustand'
import type { Result } from '@/hiring/desk-state'
import type { Desk, House, Member } from '@/hiring/model'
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

/** Everything a page needs that works at the desk of one job, real or example. */
export function useDesk(id: string): AtDesk {
  const store = deskStoreFor(id)
  const { house, desks, members, ready } = useStore(store)
  const me = useReader(members)
  const run = useRun()
  useEffect(() => run.run(() => store.load()), [store, run.run]) // eslint-disable-line react-hooks/exhaustive-deps
  return { store, ready, house, desk: desks.find((d) => d.job.id === id) ?? null, members, me, run, step: (act) => run.run(() => store.step(id, (desk) => act(desk, new Date().toISOString()))) }
}
