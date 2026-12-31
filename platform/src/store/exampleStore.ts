import { createStore } from 'zustand/vanilla'
import { EXAMPLE_DESK, EXAMPLE_LIVE } from '@/data/examples'
import { follow } from '@/hiring/desk'
import type { Desk, Progress } from '@/hiring/model'
import type { Result } from '@/hiring/desk-state'
import { langStore } from '@/i18n/text'
import { catalogue } from '@/quests/catalogue'
import type { Household } from './houseShape'
import { houseStore, stepAt, type DeskStore, type HouseState } from './house'

/** The store in which the desk of a job lies: the example has one of its own, and everything else is in `houseStore`. */
export function deskStoreFor(job: string): DeskStore {
  return job === EXAMPLE_DESK || job === EXAMPLE_LIVE ? exampleStore : houseStore
}

export interface ExampleStore extends DeskStore {
  /** Lets one of the invented people finish the place they are at, and the others give a sign of life. */
  playOn(): Promise<void>
}

/**
 * The example desk, with the same handles as a real one, so that the pages of a desk need not know
 * which of the two they show. Everything can be tried on it and nothing of it is kept: with a new
 * page or another language, everything is as before.
 */
export const exampleStore: ExampleStore = makeExampleStore()

function makeExampleStore(): ExampleStore {
  const store = createStore<HouseState>(() => ({ house: null, members: [], desks: [], ready: false }))
  let building: Promise<void> | null = null
  let roads: Progress[][] = []
  let turn = 0

  const build = async (): Promise<void> => {
    // The nine people and their games are only fetched when somebody wants to see them.
    const { exampleHousehold, exampleRoad } = await import('./exampleDesk')
    const now = new Date().toISOString()
    const { lang } = langStore.getState()
    const household = await exampleHousehold(now, lang, catalogue())
    const live = await exampleRoad(now, lang, catalogue())
    roads = live?.roads ?? []
    store.setState({ ...household, desks: [...household.desks, ...(live ? [live.desk] : [])], ready: true })
  }

  const load = (): Promise<void> => {
    building ??= build().catch((error: unknown) => {
      // The connection may have been lost just then. The next page tries again.
      building = null
      throw error
    })
    return building
  }

  // The people at this desk write in the language of whoever reads it.
  langStore.subscribe(({ lang }, before) => {
    if (building && lang !== before.lang) building = building.then(build)
  })

  const change = async (step: (household: Household) => Household): Promise<void> => {
    await load()
    const { house, members, desks } = store.getState()
    store.setState(step({ house, members, desks }))
  }

  const playOn = async (): Promise<void> => {
    await load()
    const mover = turn++ % Math.max(1, roads.length)
    await stepAt(change, EXAMPLE_LIVE, (desk) =>
      desk.playing.reduce<Result<Desk>>(
        (before, { seenOn: _, ...progress }) => {
          if (!before.ok) return before
          const behind = progress.done.filter(Boolean).length
          const next = roads[mover]?.find((p) => p.application === progress.application && p.done.filter(Boolean).length === behind + 1)
          return follow(before.value, next ?? progress, new Date().toISOString())
        },
        { ok: true, value: desk },
      ),
    )
  }

  return Object.assign(store, { load, playOn, change, step: (job: string, act: (desk: Desk) => Result<Desk>) => stepAt(change, job, act) })
}
