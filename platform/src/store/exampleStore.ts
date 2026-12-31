import { createStore } from 'zustand/vanilla'
import { EXAMPLE_DESK } from '@/data/examples'
import type { Desk } from '@/hiring/model'
import type { Result } from '@/hiring/desk-state'
import { langStore } from '@/i18n/text'
import { catalogue } from '@/quests/catalogue'
import type { Household } from './houseShape'
import { houseStore, stepAt, type DeskStore, type HouseState } from './house'

/** The store in which the desk of a job lies: the example has one of its own, and everything else is in `houseStore`. */
export function deskStoreFor(job: string): DeskStore {
  return job === EXAMPLE_DESK ? exampleStore : houseStore
}

/**
 * The example desk, with the same handles as a real one, so that the pages of a desk need not know
 * which of the two they show. Everything can be tried on it and nothing of it is kept: with a new
 * page or another language, everything is as before.
 */
export const exampleStore: DeskStore = makeExampleStore()

function makeExampleStore(): DeskStore {
  const store = createStore<HouseState>(() => ({ house: null, members: [], desks: [], ready: false }))
  let building: Promise<void> | null = null

  const build = async (): Promise<void> => {
    // The nine people and their games are only fetched when somebody wants to see them.
    const { exampleHousehold } = await import('./exampleDesk')
    const household = await exampleHousehold(new Date().toISOString(), langStore.getState().lang, catalogue())
    store.setState({ ...household, ready: true })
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

  return Object.assign(store, { load, change, step: (job: string, act: (desk: Desk) => Result<Desk>) => stepAt(change, job, act) })
}
